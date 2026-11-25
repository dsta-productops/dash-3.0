// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Chapter, SortOption } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SortIcon from "@/components/ui/SortIcon";
import { supabase } from "@/integrations/supabase/client";
import { formatCSATAsPercentage } from "@/utils/csatCalculations";
import { Link } from "react-router-dom";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
interface ChapterDataTableProps {
  chapter: Chapter;
  sortOption?: SortOption;
  onSortChange?: (option: SortOption) => void;
}
type SortField = 'project' | 'date' | 'sus' | 'csat' | 'users' | 'testSessions';
type SortDirection = 'asc' | 'desc';
interface ProjectTestData {
  projectId: string;
  projectName: string;
  projectType: string;
  date: Date | null;
  dateString: string | null;
  sus: number;
  csat: number;
  csatScore: number | null;
  csatIndex: number;
  users: number;
  testSessions: number;
}
const ChapterDataTable: React.FC<ChapterDataTableProps> = ({
  chapter,
  sortOption,
  onSortChange
}) => {
  const [sortField, setSortField] = useState<SortField>('project');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [tableData, setTableData] = useState<ProjectTestData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const fetchProjectsData = async () => {
      setIsLoading(true);
      try {
        const projectsData: ProjectTestData[] = [];

        // Fetch all projects in the chapter
        const {
          data: projects,
          error: projectsError
        } = await supabase.from('projects').select('id, name, project_type').eq('chapter_id', chapter.id);
        if (projectsError) throw projectsError;

        // For each project, fetch data based on project type
        for (const project of projects || []) {
          if (project.project_type === 'non-digital') {
            // Fetch scorecard data for non-digital projects
            const {
              data: scorecards,
              error: scorecardsError
            } = await supabase.from('scorecards').select('test_sessions, users_engaged, last_tested').eq('project_id', project.id).order('last_tested', {
              ascending: false
            });
            if (scorecardsError) throw scorecardsError;
            if (!scorecards || scorecards.length === 0) {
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
              projectsData.push({
                projectId: project.id,
                projectName: project.name,
                projectType: project.project_type,
                date: null,
                dateString: null,
                sus: 0,
                csat: 0,
                csatScore: ndCsatScore,
                csatIndex: 0,
                users: 0,
                testSessions: 0
              });
              continue;
            }

            // Sum up all scorecard data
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

            projectsData.push({
              projectId: project.id,
              projectName: project.name,
              projectType: project.project_type,
              date: mostRecentDate ? new Date(mostRecentDate) : null,
              dateString: mostRecentDate,
              sus: 0,
              csat: 0,
              csatScore: ndCsatScore,
              csatIndex: 0,
              users: totalUsersEngaged,
              testSessions: totalTestSessions
            });
          } else {
            // Digital projects - use the same methodology as project cards
            // Get all system testing surveys for this project
            const {
              data: surveys,
              error: surveysError
            } = await supabase.from('surveys').select('id, testing_type, end_date').eq('project_id', project.id).eq('testing_type', 'system').order('end_date', {
              ascending: false
            });
            if (surveysError) throw surveysError;

            // If no system testing surveys, add project with zero metrics
            if (!surveys || surveys.length === 0) {
              projectsData.push({
                projectId: project.id,
                projectName: project.name,
                projectType: project.project_type,
                date: null,
                dateString: null,
                sus: 0,
                csat: 0,
                csatScore: null,
                csatIndex: 0,
                users: 0,
                testSessions: 0
              });
              continue;
            }

            // Get latest system testing survey for date information
            const latestSurvey = surveys[0];
            let surveyDate = latestSurvey.end_date ? new Date(latestSurvey.end_date) : null;
            let dateString = latestSurvey.end_date;

            // Get total unique users across all system surveys
            const systemSurveyIds = surveys.map(s => s.id);

            // Initialize metrics
            let totalUsers = 0;
            let totalSusScore = 0;
            let validSusResponses = 0;

            // Count total responses (users)
            const {
              count: responseCount,
              error: countError
            } = await supabase.from('survey_responses').select('*', {
              count: 'exact',
              head: true
            }).in('survey_id', systemSurveyIds);
            if (!countError) {
              totalUsers = responseCount || 0;
            }

            // Get all responses to calculate metrics properly using the same methodology as project cards
            const {
              data: allResponses,
              error: responsesError
            } = await supabase.from('survey_responses').select('responses').in('survey_id', systemSurveyIds);
            let csatIndex = 0;
            if (!responsesError && allResponses && allResponses.length > 0) {
              // Use the same CSAT calculation methodology as the project cards
              csatIndex = calculateSystemCSATIndex(allResponses);
              console.log(`Sessions Data Table: CSAT Index calculated using correct methodology for ${project.name}: ${csatIndex}%`);

              // Calculate SUS
              allResponses.forEach(response => {
                const responses = response.responses as Record<string, any>;
                if (responses.q1 !== undefined && responses.q2 !== undefined && responses.q3 !== undefined && responses.q4 !== undefined && responses.q5 !== undefined && responses.q6 !== undefined && responses.q7 !== undefined && responses.q8 !== undefined && responses.q9 !== undefined && responses.q10 !== undefined) {
                  const oddSum = parseInt(responses.q1) + parseInt(responses.q3) + parseInt(responses.q5) + parseInt(responses.q7) + parseInt(responses.q9) - 5;
                  const evenSum = 25 - (parseInt(responses.q2) + parseInt(responses.q4) + parseInt(responses.q6) + parseInt(responses.q8) + parseInt(responses.q10));
                  const susScore = (oddSum + evenSum) * 2.5;
                  totalSusScore += susScore;
                  validSusResponses++;
                }
              });
            }

            // Calculate final metrics
            const susScore = validSusResponses > 0 ? totalSusScore / validSusResponses : 0;
            // Calculate CSAT score (% of users rating csat >= 5 out of 6) for digital projects
            let digitalCsatScore: number | null = null;
            if (allResponses && allResponses.length > 0) {
              let highScorers = 0, validCount = 0;
              allResponses.forEach((r: any) => {
                const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
                if (resp?.csat !== undefined) { const v = parseFloat(String(resp.csat)); if (!isNaN(v)) { validCount++; if (v >= 5) highScorers++; } }
              });
              digitalCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
            }

            projectsData.push({
              projectId: project.id,
              projectName: project.name,
              projectType: project.project_type,
              date: surveyDate,
              dateString: dateString,
              sus: susScore,
              csat: 0,
              csatScore: digitalCsatScore,
              csatIndex: csatIndex,
              users: totalUsers,
              testSessions: systemSurveyIds.length
            });
          }
        }
        setTableData(projectsData);
      } catch (error) {
        console.error("Error fetching project data for table:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProjectsData();
  }, [chapter.id]);

  // Sort the data based on current sortField and direction
  const sortedData = [...tableData].sort((a, b) => {
    const multiplier = sortDirection === 'asc' ? 1 : -1;
    switch (sortField) {
      case 'project':
        return multiplier * a.projectName.localeCompare(b.projectName);
      case 'date':
        // Handle null dates (projects with no tests)
        if (a.date === null && b.date === null) return 0;
        if (a.date === null) return multiplier;
        if (b.date === null) return -multiplier;
        return multiplier * (a.date.getTime() - b.date.getTime());
      case 'sus':
        return multiplier * (a.sus - b.sus);
      case 'csat':
        return multiplier * (a.csatIndex - b.csatIndex);
      case 'users':
        return multiplier * (a.users - b.users);
      case 'testSessions':
        return multiplier * (a.testSessions - b.testSessions);
      default:
        return 0;
    }
  });

  // Handle header click for sorting
  const handleSort = (field: SortField) => {
    if (field === sortField) {
      // Toggle direction if clicking on the same field
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // Set new field and default to ascending for project name, descending for others
      setSortField(field);
      setSortDirection(field === 'project' ? 'asc' : 'desc');
    }
  };

  // Render sort indicator
  const renderSortIndicator = (field: SortField) => {
    const isActive = field === sortField;
    return <SortIcon active={isActive} />;
  };

  // Format date with DD/MM/YYYY format
  const formatDate = (date: Date | null) => {
    if (!date) return "-";
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };
  return <>
      
      
      {/* Raw data table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden mb-8">
        <div className="overflow-x-auto">
          {isLoading ? <div className="p-8 text-center">
              <p className="text-gray-500">Loading session data...</p>
            </div> : tableData.length === 0 ? <div className="p-8 text-center">
              <p className="text-gray-500">No session data available for this chapter</p>
            </div> : <Table>
              <TableHeader>
                <TableRow>
                  <TableHead onClick={() => handleSort('project')} className="text-left cursor-pointer bg-gray-200 font-semibold">
                    Project {renderSortIndicator('project')}
                  </TableHead>
                  <TableHead onClick={() => handleSort('date')} className="text-left cursor-pointer bg-gray-200 font-semibold">
                    Last Session On {renderSortIndicator('date')}
                  </TableHead>
                  <TableHead onClick={() => handleSort('sus')} className="text-left cursor-pointer bg-gray-200 font-semibold">
                    SUS {renderSortIndicator('sus')}
                  </TableHead>
                  <TableHead className="text-left cursor-pointer bg-gray-200 font-semibold">
                    CSAT
                  </TableHead>
                  <TableHead onClick={() => handleSort('users')} className="text-left cursor-pointer bg-gray-200 font-semibold">
                    Users {renderSortIndicator('users')}
                  </TableHead>
                  <TableHead onClick={() => handleSort('testSessions')} className="text-left cursor-pointer bg-gray-200 font-semibold">
                    Test Sessions {renderSortIndicator('testSessions')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedData.map((item, index) => <TableRow key={`${item.projectId}-${index}`}>
                    <TableCell className="font-medium text-left">
                      <Link to={`/project/${item.projectId}`} className="text-[#1b65f8] hover:underline">
                        {item.projectName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-left">{formatDate(item.date)}</TableCell>
                    <TableCell className="text-left">
                      {item.projectType === 'non-digital' ? "N/A" : item.date ? item.sus.toFixed(1) : "-"}
                    </TableCell>
                    <TableCell className="text-left">
                      {item.csatScore !== null ? `${item.csatScore.toFixed(1)}%` : "-"}
                    </TableCell>
                    <TableCell className="text-left">
                      {item.date ? item.users : "-"}
                    </TableCell>
                    <TableCell className="text-left">{item.testSessions || 0}</TableCell>
                  </TableRow>)}
              </TableBody>
            </Table>}
        </div>
      </div>
    </>;
};
export default ChapterDataTable;