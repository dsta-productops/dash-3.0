// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Users, TestTube2, UserRound, Briefcase } from "lucide-react";
import ProjectCard from "@/components/ui/ProjectCard";
import StatsCard from "@/components/ui/StatsCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatCSATAsPercentage } from "@/utils/csatCalculations";
import { Project } from "@/lib/types";
import { fiscalYears } from "@/lib/data/fiscalYears";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { useSidebar } from "@/components/ui/sidebar";
interface Portfolio {
  id: string;
  name: string;
  chapter_id: string;
  chapters: {
    name: string;
  };
}
interface PortfolioStats {
  activeProjects: number;
  testSessions: number;
  usersEngaged: number;
  systemSUS: number;
  csatIndex: number;
  csatScore: number;
}
interface ProjectWithProgramme extends Project {
  programme_name?: string;
}
const PortfolioMetrics = () => {
  const { state: sidebarState, isMobile } = useSidebar();
  const [isScrolled, setIsScrolled] = useState(false);
  const {
    portfolioId
  } = useParams<{
    portfolioId: string;
  }>();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [projects, setProjects] = useState<ProjectWithProgramme[]>([]);
  const [onHoldProjects, setOnHoldProjects] = useState<ProjectWithProgramme[]>([]);
  const [archivedProjects, setArchivedProjects] = useState<ProjectWithProgramme[]>([]);
  const [programmes, setProgrammes] = useState<string[]>([]);
  const [selectedProgrammes, setSelectedProgrammes] = useState<string[]>([]);
  const [stats, setStats] = useState<PortfolioStats>({
    activeProjects: 0,
    testSessions: 0,
    usersEngaged: 0,
    systemSUS: 0,
    csatIndex: 0,
    csatScore: 0
  });
  const [prevStats, setPrevStats] = useState<PortfolioStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<string>('a-z');
  const [selectedYearId, setSelectedYearId] = useState(fiscalYears[0]?.id || "");
  const [selectedQuarterId, setSelectedQuarterId] = useState<string | null>(null);

  // Compute filter dates from selectedYearId and selectedQuarterId
  const { filterStartDate, filterEndDate } = useMemo(() => {
    const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
    if (!selectedYear) return { filterStartDate: undefined, filterEndDate: undefined };
    let start = selectedYear.startDate;
    let end = selectedYear.endDate;
    if (selectedQuarterId) {
      const quarter = selectedYear.quarters.find(q => q.id === selectedQuarterId);
      if (quarter) {
        start = quarter.startDate;
        end = quarter.endDate;
      }
    }
    return { filterStartDate: start, filterEndDate: end };
  }, [selectedYearId, selectedQuarterId]);

  useEffect(() => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const handleScroll = () => setIsScrolled(scrollContainer.scrollTop > 0);
    handleScroll();
    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!portfolioId) return;
    const fetchPortfolioData = async () => {
      try {
        if (!initialLoadDone) {
          setIsLoading(true);
        }
        setError(null);
        console.log('Fetching portfolio data for ID:', portfolioId);

        // Fetch portfolio details
        const {
          data: portfolioData,
          error: portfolioError
        } = await supabase.from('portfolios').select(`
            id,
            name,
            chapter_id,
            chapters!inner(name)
          `).eq('id', portfolioId).single();
        console.log('Portfolio query result:', {
          portfolioData,
          portfolioError
        });
        if (portfolioError) {
          console.error('Portfolio fetch error:', portfolioError);
          setError(`Failed to fetch portfolio: ${portfolioError.message}`);
          return;
        }
        if (!portfolioData) {
          setError('Portfolio not found');
          return;
        }
        setPortfolio(portfolioData);

        // Fetch ALL projects for this portfolio (including on hold and archived)
        const {
          data: projectsData,
          error: projectsError
        } = await supabase.from('projects').select('*, programmes(name)').eq('portfolio_id', portfolioId);
        console.log('Projects query result:', {
          projectsData,
          projectsError
        });
        if (projectsError) {
          console.error('Projects fetch error:', projectsError);
          setError(`Failed to fetch projects: ${projectsError.message}`);
          return;
        }
        const validProjects = projectsData || [];
        console.log(`Found ${validProjects.length} projects for portfolio ${portfolioId}`);

        // Transform projects to match Project interface and fetch last tested dates
        const transformedProjects: ProjectWithProgramme[] = await Promise.all(validProjects.map(async project => {
          // Get the most recent system test date for this project
          const {
            data: systemSurveys
          } = await supabase.from('surveys').select('end_date, created_at').eq('project_id', project.id).eq('testing_type', 'system').order('end_date', {
            ascending: false
          });
          const lastTested = systemSurveys && systemSurveys.length > 0 ? systemSurveys[0].end_date || systemSurveys[0].created_at : null;
          return {
            id: project.id,
            name: project.name,
            chapterId: project.chapter_id,
            portfolioId: project.portfolio_id,
            programmeId: project.programme_id,
            isArchived: project.is_archived,
            project_status: project.project_status || 'active',
            lastTested,
            project_type: project.project_type as 'digital' | 'non-digital',
            programme_name: project.programmes?.name || project.programme_name || undefined,
            metrics: {
              sus: [],
              easeOfUse: [],
              lookAndFeel: [],
              userNeeds: [],
              nps: []
            }
          };
        }));

        // Separate active, on hold, and archived projects
        const activeProjects = transformedProjects.filter(p => !p.isArchived && p.project_status === 'active');
        const onHold = transformedProjects.filter(p => p.project_status === 'on_hold');
        const archived = transformedProjects.filter(p => p.isArchived || p.project_status === 'archived');

        setProjects(activeProjects);
        setOnHoldProjects(onHold);
        setArchivedProjects(archived);

        // Extract unique programmes for filtering (from active projects only)
        const uniqueProgrammes = Array.from(new Set(activeProjects.map(project => project.programme_name || 'No Programme').filter(Boolean))).sort();
        setProgrammes(uniqueProgrammes);

        // Calculate stats based on active projects only
        const activeProjectIds = activeProjects.map(p => p.id);
        await calculatePortfolioStats(activeProjectIds);
        await calculatePreviousStats(activeProjectIds);
      } catch (error) {
        console.error('Error in fetchPortfolioData:', error);
        setError(error instanceof Error ? error.message : 'Unknown error occurred');
      } finally {
        setIsLoading(false);
        setInitialLoadDone(true);
      }
    };
    fetchPortfolioData();
  }, [portfolioId, selectedYearId, selectedQuarterId]);

  // Function to calculate previous quarter/year stats for comparison
  const calculatePreviousStats = async (projectIds: string[]) => {
    try {
      if (projectIds.length === 0) return;

      // Calculate previous period
      const yearIndex = fiscalYears.findIndex(y => y.id === selectedYearId);
      if (yearIndex === -1) return;
      let prevYearId = selectedYearId;
      let prevQuarterId = null;
      if (selectedQuarterId) {
        // Quarter is selected
        const year = fiscalYears[yearIndex];
        const quarterIndex = year.quarters.findIndex(q => q.id === selectedQuarterId);
        if (quarterIndex > 0) {
          // Previous quarter in the same year
          prevQuarterId = year.quarters[quarterIndex - 1].id;
        } else {
          // First quarter of current year - look to previous year's last quarter
          if (yearIndex < fiscalYears.length - 1) {
            const prevYearIndex = yearIndex + 1;
            if (prevYearIndex < fiscalYears.length) {
              prevYearId = fiscalYears[prevYearIndex].id;
              const prevYear = fiscalYears[prevYearIndex];
              prevQuarterId = prevYear.quarters[prevYear.quarters.length - 1].id;
            }
          }
        }
      } else {
        // No quarter specified, comparing full years
        if (yearIndex < fiscalYears.length - 1) {
          prevYearId = fiscalYears[yearIndex + 1].id;
        }
      }

      // Get previous stats using the same calculation method
      const prevStatsResult = await calculateStatsForPeriod(projectIds, prevYearId, prevQuarterId);
      setPrevStats(prevStatsResult);
    } catch (error) {
      console.error("Error calculating previous stats:", error);
      setPrevStats(null);
    }
  };

  // Helper to get non-digital CSAT counts (high and total)
  const getNonDigitalCSATCounts = async (projectIds: string[], startDate: string, endDate: string) => {
    try {
      const { data: ndSurveys } = await supabase.from('surveys').select('id').in('project_id', projectIds).eq('testing_type', 'non-digital').gte('start_date', startDate).lte('start_date', endDate);
      if (!ndSurveys || ndSurveys.length === 0) return { highCount: 0, totalCount: 0 };
      const ndSurveyIds = ndSurveys.map(s => s.id);
      const { data: ndResponses } = await supabase.from('survey_responses').select('responses').in('survey_id', ndSurveyIds);
      if (!ndResponses) return { highCount: 0, totalCount: 0 };
      let highCount = 0;
      let totalCount = 0;
      ndResponses.forEach(resp => {
        const r = typeof resp.responses === 'string' ? JSON.parse(resp.responses) : resp.responses;
        if (r && r.csat !== undefined) {
          const val = parseFloat(String(r.csat));
          if (!isNaN(val)) {
            totalCount++;
            if (val >= 5) highCount++;
          }
        }
      });
      return { highCount, totalCount };
    } catch {
      return { highCount: 0, totalCount: 0 };
    }
  };

  // Helper to calculate non-digital CSAT percentage
  const calculateNonDigitalCSAT = async (projectIds: string[], startDate: string, endDate: string) => {
    const { highCount, totalCount } = await getNonDigitalCSATCounts(projectIds, startDate, endDate);
    return totalCount > 0 ? (highCount / totalCount) * 100 : 0;
  };

  // Helper function to calculate stats for a specific period
  const calculateStatsForPeriod = async (projectIds: string[], yearId: string, quarterId: string | null): Promise<PortfolioStats> => {
    try {
      if (projectIds.length === 0) {
        return {
          activeProjects: 0,
          testSessions: 0,
          usersEngaged: 0,
          systemSUS: 0,
          csatIndex: 0,
          csatScore: 0
        };
      }

      // Find selected year and quarter dates for filtering
      const selectedYear = fiscalYears.find(y => y.id === yearId);
      if (!selectedYear) {
        return {
          activeProjects: projectIds.length,
          testSessions: 0,
          usersEngaged: 0,
          systemSUS: 0,
          csatIndex: 0,
          csatScore: 0
        };
      }
      let startDate = selectedYear.startDate;
      let endDate = selectedYear.endDate;

      // If quarter is selected, adjust the date range
      if (quarterId) {
        const selectedQuarter = selectedYear.quarters.find(q => q.id === quarterId);
        if (selectedQuarter) {
          startDate = selectedQuarter.startDate;
          endDate = selectedQuarter.endDate;
        }
      }

      // Build the query to get system testing surveys within the date range
      let query = supabase.from('surveys').select('id, project_id').in('project_id', projectIds).eq('testing_type', 'system').gte('start_date', startDate).lte('start_date', endDate);
      const {
        data: surveys,
        error: surveyError
      } = await query;
      if (surveyError) throw surveyError;
      if (!surveys || surveys.length === 0) {
        // Still need to check for non-digital CSAT even if no system surveys
        const nonDigitalCsat = await calculateNonDigitalCSAT(projectIds, startDate, endDate);
        return {
          activeProjects: projectIds.length,
          testSessions: 0,
          usersEngaged: 0,
          systemSUS: 0,
          csatIndex: 0,
          csatScore: nonDigitalCsat
        };
      }

      // Get the survey IDs for fetching responses
      const surveyIds = surveys.map(survey => survey.id);

      // Fetch responses for these surveys
      const {
        data: responses,
        error: responsesError
      } = await supabase.from('survey_responses').select('id, responses, survey_id').in('survey_id', surveyIds);
      if (responsesError) throw responsesError;
      const filteredResponses = responses || [];

      // Calculate statistics
      const testSessions = surveys.length;
      const usersEngaged = filteredResponses.length;
      if (usersEngaged === 0) {
        const nonDigitalCsat = await calculateNonDigitalCSAT(projectIds, startDate, endDate);
        return {
          activeProjects: projectIds.length,
          testSessions,
          usersEngaged,
          systemSUS: 0,
          csatIndex: 0,
          csatScore: nonDigitalCsat
        };
      }

      // FIXED: Use the same CSAT Index calculation methodology as ChapterMetrics and PortfolioMetricsCards
      const csatIndex = calculateSystemCSATIndex(filteredResponses);
      console.log(`Portfolio Page: CSAT Index calculated using correct methodology: ${csatIndex}%`);

      // Calculate total SUS score
      let totalSUS = 0;
      let validSUSCount = 0;
      filteredResponses.forEach(response => {
        const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
        if (r && typeof r === 'object' && r.q1 !== undefined && r.q2 !== undefined && r.q3 !== undefined && r.q4 !== undefined && r.q5 !== undefined && r.q6 !== undefined && r.q7 !== undefined && r.q8 !== undefined && r.q9 !== undefined && r.q10 !== undefined) {
          // Parse values properly with validation
          const q1 = parseInt(String(r.q1));
          const q2 = parseInt(String(r.q2));
          const q3 = parseInt(String(r.q3));
          const q4 = parseInt(String(r.q4));
          const q5 = parseInt(String(r.q5));
          const q6 = parseInt(String(r.q6));
          const q7 = parseInt(String(r.q7));
          const q8 = parseInt(String(r.q8));
          const q9 = parseInt(String(r.q9));
          const q10 = parseInt(String(r.q10));

          // Only proceed if all values are valid numbers
          if (!isNaN(q1) && !isNaN(q2) && !isNaN(q3) && !isNaN(q4) && !isNaN(q5) && !isNaN(q6) && !isNaN(q7) && !isNaN(q8) && !isNaN(q9) && !isNaN(q10)) {
            const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
            const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
            const susScore = (oddSum + evenSum) * 2.5;
            totalSUS += susScore;
            validSUSCount++;
          }
        }
      });

      // Calculate system CSAT (percentage of users scoring 5-6 out of 6 on csat question)
      let systemCSATHighCount = 0;
      let systemCSATTotalCount = 0;
      filteredResponses.forEach(response => {
        const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
        if (r && r.csat !== undefined) {
          const csatVal = parseFloat(String(r.csat));
          if (!isNaN(csatVal)) {
            systemCSATTotalCount++;
            if (csatVal >= 5) systemCSATHighCount++;
          }
        }
      });

      // Get non-digital CSAT
      const nonDigitalCsat = await calculateNonDigitalCSAT(projectIds, startDate, endDate);

      // Combine system and non-digital CSAT
      let combinedCSATScore = 0;
      if (systemCSATTotalCount > 0 || nonDigitalCsat > 0) {
        // We need raw counts from non-digital too, so let's get them
        const ndResult = await getNonDigitalCSATCounts(projectIds, startDate, endDate);
        const totalHigh = systemCSATHighCount + ndResult.highCount;
        const totalCount = systemCSATTotalCount + ndResult.totalCount;
        combinedCSATScore = totalCount > 0 ? (totalHigh / totalCount) * 100 : 0;
      }

      // Calculate final metrics
      const avgSystemSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;
      return {
        activeProjects: projectIds.length,
        testSessions,
        usersEngaged,
        systemSUS: parseFloat(avgSystemSUS.toFixed(1)),
        csatIndex: parseFloat(csatIndex.toFixed(1)),
        csatScore: parseFloat(combinedCSATScore.toFixed(1))
      };
    } catch (error) {
      console.error("Error calculating stats for period:", error);
      return {
        activeProjects: 0,
        testSessions: 0,
        usersEngaged: 0,
        systemSUS: 0,
        csatIndex: 0,
        csatScore: 0
      };
    }
  };

  // Function to calculate portfolio statistics based on system testing only
  const calculatePortfolioStats = async (projectIds: string[]) => {
    const result = await calculateStatsForPeriod(projectIds, selectedYearId, selectedQuarterId);
    setStats(result);
  };
  const sortProjects = (projects: Project[], sortType: string): Project[] => {
    const sorted = [...projects];
    switch (sortType) {
      case 'a-z':
        return sorted.sort((a, b) => a.name.localeCompare(b.name));
      case 'z-a':
        return sorted.sort((a, b) => b.name.localeCompare(a.name));
      case 'most-recent':
        return sorted.sort((a, b) => {
          if (!a.lastTested && !b.lastTested) return 0;
          if (!a.lastTested) return 1;
          if (!b.lastTested) return -1;
          const dateA = new Date(a.lastTested);
          const dateB = new Date(b.lastTested);
          return dateB.getTime() - dateA.getTime();
        });
      case 'digital-first':
        return sorted.sort((a, b) => {
          const aIsDigital = a.project_type !== 'non-digital';
          const bIsDigital = b.project_type !== 'non-digital';
          if (aIsDigital && !bIsDigital) return -1;
          if (!aIsDigital && bIsDigital) return 1;
          return a.name.localeCompare(b.name);
        });
      case 'non-digital-first':
        return sorted.sort((a, b) => {
          const aIsNonDigital = a.project_type === 'non-digital';
          const bIsNonDigital = b.project_type === 'non-digital';
          if (aIsNonDigital && !bIsNonDigital) return -1;
          if (!aIsNonDigital && bIsNonDigital) return 1;
          return a.name.localeCompare(b.name);
        });
      default:
        return sorted;
    }
  };

  // Filter projects by selected programmes - show all if none selected
  const filterProjectsByProgrammes = (projects: ProjectWithProgramme[]) => {
    if (selectedProgrammes.length === 0) {
      return projects; // Show all if none selected (default behavior)
    }
    return projects.filter(project => {
      const programmeName = project.programme_name || 'No Programme';
      return selectedProgrammes.includes(programmeName);
    });
  };
  const filteredProjects = filterProjectsByProgrammes(projects);
  const sortedProjects = sortProjects(filteredProjects, sortOption);

  // Handle programme selection toggle
  const handleProgrammeToggle = (programmeValue: string[]) => {
    setSelectedProgrammes(programmeValue);
  };

  // Calculate trend values and directions with proper rounding for SUS and CSAT
  const getTrendData = (current: number, previous: number | null, isPercentage = false, isSusOrCsat = false) => {
    if (previous === null || previous === undefined) {
      const value = isPercentage ? formatCSATAsPercentage(current) : isSusOrCsat ? current.toFixed(1) : current.toString();
      return {
        trend: `+${value}`,
        direction: 'neutral' as const
      };
    }
    const diff = current - previous;
    const sign = diff >= 0 ? '+' : '';
    let value: string;
    if (isPercentage) {
      // Round to 1 decimal place for CSAT percentage differences
      value = `${Math.abs(diff).toFixed(1)}%`;
    } else if (isSusOrCsat) {
      value = Math.abs(diff).toFixed(1);
    } else {
      value = Math.abs(diff).toString();
    }
    return {
      trend: `${sign}${value}`,
      direction: diff > 0 ? 'up' as const : diff < 0 ? 'down' as const : 'neutral' as const
    };
  };
  if (isLoading) {
    return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            {[...Array(5)].map((_, i) => <div key={i} className="h-24 bg-gray-200 rounded-lg"></div>)}
          </div>
        </div>
      </div>;
  }
  if (error) {
    return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <p className="text-gray-400 text-sm mb-4">Portfolio ID: {portfolioId}</p>
          <Link to="/" className="text-blue-600 hover:text-blue-800">
            ← Back to Home
          </Link>
        </div>
      </div>;
  }
  if (!portfolio) {
    return <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Portfolio Not Found</h1>
          <p className="text-gray-600 mb-4">Portfolio ID: {portfolioId}</p>
          <Link to="/" className="text-blue-600 hover:text-blue-800">
            ← Back to Home
          </Link>
        </div>
      </div>;
  }
  const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
  const portfolioHeaderLeft = isMobile ? 0 : (sidebarState === "collapsed" ? "3rem" : "16rem");

  return <div>
      {/* Fixed Header with Filters */}
      <div
        className={`fixed top-12 z-30 bg-gray-50 transition-all duration-200 ${isScrolled ? 'shadow-md border-b border-border' : ''}`}
        style={{ left: portfolioHeaderLeft, right: 0 }}
      >
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-foreground mb-1 text-3xl font-semibold">{portfolio?.name}</h1>
            <p className="text-muted-foreground">{portfolio?.chapters.name}</p>
          </div>
          <div className="mt-1 flex shrink-0 items-center gap-2">
            <div className="w-44 md:w-52">
              <label className="block text-sm font-medium text-muted-foreground mb-1 text-left">Financial Year</label>
              <Select value={selectedYearId} onValueChange={setSelectedYearId}>
                <SelectTrigger className="w-full border border-border rounded px-4 py-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fiscalYears.map(year => <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="w-44 md:w-52">
              <label className="block text-sm font-medium text-muted-foreground mb-1 text-left">Quarter</label>
              <Select value={selectedQuarterId || 'all'} onValueChange={value => setSelectedQuarterId(value === 'all' ? null : value)}>
                <SelectTrigger className="w-full border border-border rounded px-4 py-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Quarters</SelectItem>
                  {selectedYear?.quarters.map(quarter => <SelectItem key={quarter.id} value={quarter.id}>
                      {quarter.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}
                    </SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      <div className="h-[104px]" />

      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">

      {/* Portfolio Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        <StatsCard title="Active Projects" value={stats.activeProjects.toString()} trend={getTrendData(stats.activeProjects, prevStats?.activeProjects).trend} trendLabel="vs. last quarter" trendDirection={getTrendData(stats.activeProjects, prevStats?.activeProjects).direction} />
        <StatsCard title="Test Sessions" value={stats.testSessions.toString()} trend={getTrendData(stats.testSessions, prevStats?.testSessions).trend} trendLabel="vs. last quarter" trendDirection={getTrendData(stats.testSessions, prevStats?.testSessions).direction} />
        <StatsCard title="Users Engaged" value={stats.usersEngaged.toString()} trend={getTrendData(stats.usersEngaged, prevStats?.usersEngaged).trend} trendLabel="vs. last quarter" trendDirection={getTrendData(stats.usersEngaged, prevStats?.usersEngaged).direction} />
        <StatsCard title="System SUS" value={stats.systemSUS.toFixed(1)} trend={getTrendData(stats.systemSUS, prevStats?.systemSUS, false, true).trend} trendLabel="vs. last quarter" trendDirection={getTrendData(stats.systemSUS, prevStats?.systemSUS, false, true).direction} />
        <StatsCard title="CSAT" value={`${stats.csatScore.toFixed(1)}%`} trend={getTrendData(stats.csatScore, prevStats?.csatScore, true, true).trend} trendLabel="vs. last quarter" trendDirection={getTrendData(stats.csatScore, prevStats?.csatScore, true, true).direction} />
        
      </div>

      {/* Separator between stats and projects */}
      <Separator className="mb-8" />

      {/* Programme Filter Section - only show if there are multiple programmes */}
      {programmes.length > 1 && <div className="mb-6">
          <div className="flex items-center gap-4 flex-wrap">
            <span className="text-muted-foreground font-medium text-sm">Filter by:</span>
            <ToggleGroup type="multiple" value={selectedProgrammes} onValueChange={handleProgrammeToggle} className="flex-wrap justify-start">
              {programmes.map(programme => <ToggleGroupItem key={programme} value={programme} variant="outline" size="sm" className="bg-muted text-muted-foreground border-none hover:bg-muted/80 hover:text-foreground data-[state=on]:bg-muted-foreground/20 data-[state=on]:text-foreground text-xs rounded-lg px-2 py-0.5 h-6">
                  {programme}
                </ToggleGroupItem>)}
            </ToggleGroup>
          </div>
        </div>}

      {/* Active Projects Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-foreground">
            Active Projects ({sortedProjects.length})
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort:</span>
            <Select value={sortOption} onValueChange={setSortOption}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a-z">A-Z</SelectItem>
                <SelectItem value="z-a">Z-A</SelectItem>
                <SelectItem value="most-recent">Most Recently Tested</SelectItem>
                <SelectItem value="digital-first">Digital First</SelectItem>
                <SelectItem value="non-digital-first">Non-Digital First</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {sortedProjects.length === 0 ? <div className="text-center py-8 bg-muted rounded-lg">
            <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No projects found in this portfolio</p>
          </div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedProjects.map(project => <ProjectCard key={project.id} project={project} showChapter={false} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />)}
          </div>}

        {/* Projects On Hold Section */}
        {onHoldProjects.length > 0 && <div className="mt-12">
            <h2 className="text-xl font-semibold text-foreground mb-6">
              Projects On Hold ({onHoldProjects.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {onHoldProjects.map(project => <ProjectCard key={project.id} project={project} showChapter={false} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />)}
            </div>
          </div>}

        {/* Archived Projects Section */}
        {archivedProjects.length > 0 && <div className="mt-12">
            <h2 className="text-xl font-semibold text-foreground mb-6">
              Archived Projects ({archivedProjects.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {archivedProjects.map(project => <ProjectCard key={project.id} project={project} showChapter={false} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />)}
            </div>
          </div>}
      </div>
      </div>
    </div>;
};
export default PortfolioMetrics;