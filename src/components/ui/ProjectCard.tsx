// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Project } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import ProjectCardDropdown from "./ProjectCardDropdown";
import TooltipHelper from "@/components/ui/TooltipHelper";
import { supabase } from "@/integrations/supabase/client";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex, calculatePrototypeProjectedSUS } from "@/utils/calculations/prototypeCSAT";
import { getSupportModalityTooltip } from "@/lib/utils/supportModality";

const getSupportModalityNumber = (modality: string): number => {
  if (modality.includes('Strategic')) return 1;
  if (modality.includes('High')) return 2;
  if (modality.includes('Medium')) return 3;
  if (modality.includes('Low') && !modality.includes('Very')) return 4;
  if (modality.includes('Very Low')) return 5;
  return 3;
};

const getSupportModalityDescription = (number: number) => {
  return getSupportModalityTooltip(number);

};

interface ProjectCardProps {
  project: Project;
  onArchive?: (projectId: string) => void;
  onUnarchive?: (projectId: string) => void;
  onRename?: (projectId: string, newName: string) => void;
  className?: string;
  filterStartDate?: string;
  filterEndDate?: string;
}
const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onArchive,
  onUnarchive,
  onRename,
  className,
  filterStartDate,
  filterEndDate
}) => {
  const [testSessionCount, setTestSessionCount] = useState(0);
  const [hasOngoingSurvey, setHasOngoingSurvey] = useState(false);
  const [programmeName, setProgrammeName] = useState<string | null>(null);
  const [supportModality, setSupportModality] = useState<string[] | null>(null);
  const [systemTestingData, setSystemTestingData] = useState<{
    sus: number | null;
    csat: number | null;
    csatScore: number | null;
    users: number | null;
    hasData: boolean;
  }>({
    sus: null,
    csat: null,
    csatScore: null,
    users: null,
    hasData: false
  });
  const [lastSystemTestDate, setLastSystemTestDate] = useState<string | null>(null);
  const [prototypeTestingData, setPrototypeTestingData] = useState<{
    sus: number | null;
    csat: number | null;
    csatScore: number | null;
    users: number | null;
    hasData: boolean;
  }>({
    sus: null,
    csat: null,
    csatScore: null,
    users: null,
    hasData: false
  });
  const [lastPrototypeTestDate, setLastPrototypeTestDate] = useState<string | null>(null);
  const [nonDigitalData, setNonDigitalData] = useState<{
    testSessions: number;
    usersEngaged: number;
    lastTested: string | null;
    hasData: boolean;
    csatScore: number | null;
  }>({
    testSessions: 0,
    usersEngaged: 0,
    lastTested: null,
    hasData: false,
    csatScore: null
  });

  // Fix project type determination - default to 'digital' if undefined/null
  console.log('ProjectCard: Project', project.id, 'project_type:', project.project_type, 'typeof:', typeof project.project_type);
  const isNonDigital = project.project_type === 'non-digital';
  console.log('ProjectCard: isNonDigital:', isNonDigital);
  const isDigital = !isNonDigital; // This covers both 'digital' and undefined/null cases

  useEffect(() => {
    const fetchProjectData = async () => {
      try {
        console.log('ProjectCard: Fetching data for project:', project.id, 'Type:', project.project_type);

        // Fetch programme name from the projects table
        const {
          data: projectData,
          error: projectError
        } = await supabase.from('projects').select('programme_name, support_modality').eq('id', project.id).single();
        if (!projectError && projectData) {
          setProgrammeName(projectData.programme_name);
          setSupportModality(projectData.support_modality);
        }
        if (isNonDigital) {
          console.log('ProjectCard: Fetching scorecard data for non-digital project:', project.id);
          const {
            data: scorecards,
            error: scorecardsError
          } = await supabase.from('scorecards').select('test_sessions, users_engaged, last_tested').eq('project_id', project.id);
          console.log('ProjectCard: Scorecard query result:', {
            scorecards,
            error: scorecardsError
          });
          if (!scorecardsError && scorecards && scorecards.length > 0) {
            const totalTestSessions = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.test_sessions || 0);
            }, 0);
            const totalUsersEngaged = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.users_engaged || 0);
            }, 0);
            console.log('ProjectCard: Calculated totals - Sessions:', totalTestSessions, 'Users:', totalUsersEngaged);
            const mostRecentDate = scorecards.reduce((latest, scorecard) => {
              if (!scorecard.last_tested) return latest;
              if (!latest) return scorecard.last_tested;
              return new Date(scorecard.last_tested) > new Date(latest) ? scorecard.last_tested : latest;
            }, null as string | null);
            // Fetch non-digital survey responses for CSAT calculation
            const { data: ndSurveys } = await supabase
              .from('surveys')
              .select('id')
              .eq('project_id', project.id)
              .eq('testing_type', 'non-digital');
            
            let ndCsatScore: number | null = null;
            if (ndSurveys && ndSurveys.length > 0) {
              const ndSurveyIds = ndSurveys.map(s => s.id);
              const { data: ndResponses } = await supabase
                .from('survey_responses')
                .select('responses')
                .in('survey_id', ndSurveyIds);
              
              if (ndResponses && ndResponses.length > 0) {
                let highScorers = 0;
                let validCount = 0;
                ndResponses.forEach(response => {
                  const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
                  if (resp && resp.csat !== undefined) {
                    const csatVal = parseFloat(String(resp.csat));
                    if (!isNaN(csatVal)) {
                      validCount++;
                      if (csatVal >= 5) highScorers++;
                    }
                  }
                });
                ndCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
              }
            }

            setNonDigitalData({
              testSessions: totalTestSessions,
              usersEngaged: totalUsersEngaged,
              lastTested: mostRecentDate,
              hasData: true,
              csatScore: ndCsatScore
            });
            setTestSessionCount(totalTestSessions);
            setLastSystemTestDate(mostRecentDate);
          } else {
            console.log('ProjectCard: No scorecard data found for project:', project.id);
            
            // Still check for surveys with CSAT data even without scorecards
            const { data: ndSurveys } = await supabase
              .from('surveys')
              .select('id')
              .eq('project_id', project.id)
              .eq('testing_type', 'non-digital');
            
            let ndCsatScore: number | null = null;
            if (ndSurveys && ndSurveys.length > 0) {
              const ndSurveyIds = ndSurveys.map(s => s.id);
              const { data: ndResponses } = await supabase
                .from('survey_responses')
                .select('responses')
                .in('survey_id', ndSurveyIds);
              
              if (ndResponses && ndResponses.length > 0) {
                let highScorers = 0;
                let validCount = 0;
                ndResponses.forEach(response => {
                  const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
                  if (resp && resp.csat !== undefined) {
                    const csatVal = parseFloat(String(resp.csat));
                    if (!isNaN(csatVal)) {
                      validCount++;
                      if (csatVal >= 5) highScorers++;
                    }
                  }
                });
                ndCsatScore = validCount > 0 ? parseFloat(((highScorers / validCount) * 100).toFixed(1)) : null;
              }
            }

            setNonDigitalData({
              testSessions: 0,
              usersEngaged: 0,
              lastTested: null,
              hasData: false,
              csatScore: ndCsatScore
            });
            setTestSessionCount(0);
            setLastSystemTestDate(null);
          }
        } else {
          // Count all surveys for this project
          const sessionQuery = supabase.from('surveys').select('*', {
            count: 'exact',
            head: true
          }).eq('project_id', project.id);
          if (filterStartDate) sessionQuery.gte('start_date', filterStartDate);
          if (filterEndDate) sessionQuery.lte('start_date', filterEndDate + 'T23:59:59');
          const { count: sessionCount, error: countError } = await sessionQuery;
          if (!countError) {
            setTestSessionCount(sessionCount || 0);
          }

          // Check if there are any ongoing surveys
          const now = new Date().toISOString();
          const {
            data: ongoingSurveys,
            error: ongoingError
          } = await supabase.from('surveys').select('*', {
            count: 'exact',
            head: true
          }).eq('project_id', project.id).gt('end_date', now);
          if (!ongoingError && ongoingSurveys && ongoingSurveys.length > 0) {
            setHasOngoingSurvey(true);
          }

          // Fetch system testing surveys but only consider those that have already started and have responses
          const systemQuery = supabase.from('surveys').select('id, end_date, start_date, created_at').eq('project_id', project.id).eq('testing_type', 'system').lte('start_date', now);
          if (filterStartDate) systemQuery.gte('start_date', filterStartDate);
          if (filterEndDate) systemQuery.lte('start_date', filterEndDate + 'T23:59:59');
          const {
            data: systemSurveys,
            error: systemError
          } = await systemQuery.order('end_date', {
            ascending: false
          });
          if (!systemError && systemSurveys && systemSurveys.length > 0) {
            // Filter surveys that actually have responses (completed tests)
            const surveysWithResponses = [];
            for (const survey of systemSurveys) {
              const {
                count: responseCount
              } = await supabase.from('survey_responses').select('*', {
                count: 'exact',
                head: true
              }).eq('survey_id', survey.id);
              if (responseCount && responseCount > 0) {
                surveysWithResponses.push(survey);
              }
            }
            if (surveysWithResponses.length > 0) {
              const surveyIds = surveysWithResponses.map(s => s.id);

              // Set the most recent system test date from surveys with actual responses
              const mostRecentSystemTest = surveysWithResponses[0];
              const mostRecentDate = mostRecentSystemTest.end_date || mostRecentSystemTest.created_at;
              setLastSystemTestDate(mostRecentDate);

              // Get all responses for CSAT calculation using new methodology
              const {
                data: allResponses,
                error: allResponsesError
              } = await supabase.from('survey_responses').select('responses, survey_id').in('survey_id', surveyIds);
              if (!allResponsesError && allResponses && allResponses.length > 0) {
                console.log(`ProjectCard: Processing ${allResponses.length} system test responses for CSAT calculation`);

                // Use new CSAT Index calculation methodology
                const systemCSAT = calculateSystemCSATIndex(allResponses);
                console.log(`ProjectCard: System CSAT Index calculated: ${systemCSAT}%`);

                // Calculate system SUS with proper error handling
                let totalSUS = 0;
                let validSUSCount = 0;
                allResponses.forEach(response => {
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
                const avgSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;
                console.log(`ProjectCard: System SUS calculated: ${avgSUS}`);
                // Calculate CSAT score (% of users who rated csat >= 5 out of 6)
                let csatHighScorers = 0;
                let csatValidCount = 0;
                allResponses.forEach(response => {
                  const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
                  if (resp && resp.csat !== undefined) {
                    const csatVal = parseFloat(String(resp.csat));
                    if (!isNaN(csatVal)) {
                      csatValidCount++;
                      if (csatVal >= 5) csatHighScorers++;
                    }
                  }
                });
                const systemCSATScore = csatValidCount > 0 ? (csatHighScorers / csatValidCount) * 100 : null;

                setSystemTestingData({
                  sus: avgSUS,
                  csat: systemCSAT,
                  csatScore: systemCSATScore !== null ? parseFloat(systemCSATScore.toFixed(1)) : null,
                  users: allResponses.length,
                  hasData: true
                });
              } else {
                setSystemTestingData({
                  sus: null,
                  csat: 0,
                  csatScore: null,
                  users: 0,
                  hasData: false
                });
              }
            } else {
              // No system testing surveys with responses found - set to null to show "Never"
              setLastSystemTestDate(null);
              setSystemTestingData({
                sus: null,
                csat: 0,
                csatScore: null,
                users: 0,
                hasData: false
              });
            }
          } else {
            // No system testing surveys found at all
            setLastSystemTestDate(null);
            setSystemTestingData({
              sus: null,
              csat: 0,
              csatScore: null,
              users: 0,
              hasData: false
            });
          }

          // Fetch prototype testing surveys separately
          const protoQuery = supabase.from('surveys').select('id, end_date, start_date, created_at').eq('project_id', project.id).eq('testing_type', 'prototype').lte('start_date', now);
          if (filterStartDate) protoQuery.gte('start_date', filterStartDate);
          if (filterEndDate) protoQuery.lte('start_date', filterEndDate + 'T23:59:59');
          const {
            data: prototypeSurveys,
            error: prototypeError
          } = await protoQuery.order('end_date', {
            ascending: false
          });
          if (!prototypeError && prototypeSurveys && prototypeSurveys.length > 0) {
            // Filter prototype surveys that actually have responses
            const prototypeSurveysWithResponses = [];
            for (const survey of prototypeSurveys) {
              const {
                count: responseCount
              } = await supabase.from('survey_responses').select('*', {
                count: 'exact',
                head: true
              }).eq('survey_id', survey.id);
              if (responseCount && responseCount > 0) {
                prototypeSurveysWithResponses.push(survey);
              }
            }
            if (prototypeSurveysWithResponses.length > 0) {
              const prototypeSurveyIds = prototypeSurveysWithResponses.map(s => s.id);

              // Set the most recent prototype test date
              // For platform-created surveys: use latest survey_responses.created_at
              // For manually uploaded surveys: use surveys.start_date
              let mostRecentPrototypeDate: string | null = null;
              for (const survey of prototypeSurveysWithResponses) {
                const { data: responses } = await supabase
                  .from('survey_responses')
                  .select('created_at')
                  .eq('survey_id', survey.id)
                  .order('created_at', { ascending: false })
                  .limit(1);
                
                let dateToUse: string | null = null;
                if (responses && responses.length > 0) {
                  // Platform-created survey: use the latest response date
                  dateToUse = responses[0].created_at;
                } else {
                  // Manually uploaded survey (no responses): use start_date
                  dateToUse = survey.start_date;
                }
                
                if (dateToUse && (!mostRecentPrototypeDate || new Date(dateToUse) > new Date(mostRecentPrototypeDate))) {
                  mostRecentPrototypeDate = dateToUse;
                }
              }
              setLastPrototypeTestDate(mostRecentPrototypeDate);

              // Get all prototype responses
              const {
                data: allPrototypeResponses,
                error: allPrototypeResponsesError
              } = await supabase.from('survey_responses').select('responses, survey_id').in('survey_id', prototypeSurveyIds);
              if (!allPrototypeResponsesError && allPrototypeResponses && allPrototypeResponses.length > 0) {
                console.log(`ProjectCard: Processing ${allPrototypeResponses.length} prototype test responses`);

                // Calculate prototype CSAT and projected SUS
                const prototypeCSAT = calculatePrototypeCSATIndex(allPrototypeResponses);
                const prototypeProjectedSUS = calculatePrototypeProjectedSUS(allPrototypeResponses);
                // Calculate prototype CSAT score (% of users who rated csat >= 5 out of 6)
                let protoCsatHigh = 0;
                let protoCsatValid = 0;
                allPrototypeResponses.forEach(response => {
                  const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
                  if (resp && resp.csat !== undefined) {
                    const csatVal = parseFloat(String(resp.csat));
                    if (!isNaN(csatVal)) {
                      protoCsatValid++;
                      if (csatVal >= 5) protoCsatHigh++;
                    }
                  }
                });
                const protoCsatScore = protoCsatValid > 0 ? (protoCsatHigh / protoCsatValid) * 100 : null;

                setPrototypeTestingData({
                  sus: prototypeProjectedSUS,
                  csat: prototypeCSAT,
                  csatScore: protoCsatScore !== null ? parseFloat(protoCsatScore.toFixed(1)) : null,
                  users: allPrototypeResponses.length,
                  hasData: true
                });
              } else {
            setPrototypeTestingData({
              sus: null,
              csat: 0,
              csatScore: null,
              users: 0,
              hasData: false
            });
              }
            } else {
              setLastPrototypeTestDate(null);
              setPrototypeTestingData({
                sus: null,
                csat: 0,
                csatScore: null,
                users: 0,
                hasData: false
              });
            }
          } else {
            setLastPrototypeTestDate(null);
                setPrototypeTestingData({
                  sus: null,
                  csat: 0,
                  csatScore: null,
                  users: 0,
                  hasData: false
                });
          }
        }
      } catch (error) {
        console.error("Error fetching project data:", error);
      }
    };
    fetchProjectData();
  }, [project.id, isNonDigital, filterStartDate, filterEndDate]);
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays === 0) {
      return "Today";
    } else if (diffDays === 1) {
      return "1 day ago";
    } else if (diffDays <= 7) {
      return `${diffDays} days ago`;
    } else if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
    } else if (diffDays < 365) {
      const months = Math.floor(diffDays / 30);
      return months === 1 ? "1 month ago" : `${months} months ago`;
    } else {
      // Calculate actual years difference
      let years = now.getFullYear() - date.getFullYear();
      const monthDiff = now.getMonth() - date.getMonth();
      const dayDiff = now.getDate() - date.getDate();

      // Adjust if we haven't reached the anniversary date yet this year
      if (monthDiff < 0 || monthDiff === 0 && dayDiff < 0) {
        years--;
      }
      return years === 1 ? "1 year ago" : `${years} years ago`;
    }
  };

  // Get color for SUS based on score (matching ChapterCard thresholds)
  const getSusColor = (score: number) => {
    if (isNaN(score) || score === 0) return "#9CA3AF"; // Gray for no data
    if (score >= 80.3) return "#4284FF"; // Blue (A/A+)
    if (score >= 68) return "#00E29C"; // Green (B)
    if (score >= 51) return "#FF9B4E"; // Amber (C-D)
    return "#F35962"; // Red (F)
  };

  // Get color for CSAT based on percentage (matching ChapterCard thresholds)
  const getCsatColor = (percentage: number) => {
    if (isNaN(percentage)) return "#9CA3AF"; // Gray for no data
    if (percentage >= 85) return "#4284FF"; // Blue (A/A+)
    if (percentage >= 75) return "#00E29C"; // Green (B)
    if (percentage >= 65) return "#FF9B4E"; // Amber (C-D)
    return "#F35962"; // Red (F)
  };
  console.log('ProjectCard render:', {
    projectId: project.id,
    projectType: project.project_type,
    isNonDigital,
    nonDigitalData,
    systemTestingData
  });
  return <div className={cn("bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col h-full", className)}>
      {/* Card content */}
      <div className="p-4 flex-1 flex flex-col gap-2 border-gray-300">
        <div className="relative flex items-center justify-between mb-2">
          {/* Badges positioned in top right corner - vertically stacked with auto width */}
          <div className="absolute top-0 right-0 z-10 flex flex-col gap-1 items-end">
            {/* Programme Badge */}
            {programmeName && <Badge variant="outline" className="text-grey-500 border-orange-100 whitespace-nowrap bg-orange-100">
                {programmeName}
              </Badge>}
            {/* Project Type Badge */}
            <Badge variant={isNonDigital ? "outline" : "default"} className={cn(isNonDigital ? "text-grey-500 border-slate-200 bg-slate-200" : "text-grey-500 bg-slate-200", "whitespace-nowrap")}>
              {isNonDigital ? "Non-digital" : "Digital"}
            </Badge>
          </div>
          
          <div className="flex flex-col pr-16 w-60"> {/* Add right padding to avoid overlap with badges */}
            <div className="flex items-center gap-1">
              <h3 className="font-semibold text-neutral-900 text-base">{project.name}</h3>
              {supportModality && supportModality.length > 0 && supportModality.map((modality, index) => {
                const modalityNumber = getSupportModalityNumber(modality);
                const modalityInfo = getSupportModalityDescription(modalityNumber);
                return (
                  <TooltipHelper
                    key={index}
                    content={modalityInfo}
                  >
                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                      {modalityNumber}
                    </div>
                  </TooltipHelper>
                );
              })}
              {project.isArchived}
            </div>
            <div className="flex items-center gap-2 mt-1">
              {/* Ongoing Survey Badge */}
              {!isNonDigital && hasOngoingSurvey && <Badge variant="outline" className="border-green-500 text-green-600 bg-green-50">
                  Ongoing Survey
                </Badge>}
            </div>
            <div className="flex items-center mt-0.5">
              <span className="text-sm text-gray-500">
                {testSessionCount} test {testSessionCount === 1 ? "session" : "sessions"}
              </span>
            </div>
          </div>
          
          {(onArchive || onUnarchive || onRename) && <ProjectCardDropdown project={project} onArchive={onArchive} onUnarchive={onUnarchive} onRename={onRename} />}
        </div>
        
        {!isNonDigital && <div className="flex gap-4 min-w-0 pb-3 min-h-[160px]">
            {/* Prototype Testing Section - Left */}
            <div className="flex-1 min-w-0">
              {prototypeTestingData.hasData ? <div>
                  <p className="mb-2 text-sm font-medium text-neutral-600">Prototype Testing</p>
                   <div className="text-xs text-neutral-600 text-left mb-0.5">
                     <span className="font-medium text-neutral-600">Total Users Engaged:</span> {prototypeTestingData.users !== null ? prototypeTestingData.users : "-"}
                   </div>
                   <div className="text-xs text-neutral-600 text-left mb-3">
                     <span className="font-medium">Last Tested:</span> {formatDate(lastPrototypeTestDate)}
                   </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-neutral-600 text-xs">Proj. SUS</span>
                        <span style={{ color: getSusColor(prototypeTestingData.sus || 0) }} className="text-sm font-bold">
                          {prototypeTestingData.sus !== null ? prototypeTestingData.sus.toFixed(1) : "-"}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="h-2 rounded-full" style={{
                          width: `${prototypeTestingData.sus ? Math.min(100, prototypeTestingData.sus / 100 * 100) : 0}%`,
                          backgroundColor: getSusColor(prototypeTestingData.sus || 0)
                        }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-neutral-600 text-xs">CSAT</span>
                        <span style={{ color: getCsatColor(prototypeTestingData.csatScore || 0) }} className="text-sm font-bold">
                          {prototypeTestingData.csatScore !== null ? `${prototypeTestingData.csatScore.toFixed(1)}%` : '-'}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="h-2 rounded-full" style={{
                          width: `${prototypeTestingData.csatScore ? Math.min(100, prototypeTestingData.csatScore) : 0}%`,
                          backgroundColor: getCsatColor(prototypeTestingData.csatScore || 0)
                        }}></div>
                      </div>
                    </div>
                  </div>
                </div> : <div className="flex-1 flex flex-col">
                  <p className="mb-2 text-sm font-medium text-neutral-400">Prototype Testing</p>
                  <div className="flex items-center text-left text-neutral-400 text-xs mt-3 flex-1">
                    No prototype testing conducted yet
                  </div>
                </div>}
            </div>
            
            {/* Divider */}
            <div className="w-px bg-gray-200"></div>
            
            {/* System Testing Section - Right */}
            <div className="flex-1 min-w-0">
              {systemTestingData.hasData ? <div>
                  <p className="mb-2 text-sm font-medium text-neutral-600">System Testing</p>
                   <div className="text-xs text-neutral-600 text-left mb-0.5">
                     <span className="font-medium">Total Users Engaged:</span> {systemTestingData.users !== null ? systemTestingData.users : "-"}
                   </div>
                   <div className="text-xs text-neutral-600 text-left mb-3">
                     <span className="font-medium">Last Tested:</span> {formatDate(lastSystemTestDate)}
                   </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-neutral-600 text-xs">SUS</span>
                        <span style={{ color: getSusColor(systemTestingData.sus || 0) }} className="text-sm font-bold">
                          {systemTestingData.sus !== null ? systemTestingData.sus.toFixed(1) : "-"}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="h-2 rounded-full" style={{
                          width: `${systemTestingData.sus ? Math.min(100, systemTestingData.sus / 100 * 100) : 0}%`,
                          backgroundColor: getSusColor(systemTestingData.sus || 0)
                        }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-neutral-600 text-xs">CSAT</span>
                        <span style={{ color: getCsatColor(systemTestingData.csatScore || 0) }} className="text-sm font-bold">
                          {systemTestingData.csatScore !== null ? `${systemTestingData.csatScore.toFixed(1)}%` : '-'}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="h-2 rounded-full" style={{
                          width: `${systemTestingData.csatScore ? Math.min(100, systemTestingData.csatScore) : 0}%`,
                          backgroundColor: getCsatColor(systemTestingData.csatScore || 0)
                        }}></div>
                      </div>
                    </div>
                  </div>
                </div> : <div className="flex-1 flex flex-col">
                  <p className="text-sm mb-2 font-medium text-neutral-400">System Testing</p>
                  <div className="flex items-center text-left text-neutral-400 text-xs mt-3 flex-1">
                    No system testing conducted yet
                  </div>
                </div>}
            </div>
          </div>}
        
        {isNonDigital && <div className="text-xs text-neutral-600 text-left mb-0.5">
            <span className="font-medium">Users Engaged:</span> {nonDigitalData.usersEngaged}
          </div>}
        
        {isNonDigital && <div className="text-xs text-neutral-600 text-left mb-2">
            <span className="font-medium">Last Tested:</span> {formatDate(lastSystemTestDate)}
          </div>}
        
        {isNonDigital && <div className="text-left mt-2">
            <div className="flex items-end gap-6">
              <div>
                <p className="text-xs text-neutral-500">CSAT</p>
                <p className="font-medium text-black text-base">
                  {nonDigitalData.csatScore !== null ? `${nonDigitalData.csatScore.toFixed(1)}%` : '-'}
                </p>
              </div>
            </div>
          </div>}
        
        <div className="mt-auto">
          <Link to={`/project/${project.id}`} className="block w-full">
            <button className="w-full px-4 py-2 bg-white border border-blue-600 rounded-md text-sm font-medium text-blue-600 hover:bg-gray-100">
              View Details
            </button>
          </Link>
        </div>
      </div>
    </div>;
};
export default ProjectCard;