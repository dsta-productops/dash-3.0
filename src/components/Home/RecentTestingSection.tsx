// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { format, differenceInDays } from "date-fns";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import TooltipHelper from "@/components/ui/TooltipHelper";

interface Survey {
  id: string;
  project_id: string;
  project_name: string;
  chapter_name: string;
  programme_name?: string;
  start_date: string;
  end_date: string;
  testing_type: "prototype" | "system" | "baseline";
  remarks?: string;
  created_at: string;
  latestResponseDate?: string;
  project_type?: string;
}

const getSusColor = (score: number) => {
  if (isNaN(score) || score === 0) return "#9CA3AF";
  if (score >= 80.3) return "#4284FF";
  if (score >= 68) return "#00E29C";
  if (score >= 51) return "#FF9B4E";
  return "#F35962";
};

const getCsatColor = (percentage: number) => {
  if (isNaN(percentage)) return "#9CA3AF";
  if (percentage >= 85) return "#4284FF";
  if (percentage >= 75) return "#00E29C";
  if (percentage >= 65) return "#FF9B4E";
  return "#F35962";
};

const RecentTestingCard = ({
  survey,
  metrics
}: {
  survey: Survey;
  metrics: {
    sus: string;
    csat: string;
    users: number;
  };
}) => {
  const navigate = useNavigate();
  const { isSuperAdmin, isUXSC, activeRole } = useAuth();
  const isDstaStaff = activeRole === 'user_non_di' || activeRole === 'dsta_user' || activeRole === 'user_vendor';

  const daysSinceTest = differenceInDays(new Date(), new Date(survey.start_date));
  const lastTestedText = (() => {
    if (daysSinceTest === 0) return "Today";
    if (daysSinceTest === 1) return "1 day ago";
    if (daysSinceTest <= 7) return `${daysSinceTest} days ago`;
    if (daysSinceTest < 30) {
      const weeks = Math.floor(daysSinceTest / 7);
      return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
    }
    if (daysSinceTest < 365) {
      const months = Math.floor(daysSinceTest / 30);
      return months === 1 ? "1 month ago" : `${months} months ago`;
    }
    const now = new Date();
    const testDate = new Date(survey.start_date);
    let years = now.getFullYear() - testDate.getFullYear();
    const monthDiff = now.getMonth() - testDate.getMonth();
    const dayDiff = now.getDate() - testDate.getDate();
    if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
      years--;
    }
    return years === 1 ? "1 year ago" : `${years} years ago`;
  })();

  const handleClick = () => {
    navigate(`/surveys`, {
      state: {
        viewResults: true,
        surveyId: survey.id
      }
    });
  };

  const isPrototype = survey.testing_type === "prototype";
  const isBaseline = survey.testing_type === "baseline";
  const isNonDigital = survey.project_type === 'non-digital';

  // Parse numeric values for progress bars
  const susNum = parseFloat(metrics.sus) || 0;
  const csatStr = metrics.csat.replace('%', '');
  const csatNum = parseFloat(csatStr) || 0;

  return (
    <div
      className="bg-gray-50 rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow flex flex-col h-full"
      onClick={handleClick}
    >
      {/* Header - Project info & badge */}
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm text-neutral-900 break-words">{survey.project_name}</p>
          <p className="text-xs text-gray-500 truncate">{survey.chapter_name}</p>
        </div>
        <div className="flex-shrink-0 -mt-0.5">
          {isBaseline ? (
            <Badge variant="baseline" className="font-medium text-[10px]">Baseline</Badge>
          ) : isNonDigital ? (
            <Badge variant="secondary" className="font-medium text-[10px]">Non-digital</Badge>
          ) : (
            <Badge variant={isPrototype ? "prototype" : "system"} className="font-medium text-[10px]">
              {isPrototype ? "Prototype" : "System"}
            </Badge>
          )}
        </div>
      </div>

      {/* Last tested & users info */}
      <div className="text-xs text-gray-500 mb-3">
        <p>Last tested: {lastTestedText}</p>
        <p>Users: {metrics.users}</p>
      </div>

      {/* Metrics with progress bars */}
      <div className="space-y-2.5 mt-auto">
        {isNonDigital ? (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-neutral-600 text-xs">CSAT</span>
              <span style={{ color: csatNum > 0 ? getCsatColor(csatNum) : '#9CA3AF' }} className="text-xs font-bold">
                {metrics.csat !== '-' ? metrics.csat : '-'}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="h-2 rounded-full"
                style={{
                  width: `${csatNum > 0 ? Math.min(100, csatNum) : 0}%`,
                  backgroundColor: getCsatColor(csatNum)
                }}
              ></div>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs">{isPrototype ? "Projected SUS" : "SUS"}</span>
                <span style={{ color: susNum > 0 ? getSusColor(susNum) : '#9CA3AF' }} className="text-xs font-bold">
                  {metrics.sus !== '-' ? metrics.sus : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${susNum > 0 ? Math.min(100, susNum / 100 * 100) : 0}%`,
                    backgroundColor: getSusColor(susNum)
                  }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-600 text-xs">CSAT</span>
                <span style={{ color: csatNum > 0 ? getCsatColor(csatNum) : '#9CA3AF' }} className="text-xs font-bold">
                  {metrics.csat !== '-' ? metrics.csat : '-'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${csatNum > 0 ? Math.min(100, csatNum) : 0}%`,
                    backgroundColor: getCsatColor(csatNum)
                  }}
                ></div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const RecentTestingSection = () => {
  const navigate = useNavigate();
  const { isUXSC, isSuperAdmin, activeRole, supabaseUser } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;
  const [recentTests, setRecentTests] = useState<Survey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [surveyMetrics, setSurveyMetrics] = useState<Record<string, {
    sus: string;
    csatScore: string;
    users: number;
  }>>({});
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const debouncedFetch = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      fetchRecentTests();
    }, 5000);
  };

  useEffect(() => {
    fetchRecentTests();
    const channel = supabase.channel('survey-changes').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'surveys'
    }, () => {
      debouncedFetch();
    }).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'survey_responses'
    }, () => {
      debouncedFetch();
    }).subscribe();
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [isRegularOrDsta, supabaseUser]);

  const fetchRecentTests = async () => {
    setIsLoading(true);
    try {
      // For regular/DSTA users, get their tagged projects from both sources
      let userProjectIds: string[] | null = null;
      if (isRegularOrDsta && supabaseUser) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_project, work_email, email, display_name')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        const onboardingIds: string[] = profile?.onboarding_project || [];

        // Also fetch projects assigned via project_team_members
        const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
        const displayName = profile?.display_name;
        let teamProjectIds: string[] = [];

        if (userEmail || displayName) {
          const orFilters: string[] = [];
          if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
          if (displayName) orFilters.push(`name.eq.${displayName}`);

          const { data: nominalData } = await supabase
            .from('nominal_roll')
            .select('id')
            .or(orFilters.join(','))
            .eq('is_archived', false);

          if (nominalData && nominalData.length > 0) {
            const memberIds = nominalData.map(n => n.id);
            const { data: teamData } = await supabase
              .from('project_team_members')
              .select('project_id')
              .in('team_member_id', memberIds);

            teamProjectIds = (teamData || []).map(t => t.project_id);
          }
        }

        userProjectIds = [...new Set([...onboardingIds, ...teamProjectIds])];
      }

      let query = supabase.from('surveys').select('id, project_id, project_name, chapter_name, start_date, end_date, testing_type, remarks, created_at').order('start_date', { ascending: false });

      // For regular/DSTA users, filter by tagged projects and 90-day window
      if (isRegularOrDsta) {
        if (!userProjectIds || userProjectIds.length === 0) {
          setRecentTests([]);
          setIsLoading(false);
          return;
        }
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
        query = query
          .in('project_id', userProjectIds)
          .gte('start_date', ninetyDaysAgo.toISOString());
      }

      const { data: allSurveys, error: surveysError } = await query;
      if (surveysError) throw surveysError;
      if (!allSurveys || allSurveys.length === 0) {
        setRecentTests([]);
        setIsLoading(false);
        return;
      }

      // Collect all survey IDs and project IDs for batch queries
      const surveyIds = allSurveys.map(s => s.id);
      const projectIds = [...new Set(allSurveys.map(s => s.project_id))];

      // Batch queries: survey_responses (for dates + filtering), survey_metrics, projects
      const [
        { data: allResponses, error: respErr },
        { data: allMetrics, error: metricsErr },
        { data: allProjects, error: projErr }
      ] = await Promise.all([
        supabase.from('survey_responses').select('survey_id, created_at, responses').in('survey_id', surveyIds),
        supabase.from('survey_metrics').select('survey_id, response_count, sus_score, csat, testing_type').in('survey_id', surveyIds),
        supabase.from('projects').select('id, programme_name, project_type, project_status, is_archived, chapter_id').in('id', projectIds)
      ]);

      if (respErr) throw respErr;
      if (metricsErr) throw metricsErr;
      if (projErr) throw projErr;

      // Build lookup maps
      const responsesBySurvey = new Map<string, { created_at: string; responses: any }[]>();
      (allResponses || []).forEach(r => {
        if (!responsesBySurvey.has(r.survey_id)) responsesBySurvey.set(r.survey_id, []);
        responsesBySurvey.get(r.survey_id)!.push(r);
      });

      const metricsBySurvey = new Map<string, any>();
      (allMetrics || []).forEach(m => metricsBySurvey.set(m.survey_id, m));

      const projectsMap = new Map<string, any>();
      (allProjects || []).forEach(p => projectsMap.set(p.id, p));

      // Filter and enrich surveys
      const validSurveys: Survey[] = [];
      for (const survey of allSurveys) {
        // Exclude benchmark chapter surveys
        if (survey.chapter_name?.toLowerCase().includes('benchmark')) continue;
        const responses = responsesBySurvey.get(survey.id);
        if (!responses || responses.length === 0) continue;

        const project = projectsMap.get(survey.project_id);
        if (!project || project.is_archived || project.project_status === 'on_hold') continue;
        // Exclude benchmark chapter projects
        if (project.chapter_id?.toLowerCase().includes('benchmark') || project.chapter_id === 'benchmarks') continue;

        const latestResponseDate = responses
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0].created_at;

        validSurveys.push({
          ...survey,
          testing_type: survey.testing_type as "prototype" | "system" | "baseline",
          latestResponseDate,
          programme_name: project.programme_name,
          project_type: project.project_type,
        });

        if (validSurveys.length >= 3) break;
      }

      setRecentTests(validSurveys);

      // Build metrics from precomputed survey_metrics (or raw responses for baseline)
      const metricsData: Record<string, any> = {};
      for (const survey of validSurveys) {
        const metric = metricsBySurvey.get(survey.id);
        const responses = responsesBySurvey.get(survey.id) || [];
        const users = metric?.response_count ?? responses.length;

        let susDisplay = '-';
        let csatDisplay = '-';

        if (metric) {
          // Precomputed metrics exist (prototype/system)
          if (metric.sus_score !== null && metric.sus_score !== undefined) {
            susDisplay = parseFloat(metric.sus_score).toFixed(1);
          }
          if (metric.csat !== null && metric.csat !== undefined) {
            csatDisplay = `${parseFloat(metric.csat).toFixed(1)}%`;
          }
        } else if (survey.testing_type === 'baseline' && responses.length > 0) {
          // Baseline: calculate from raw responses using system SUS formula
          const susScores: number[] = [];
          let csatAbove5Count = 0;
          let csatTotalCount = 0;

          for (const r of responses) {
            const resp = r.responses;
            if (resp) {
              const q1 = parseFloat(resp.q1); const q2 = parseFloat(resp.q2);
              const q3 = parseFloat(resp.q3); const q4 = parseFloat(resp.q4);
              const q5 = parseFloat(resp.q5); const q6 = parseFloat(resp.q6);
              const q7 = parseFloat(resp.q7); const q8 = parseFloat(resp.q8);
              const q9 = parseFloat(resp.q9); const q10 = parseFloat(resp.q10);
              if (!isNaN(q1) && !isNaN(q10)) {
                const sus = ((q1 + q3 + q5 + q7 + q9 - 5) + (25 - (q2 + q4 + q6 + q8 + q10))) * 2.5;
                susScores.push(sus);
              }
              const csat = parseFloat(resp.csat);
              if (!isNaN(csat)) {
                csatTotalCount++;
                if (csat >= 5) csatAbove5Count++;
              }
            }
          }

          if (susScores.length > 0) {
            const avgSus = susScores.reduce((a, b) => a + b, 0) / susScores.length;
            susDisplay = avgSus.toFixed(1);
          }
          if (csatTotalCount > 0) {
            const csatPct = (csatAbove5Count / csatTotalCount) * 100;
            csatDisplay = `${csatPct.toFixed(1)}%`;
          }
        }

        metricsData[survey.id] = {
          sus: susDisplay,
          csat: csatDisplay,
          csatScore: '0',
          users: users
        };
      }
      setSurveyMetrics(metricsData);
    } catch (error) {
      console.error("Error fetching recent tests:", error);
      toast.error("Error loading recent test data");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <h2 className="text-xl font-semibold mb-4 text-left h-8 flex items-center gap-1.5">Recent Test Sessions{isRegularOrDsta && <TooltipHelper content="Showing test sessions from your tagged projects within the past 90 days." />}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full rounded-lg" />)}
        </div>
      </div>
    );
  }

  if (recentTests.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <h2 className="text-xl font-semibold mb-4 text-left h-8 flex items-center gap-1.5">Recent Test Sessions{isRegularOrDsta && <TooltipHelper content="Showing test sessions from your tagged projects within the past 90 days." />}</h2>
        <div className="bg-white border border-gray-200 rounded-lg p-6 text-center flex-1 flex items-center justify-center">
          {isRegularOrDsta ? (
            <div className="space-y-2">
              <p className="text-gray-500 font-medium">No test sessions in the past 90 days</p>
              <p className="text-gray-400 text-sm">Please check if testing is required for your projects and conduct testing regularly to keep your metrics up to date.</p>
            </div>
          ) : (
            <p className="text-gray-500">No recent testing sessions with survey responses found.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <h2 className="text-xl font-semibold mb-4 text-left h-8 flex items-center gap-1.5">Recent Test Sessions{isRegularOrDsta && <TooltipHelper content="Showing test sessions from your tagged projects within the past 90 days." />}</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
        {recentTests.map(survey => {
          const metrics = surveyMetrics[survey.id] || {
            sus: '-',
            csat: '-',
            users: 0
          };
          return <RecentTestingCard key={survey.id} survey={survey} metrics={metrics} />;
        })}
      </div>
    </div>
  );
};

export default RecentTestingSection;