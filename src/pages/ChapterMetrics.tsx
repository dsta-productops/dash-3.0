// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getChapterStats, fiscalYears } from "@/lib/data";
import { SortOption, TestingType, Chapter, ChapterStats } from "@/lib/types";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";
import { Separator } from "@/components/ui/separator";
import ChapterMetricsHeader from "@/components/ChapterMetrics/ChapterMetricsHeader";
import ChapterProjects from "@/components/ChapterMetrics/ChapterProjects";
import ChapterCharts from "@/components/ChapterMetrics/ChapterCharts";
import ChapterDataTable from "@/components/ChapterMetrics/ChapterDataTable";
import ChapterProgrammes from "@/components/ChapterMetrics/ChapterProgrammes";
import ChapterFilterTabs from "@/components/ChapterMetrics/ChapterFilterTabs";
import { ChapterLoading, ChapterError } from "@/components/ChapterMetrics/ChapterLoadingError";
import { fetchChapterData, sortProjects } from "@/services/chapterService";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex } from "@/utils/calculations/prototypeCSAT";
import FilterSection from "@/components/Home/FilterSection";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProjectIds } from "@/components/Home/hooks/useUserProjectIds";
import { useSidebar } from "@/components/ui/sidebar";

const ChapterMetrics = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();
  const { state: sidebarState, isMobile } = useSidebar();
  const { isUXSC, isSuperAdmin, supabaseUser } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;
  const { userProjectIds, isLoadingProjects } = useUserProjectIds(supabaseUser, isRegularOrDsta);
  
  const [selectedYearId, setSelectedYearId] = useState<string>(fiscalYears[0]?.id || "");
  const [selectedQuarterId, setSelectedQuarterId] = useState<string | null>(null);
  const [selectedTestingType, setSelectedTestingType] = useState<TestingType>('system');
  const [activeTab, setActiveTab] = useState<'projects' | 'programmes'>('projects');
  
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [chapterStats, setChapterStats] = useState<ChapterStats | null>(null);
  const [filteredStats, setFilteredStats] = useState<ChapterStats | null>(null);
  const [prevQuarterStats, setPrevQuarterStats] = useState<ChapterStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [allowedChapterIds, setAllowedChapterIds] = useState<Set<string> | null>(null);

  // For regular/DSTA users, determine which chapters they can access
  useEffect(() => {
    if (!isRegularOrDsta) {
      setAllowedChapterIds(null); // no restriction
      return;
    }
    if (!userProjectIds || isLoadingProjects) return;

    const fetchAllowedChapters = async () => {
      if (userProjectIds.length === 0) {
        // No projects — no chapters allowed (benchmark disabled)
        setAllowedChapterIds(new Set<string>());
        return;
      }

      // Get chapter IDs from user's projects (excluding benchmark)
      const { data: projects } = await supabase
        .from("projects")
        .select("chapter_id")
        .in("id", userProjectIds);
      
      const chapterIdSet = new Set<string>();
      (projects || []).forEach((p: any) => {
        if (p.chapter_id) chapterIdSet.add(p.chapter_id);
      });

      // Remove any benchmark chapters
      const { data: allChapters } = await supabase
        .from("chapters")
        .select("id, name");
      (allChapters || []).forEach((ch: any) => {
        if (ch.name.toLowerCase().includes("benchmark")) chapterIdSet.delete(ch.id);
      });

      setAllowedChapterIds(chapterIdSet);
    };
    fetchAllowedChapters();
  }, [isRegularOrDsta, userProjectIds, isLoadingProjects]);

  // Redirect if regular user tries to access a chapter they're not allowed to
  useEffect(() => {
    if (!isRegularOrDsta || !chapterId || allowedChapterIds === null) return;
    if (!allowedChapterIds.has(chapterId)) {
      toast.error("You don't have access to this chapter");
      navigate("/");
    }
  }, [isRegularOrDsta, chapterId, allowedChapterIds, navigate]);

  // Scroll to top when component mounts or chapter changes
  useEffect(() => {
    window.scrollTo(0, 0);
    setInitialLoadDone(false);
  }, [chapterId]);

  useEffect(() => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;

    const handleScroll = () => setIsScrolled(scrollContainer.scrollTop > 0);
    handleScroll();
    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });

    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Track whether initial load has happened
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  useEffect(() => {
    const loadChapterData = async () => {
      if (!chapterId) return;

      // Block access to benchmark chapters for all users
      const { data: chapterInfo } = await supabase
        .from("chapters")
        .select("name")
        .eq("id", chapterId)
        .single();
      if (chapterInfo?.name?.toLowerCase().includes("benchmark")) {
        toast.error("Benchmark chapter is not available");
        navigate("/");
        return;
      }

      // Only show full loading on initial load or chapter change, not on filter changes
      if (!initialLoadDone) {
        setIsLoading(true);
      }
      setError(null);

      try {
        const chapter = await fetchChapterData(chapterId);
        if (chapter) {
          // Sort all projects alphabetically before setting the chapter
          const sortedChapter = {
            ...chapter,
            projects: sortProjects(chapter.projects, 'alphabetical')
          };
          setCurrentChapter(sortedChapter);

          // Fetch chapter stats for the selected year and quarter - system testing only
          const stats = await fetchChapterStatsFromAllProjects(chapterId, selectedYearId, selectedQuarterId);
          if (stats) {
            setChapterStats(stats);
            setFilteredStats(stats);

            // Fetch previous quarter stats for comparison
            const prevQuarterStats = await fetchPreviousQuarterStats(chapterId, selectedYearId, selectedQuarterId);
            setPrevQuarterStats(prevQuarterStats);
          } else {
            // Create a default ChapterStats object if no stats returned
            const defaultStats = {
              testCount: 0,
              userCount: 0,
              csatIndex: 0,
              avgSUS: 0,
              prototypeSUS: 0,
              systemSUS: 0,
              prototypeCSAT: 0,
              systemCSAT: 0
            };
            setChapterStats(defaultStats);
            setFilteredStats(defaultStats);
            setPrevQuarterStats(null);
          }
        } else {
          setError("Chapter not found");
          toast.error("Chapter not found or could not be loaded");
        }
      } catch (err) {
        console.error("Error fetching chapter data:", err);
        setError("Failed to load chapter data");
        toast.error("Failed to load chapter data");
      } finally {
        setIsLoading(false);
        setInitialLoadDone(true);
      }
    };

    loadChapterData();
  }, [chapterId, selectedYearId, selectedQuarterId]);

  // Function to fetch chapter statistics from all projects under the chapter
  const fetchChapterStatsFromAllProjects = async (chapterId: string, yearId: string, quarterId: string | null): Promise<ChapterStats | null> => {
    try {
      // Find selected year and quarter dates for filtering
      const selectedYear = fiscalYears.find(y => y.id === yearId);
      if (!selectedYear) return null;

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

      // First get all projects under this chapter
      const { data: projects, error: projectsError } = await supabase
        .from('projects')
        .select('id')
        .eq('chapter_id', chapterId)
        .eq('is_archived', false)
        .eq('project_status', 'active');

      if (projectsError) throw projectsError;

      if (!projects || projects.length === 0) {
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          prototypeSUS: 0,
          systemSUS: 0,
          prototypeCSAT: 0,
          systemCSAT: 0
        };
      }

      console.log(`Found ${projects.length} projects in chapter`);
      const projectIds = projects.map(p => p.id);

      // Build the query to get system testing surveys within the date range for all projects
      let query = supabase
        .from('surveys')
        .select('id, project_id')
        .in('project_id', projectIds)
        .eq('testing_type', 'system')
        .gte('start_date', startDate)
        .lte('start_date', endDate);

      const { data: surveys, error: surveyError } = await query;

      if (surveyError) throw surveyError;

      if (!surveys || surveys.length === 0) {
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          prototypeSUS: 0,
          systemSUS: 0,
          prototypeCSAT: 0,
          systemCSAT: 0
        };
      }

      // Get the survey IDs for fetching responses
      const surveyIds = surveys.map(survey => survey.id);

      // Fetch responses for these surveys
      const { data: responses, error: responsesError } = await supabase
        .from('survey_responses')
        .select('id, responses, survey_id')
        .in('survey_id', surveyIds);

      if (responsesError) throw responsesError;

      const filteredResponses = responses || [];

      // Calculate statistics
      const testCount = surveys.length;
      const userCount = filteredResponses.length;

      if (userCount === 0) {
        return {
          testCount,
          userCount,
          csatIndex: 0,
          avgSUS: 0,
          prototypeSUS: 0,
          systemSUS: 0,
          prototypeCSAT: 0,
          systemCSAT: 0
        };
      }

      console.log(`Processing ${userCount} system test responses for CSAT calculation`);
      
      // FIXED: Use the correct CSAT Index calculation methodology
      const systemCSAT = calculateSystemCSATIndex(filteredResponses);
      console.log(`Chapter Metrics: System CSAT Index calculated using correct methodology: ${systemCSAT}%`);

      // Calculate total SUS score
      let totalSUS = 0;
      let validSUSCount = 0;

      filteredResponses.forEach(response => {
        const r = typeof response.responses === 'string' 
          ? JSON.parse(response.responses) 
          : response.responses;

        if (r && typeof r === 'object' && 
            r.q1 !== undefined && r.q2 !== undefined && r.q3 !== undefined && 
            r.q4 !== undefined && r.q5 !== undefined && r.q6 !== undefined && 
            r.q7 !== undefined && r.q8 !== undefined && r.q9 !== undefined && 
            r.q10 !== undefined) {
          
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
          if (!isNaN(q1) && !isNaN(q2) && !isNaN(q3) && !isNaN(q4) && !isNaN(q5) && 
              !isNaN(q6) && !isNaN(q7) && !isNaN(q8) && !isNaN(q9) && !isNaN(q10)) {
            
            const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
            const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
            const susScore = (oddSum + evenSum) * 2.5;
            
            totalSUS += susScore;
            validSUSCount++;
          }
        }
      });

      // Calculate final metrics
      const avgSystemSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;

      // Calculate CSAT score from responses (% of users who rated csat field >= 5 out of 6)
      let csatHighScorers = 0;
      let csatValidCount = 0;
      filteredResponses.forEach(response => {
        const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
        if (r && r.csat !== undefined) {
          const csatVal = parseFloat(String(r.csat));
          if (!isNaN(csatVal)) {
            csatValidCount++;
            if (csatVal >= 5) {
              csatHighScorers++;
            }
          }
        }
      });
      const csatScore = csatValidCount > 0 ? (csatHighScorers / csatValidCount) * 100 : 0;

      return {
        testCount,
        userCount,
        csatIndex: parseFloat(systemCSAT.toFixed(1)),
        avgSUS: parseFloat(avgSystemSUS.toFixed(1)),
        prototypeSUS: 0,
        systemSUS: parseFloat(avgSystemSUS.toFixed(1)),
        prototypeCSAT: 0,
        systemCSAT: parseFloat(systemCSAT.toFixed(1)),
        systemCSATScore: parseFloat(csatScore.toFixed(1))
      };
    } catch (error) {
      console.error("Error fetching chapter stats from all projects:", error);
      return null;
    }
  };

  // Function to fetch previous quarter stats for comparison
  const fetchPreviousQuarterStats = async (chapterId: string, yearId: string, quarterId: string | null): Promise<ChapterStats | null> => {
    try {
      console.log(`Calculating previous quarter for yearId: ${yearId}, quarterId: ${quarterId}`);

      // Special case: For FY2024, always return null (no previous data to compare against)
      if (yearId === 'fy2024') {
        console.log('FY2024 selected - no previous data available for comparison');
        return null;
      }

      // For FY2025 and later years, calculate the previous quarter
      const yearIndex = fiscalYears.findIndex(y => y.id === yearId);
      if (yearIndex === -1) {
        console.log(`Year ${yearId} not found in fiscalYears`);
        return null;
      }

      let prevYearId = yearId;
      let prevQuarterId = null;

      if (quarterId) {
        // Quarter is selected
        const year = fiscalYears[yearIndex];
        const quarterIndex = year.quarters.findIndex(q => q.id === quarterId);

        if (quarterIndex > 0) {
          // Previous quarter in the same year
          prevQuarterId = year.quarters[quarterIndex - 1].id;
          console.log(`Previous quarter in same year: ${prevQuarterId}`);
        } else {
          // First quarter of current year - look to previous year's last quarter
          if (yearIndex < fiscalYears.length - 1) {
            const prevYearIndex = yearIndex + 1; // Note: array is ordered newest to oldest
            if (prevYearIndex < fiscalYears.length) {
              prevYearId = fiscalYears[prevYearIndex].id;
              const prevYear = fiscalYears[prevYearIndex];
              prevQuarterId = prevYear.quarters[prevYear.quarters.length - 1].id;
              console.log(`Previous quarter from previous year: ${prevYearId} ${prevQuarterId}`);
            } else {
              console.log('No previous year available');
              return null;
            }
          } else {
            console.log('Already at the oldest fiscal year');
            return null;
          }
        }
      } else {
        // No quarter specified, comparing full years
        if (yearIndex < fiscalYears.length - 1) {
          prevYearId = fiscalYears[yearIndex + 1].id; // Previous year (array is newest to oldest)
          console.log(`Previous full year: ${prevYearId}`);
        } else {
          console.log('No previous full year available');
          return null;
        }
      }

      // Get stats for the previous period
      const prevStats = await fetchChapterStatsFromAllProjects(chapterId, prevYearId, prevQuarterId);
      console.log(`Previous quarter stats:`, prevStats);
      return prevStats;
    } catch (error) {
      console.error("Error fetching previous quarter stats:", error);
      return null;
    }
  };

  // Show loading state
  if (isLoading) {
    return <ChapterLoading isLoading={isLoading} />;
  }

  // Show error state if chapter not found
  if (error || !currentChapter) {
    return <ChapterError goBack={() => navigate(-1)} />;
  }

  // Filter active and archived projects
  const activeProjects = currentChapter.projects.filter(p => !p.isArchived);
  const archivedProjects = currentChapter.projects.filter(p => p.isArchived);

  // Sort projects based on alphabetical order
  const sortedActiveProjects = sortProjects(activeProjects, 'alphabetical');
  const sortedArchivedProjects = sortProjects(archivedProjects, 'alphabetical');

  const chapterHeaderLeft = isMobile ? 0 : (sidebarState === "collapsed" ? "3rem" : "16rem");

  return (
    <div>
      {/* Fixed Chapter Title with Filters */}
      <div
        className={`fixed top-12 z-30 bg-gray-50 transition-all duration-200 ${isScrolled ? 'shadow-md border-b border-border' : ''}`}
        style={{ left: chapterHeaderLeft, right: 0 }}
      >
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="mb-1 text-left text-3xl font-semibold">{currentChapter.name}</h1>
            <p className="text-muted-foreground text-left">View key system testing metrics for this chapter</p>
          </div>
          <div className="flex items-center gap-2 mt-1 [&>div]:mb-0">
            <FilterSection
              selectedYearId={selectedYearId}
              setSelectedYearId={setSelectedYearId}
              selectedQuarterId={selectedQuarterId}
              setSelectedQuarterId={setSelectedQuarterId}
              selectedTestingType={selectedTestingType}
              setSelectedTestingType={setSelectedTestingType}
            />
          </div>
        </div>
      </div>

      <div className="h-[220px] sm:h-[180px] md:h-[140px] lg:h-[104px]" />

      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">

      {/* Metrics Cards Header */}
      <ChapterMetricsHeader
        chapter={currentChapter}
        stats={filteredStats}
        prevStats={prevQuarterStats}
      />

      {/* Separator between stats and tabs */}
      <Separator className="mb-8" />

      {/* Tab Content with bookmark style */}
      <Tabs value={activeTab} defaultValue="projects" onValueChange={(value) => setActiveTab(value as 'projects' | 'programmes')} className="w-full bg-transparent">
        <TabsList className="mb-0 justify-start">
          <TabsTrigger value="projects">Portfolios</TabsTrigger>
          <TabsTrigger value="programmes">Programmes</TabsTrigger>
        </TabsList>
        
        {/* White div to close the gap */}
        <div className="h-px bg-white"></div>

        <TabsContent value="projects" className="px-4 pb-4 py-[16px]">
          <div className="w-full">
            <ChapterProjects
              chapterId={currentChapter.id}
              activeProjects={sortedActiveProjects}
              archivedProjects={sortedArchivedProjects}
              selectedSort={'recent'}
              selectedYearId={selectedYearId}
              selectedQuarterId={selectedQuarterId}
            />
          </div>
        </TabsContent>

        <TabsContent value="programmes" className="px-4 pb-4 py-[16px]">
          <div className="w-full">
            <ChapterProgrammes
              chapterId={currentChapter.id}
              selectedYearId={selectedYearId}
              selectedQuarterId={selectedQuarterId}
            />
          </div>
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
};

export default ChapterMetrics;
