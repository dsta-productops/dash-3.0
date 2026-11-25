
// @ts-nocheck

import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { fiscalYears } from "@/lib/data/fiscalYears";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SessionData {
  projectId: string;
  projectName: string;
  lastSessionOn: string | null;
  sus: number | null;
  csatScore: number | null;
  csatIndex: number | null;
  users: number;
  testSessions: number;
  projectType: 'digital' | 'non-digital';
}

interface PortfolioSessionsDataProps {
  portfolioId: string;
  selectedYearId?: string;
  selectedQuarterId?: string | null;
}

const PortfolioSessionsData: React.FC<PortfolioSessionsDataProps> = ({
  portfolioId,
  selectedYearId,
  selectedQuarterId
}) => {
  const [sessionsData, setSessionsData] = useState<SessionData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortField, setSortField] = useState<keyof SessionData>('projectName');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    const fetchSessionsData = async () => {
      try {
        setIsLoading(true);

        // Fetch projects for this portfolio
        const { data: projects, error: projectsError } = await supabase
          .from('projects')
          .select('*')
          .eq('portfolio_id', portfolioId)
          .eq('is_archived', false);

        if (projectsError) {
          throw projectsError;
        }

        if (!projects || projects.length === 0) {
          setSessionsData([]);
          return;
        }

        const sessionPromises = projects.map(async (project) => {
          // Apply date filtering based on selectedYearId and selectedQuarterId
          let startDate: string | null = null;
          let endDate: string | null = null;

          if (selectedYearId) {
            const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
            if (selectedYear) {
              if (selectedQuarterId) {
                const selectedQuarter = selectedYear.quarters.find(q => q.id === selectedQuarterId);
                if (selectedQuarter) {
                  startDate = selectedQuarter.startDate;
                  endDate = selectedQuarter.endDate;
                }
              } else {
                startDate = selectedYear.startDate;
                endDate = selectedYear.endDate;
              }
            }
          }

          if (project.project_type === 'non-digital') {
            // Fetch data from scorecards table for non-digital projects
            let scorecardsQuery = supabase
              .from('scorecards')
              .select('*')
              .eq('project_id', project.id)
              .order('last_tested', { ascending: false });

            // Apply date filtering if provided
            if (startDate && endDate) {
              scorecardsQuery = scorecardsQuery
                .gte('last_tested', startDate)
                .lte('last_tested', endDate);
            }

            const { data: scorecards, error: scorecardsError } = await scorecardsQuery;

            if (scorecardsError || !scorecards || scorecards.length === 0) {
              // Still check for surveys with CSAT data
              const { data: ndSurveys } = await supabase.from('surveys').select('id').eq('project_id', project.id).eq('testing_type', 'non-digital');
              let ndCsatScore: number | null = null;
              if (ndSurveys && ndSurveys.length > 0) {
                const { data: ndResponses } = await supabase.from('survey_responses').select('responses').in('survey_id', ndSurveys.map(s => s.id));
                if (ndResponses && ndResponses.length > 0) {
                  let highScorers = 0, validCount = 0;
                  ndResponses.forEach((r: any) => {
                    const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                    if (resp?.csat !== undefined) { const v = parseFloat(String(resp.csat)); if (!isNaN(v)) { validCount++; if (v >= 5) highScorers++; } }
                  });
                  ndCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
                }
              }
              return {
                projectId: project.id,
                projectName: project.name,
                lastSessionOn: null,
                sus: null,
                csatScore: ndCsatScore,
                csatIndex: null,
                users: 0,
                testSessions: 0,
                projectType: project.project_type as 'digital' | 'non-digital'
              };
            }

            // Calculate totals from all scorecards
            const totalTestSessions = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.test_sessions || 0);
            }, 0);
            
            const totalUsersEngaged = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.users_engaged || 0);
            }, 0);

            // Find the most recent test date
            const mostRecentDate = scorecards.reduce((latest, scorecard) => {
              if (!scorecard.last_tested) return latest;
              if (!latest) return scorecard.last_tested;
              return new Date(scorecard.last_tested) > new Date(latest) ? scorecard.last_tested : latest;
            }, null as string | null);

            // Fetch CSAT for non-digital from survey responses
            const { data: ndSurveys } = await supabase.from('surveys').select('id').eq('project_id', project.id).eq('testing_type', 'non-digital');
            let ndCsatScore: number | null = null;
            if (ndSurveys && ndSurveys.length > 0) {
              const { data: ndResponses } = await supabase.from('survey_responses').select('responses').in('survey_id', ndSurveys.map(s => s.id));
              if (ndResponses && ndResponses.length > 0) {
                let highScorers = 0, validCount = 0;
                ndResponses.forEach((r: any) => {
                  const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                  if (resp?.csat !== undefined) { const v = parseFloat(String(resp.csat)); if (!isNaN(v)) { validCount++; if (v >= 5) highScorers++; } }
                });
                ndCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
              }
            }

            return {
              projectId: project.id,
              projectName: project.name,
              lastSessionOn: mostRecentDate,
              sus: null,
              csatScore: ndCsatScore,
              csatIndex: null,
              users: totalUsersEngaged,
              testSessions: totalTestSessions,
              projectType: project.project_type as 'digital' | 'non-digital'
            };
          } else {
            // Digital projects - existing logic for surveys
            let surveyQuery = supabase
              .from('surveys')
              .select('id, start_date')
              .eq('project_id', project.id)
              .eq('testing_type', 'system')
              .order('start_date', { ascending: false });

            // Apply date filtering if provided
            if (startDate && endDate) {
              surveyQuery = surveyQuery
                .gte('start_date', startDate)
                .lte('start_date', endDate);
            }

            const { data: surveys, error: surveysError } = await surveyQuery;

            if (surveysError || !surveys || surveys.length === 0) {
              return {
                projectId: project.id,
                projectName: project.name,
                lastSessionOn: null,
                sus: null,
                csatScore: null,
                csatIndex: null,
                users: 0,
                testSessions: 0,
                projectType: project.project_type as 'digital' | 'non-digital'
              };
            }

            // Get metrics for system tests
            const surveyIds = surveys.map(s => s.id);
            const { data: metrics } = await supabase
              .from('survey_metrics')
              .select('sus_score, csat_index, response_count')
              .in('survey_id', surveyIds)
              .eq('testing_type', 'system');

            // Also fetch CSAT score from responses
            const { data: allResponses } = await supabase
              .from('survey_responses')
              .select('responses')
              .in('survey_id', surveyIds);

            let totalSUS = 0;
            let totalCSAT = 0;
            let totalUsers = 0;
            let validSUSCount = 0;
            let validCSATCount = 0;

            if (metrics) {
              metrics.forEach(metric => {
                if (metric.sus_score && metric.sus_score > 0) {
                  totalSUS += metric.sus_score;
                  validSUSCount++;
                }
                if (metric.csat_index && metric.csat_index > 0) {
                  totalCSAT += metric.csat_index;
                  validCSATCount++;
                }
                totalUsers += metric.response_count || 0;
              });
            }

            // Calculate CSAT score
            let digitalCsatScore: number | null = null;
            if (allResponses && allResponses.length > 0) {
              let highScorers = 0, validCount = 0;
              allResponses.forEach((r: any) => {
                const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                if (resp?.csat !== undefined) { const v = parseFloat(String(resp.csat)); if (!isNaN(v)) { validCount++; if (v >= 5) highScorers++; } }
              });
              digitalCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
            }

            return {
              projectId: project.id,
              projectName: project.name,
              lastSessionOn: surveys[0]?.start_date || null,
              sus: validSUSCount > 0 ? Math.round((totalSUS / validSUSCount) * 10) / 10 : null,
              csatScore: digitalCsatScore,
              csatIndex: validCSATCount > 0 ? Math.round((totalCSAT / validCSATCount) * 10) / 10 : null,
              users: totalUsers,
              testSessions: surveys.length,
              projectType: project.project_type as 'digital' | 'non-digital'
            };
          }
        });

        const results = await Promise.all(sessionPromises);
        setSessionsData(results);

      } catch (error) {
        console.error('Error fetching sessions data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (portfolioId) {
      fetchSessionsData();
    }
  }, [portfolioId, selectedYearId, selectedQuarterId]);

  const handleSort = (field: keyof SessionData) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedData = [...sessionsData].sort((a, b) => {
    const aValue = a[sortField];
    const bValue = b[sortField];
    
    if (aValue === null && bValue === null) return 0;
    if (aValue === null) return 1;
    if (bValue === null) return -1;
    
    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return sortDirection === 'asc' 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }
    
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return sortDirection === 'asc' ? aValue - bValue : bValue - aValue;
    }
    
    return 0;
  });

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short", 
      day: "numeric"
    });
  };

  const formatValue = (value: number | null, suffix: string = '', projectType?: 'digital' | 'non-digital') => {
    if (projectType === 'non-digital' && (suffix === '%' || suffix === '')) {
      return 'N/A';
    }
    if (value === null || value === 0) return '-';
    return `${value}${suffix}`;
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <p className="text-gray-500">Loading sessions data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-neutral-900 mb-4">Sessions Data</h2>
        
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('projectName')}
                >
                  Project {sortField === 'projectName' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('lastSessionOn')}
                >
                  Last Session On {sortField === 'lastSessionOn' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('sus')}
                >
                  SUS {sortField === 'sus' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('csatScore')}
                >
                  CSAT {sortField === 'csatScore' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('users')}
                >
                  Users {sortField === 'users' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('testSessions')}
                >
                  Test Sessions {sortField === 'testSessions' && (sortDirection === 'asc' ? '↑' : '↓')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.map((project) => (
                <TableRow key={project.projectId} className="hover:bg-gray-50">
                  <TableCell>
                    <Link 
                      to={`/project/${project.projectId}`}
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {project.projectName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {formatDate(project.lastSessionOn)}
                  </TableCell>
                  <TableCell>
                    {formatValue(project.sus, '', project.projectType)}
                  </TableCell>
                  <TableCell>
                    {project.csatScore !== null ? `${project.csatScore}%` : '-'}
                  </TableCell>
                  <TableCell>
                    {project.users || '-'}
                  </TableCell>
                  <TableCell>
                    {project.testSessions || '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          
          {sortedData.length === 0 && (
            <div className="p-6 text-center text-gray-500">
              No session data available for this portfolio.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PortfolioSessionsData;
