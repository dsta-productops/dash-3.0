// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalYears } from "@/lib/data";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex } from "@/utils/calculations/prototypeCSAT";

export interface PortfolioStats {
  testCount: number;
  userCount: number;
  csatIndex: number;
  avgSUS: number;
  prototypeSUS: number;
  systemSUS: number;
  prototypeCSAT: number;
  systemCSAT: number;
  prototypeCSATScore: number;
  systemCSATScore: number;
  projectCount: number;
}

export interface PortfolioWithStats {
  id: string;
  stats: PortfolioStats;
  teamMembers: number;
  daysSinceLastTest: number | null;
}

/**
 * Fetches stats only for the given portfolio IDs.
 * Results are cached and merged across batches.
 */
export const usePortfolioStats = (
  portfolioIds: string[],
  selectedYearId?: string,
  selectedQuarterId?: string | null
) => {
  const [statsMap, setStatsMap] = useState<Record<string, PortfolioWithStats>>({});
  const [isLoading, setIsLoading] = useState(false);
  const loadedRef = useRef<Set<string>>(new Set());

  // Reset cache when year/quarter changes
  useEffect(() => {
    loadedRef.current = new Set();
    setStatsMap({});
  }, [selectedYearId, selectedQuarterId]);

  useEffect(() => {
    const newIds = portfolioIds.filter(id => !loadedRef.current.has(id));
    if (newIds.length === 0) return;

    const fetchStats = async () => {
      setIsLoading(true);
      try {
        const results = await Promise.all(
          newIds.map(async (portfolioId) => {
            const stats = await calculatePortfolioStats(portfolioId, selectedYearId, selectedQuarterId);

            // Get team members
            const { data: portfolioTeamMembers } = await supabase
              .from('project_team_members')
              .select('team_member_name, projects!inner(portfolio_id)')
              .eq('projects.portfolio_id', portfolioId);

            const uniqueTeamMembers = new Set<string>();
            portfolioTeamMembers?.forEach(member => {
              if (member.team_member_name) uniqueTeamMembers.add(member.team_member_name);
            });

            return {
              id: portfolioId,
              stats: {
                testCount: stats.totalSessions,
                userCount: stats.totalUsers,
                csatIndex: stats.systemCSAT,
                avgSUS: stats.systemSUS,
                prototypeSUS: stats.prototypeSUS,
                systemSUS: stats.systemSUS,
                prototypeCSAT: stats.prototypeCSAT,
                systemCSAT: stats.systemCSAT,
                prototypeCSATScore: stats.prototypeCSATScore,
                systemCSATScore: stats.systemCSATScore,
                projectCount: stats.totalProjects,
              },
              teamMembers: uniqueTeamMembers.size,
              daysSinceLastTest: stats.daysSinceLastTest,
            } as PortfolioWithStats;
          })
        );

        // Mark as loaded and merge
        newIds.forEach(id => loadedRef.current.add(id));
        setStatsMap(prev => {
          const next = { ...prev };
          results.forEach(r => { next[r.id] = r; });
          return next;
        });
      } catch (err) {
        console.error('Error fetching portfolio stats:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [portfolioIds, selectedYearId, selectedQuarterId]);

  return { statsMap, isLoading };
};

const calculatePortfolioStats = async (
  portfolioId: string,
  selectedYearId?: string,
  selectedQuarterId?: string | null
) => {
  try {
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

    const { data: allProjects, error: projectsError } = await supabase
      .from('projects')
      .select('id, name, is_archived, project_status')
      .eq('portfolio_id', portfolioId);

    if (projectsError) throw projectsError;

    // Only count active projects (exclude archived and on-hold)
    const projects = (allProjects || []).filter(
      p => !p.is_archived && p.project_status !== 'on_hold' && p.project_status !== 'on hold'
    );

    if (!projects || projects.length === 0) {
      return {
        totalProjects: 0, totalSessions: 0, totalUsers: 0, avgSUS: 0,
        prototypeSUS: 0, prototypeCSAT: 0, systemCSAT: 0, systemSUS: 0,
        prototypeCSATScore: 0, systemCSATScore: 0, projects: [], daysSinceLastTest: null,
      };
    }

    const projectIds = projects.map(p => p.id);

    let systemSurveyQuery = supabase
      .from('surveys')
      .select('id, project_id, end_date, start_date')
      .in('project_id', projectIds)
      .eq('testing_type', 'system');

    let prototypeSurveyQuery = supabase
      .from('surveys')
      .select('id, project_id, end_date, start_date')
      .in('project_id', projectIds)
      .eq('testing_type', 'prototype');

    if (startDate && endDate) {
      systemSurveyQuery = systemSurveyQuery.gte('start_date', startDate).lte('start_date', endDate);
      prototypeSurveyQuery = prototypeSurveyQuery.gte('start_date', startDate).lte('start_date', endDate);
    }

    const [
      { data: systemSurveys, error: systemSurveysError },
      { data: prototypeSurveys, error: prototypeSurveysError }
    ] = await Promise.all([systemSurveyQuery, prototypeSurveyQuery]);

    if (systemSurveysError) throw systemSurveysError;
    if (prototypeSurveysError) throw prototypeSurveysError;

    // Days since last test
    let daysSinceLastTest: number | null = null;
    const allSurveys = [...(systemSurveys || []), ...(prototypeSurveys || [])];

    if (allSurveys.length > 0) {
      let mostRecentDate: string | null = null;
      for (const survey of allSurveys) {
        const { data: responses } = await supabase
          .from('survey_responses')
          .select('created_at')
          .eq('survey_id', survey.id)
          .order('created_at', { ascending: false })
          .limit(1);

        let dateToUse: string | null = null;
        if (responses && responses.length > 0) {
          dateToUse = responses[0].created_at;
        } else {
          dateToUse = survey.start_date;
        }
        if (dateToUse && (!mostRecentDate || new Date(dateToUse) > new Date(mostRecentDate))) {
          mostRecentDate = dateToUse;
        }
      }
      if (mostRecentDate) {
        daysSinceLastTest = Math.floor((Date.now() - new Date(mostRecentDate).getTime()) / (1000 * 60 * 60 * 24));
      }
    }

    // System metrics
    let systemCSAT = 0, systemSUS = 0, systemUsers = 0, systemCSATScore = 0;
    if (systemSurveys && systemSurveys.length > 0) {
      const systemSurveyIds = systemSurveys.map(s => s.id);
      const { data: systemResponses, error: systemResponsesError } = await supabase
        .from('survey_responses')
        .select('id, responses, survey_id')
        .in('survey_id', systemSurveyIds);
      if (systemResponsesError) throw systemResponsesError;

      if (systemResponses && systemResponses.length > 0) {
        systemUsers = systemResponses.length;
        systemCSAT = calculateSystemCSATIndex(systemResponses);

        let highCSATCount = 0, validCSATCount = 0;
        systemResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r?.csat) {
            const csatVal = parseFloat(String(r.csat));
            if (!isNaN(csatVal)) { validCSATCount++; if (csatVal >= 5) highCSATCount++; }
          }
        });
        systemCSATScore = validCSATCount > 0 ? (highCSATCount / validCSATCount) * 100 : 0;

        let totalSUS = 0, validSUSCount = 0;
        systemResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r && typeof r === 'object' &&
            r.q1 !== undefined && r.q2 !== undefined && r.q3 !== undefined &&
            r.q4 !== undefined && r.q5 !== undefined && r.q6 !== undefined &&
            r.q7 !== undefined && r.q8 !== undefined && r.q9 !== undefined &&
            r.q10 !== undefined) {
            const vals = [r.q1, r.q2, r.q3, r.q4, r.q5, r.q6, r.q7, r.q8, r.q9, r.q10].map(v => parseInt(String(v)));
            if (vals.every(v => !isNaN(v))) {
              const oddSum = vals[0] + vals[2] + vals[4] + vals[6] + vals[8] - 5;
              const evenSum = 25 - (vals[1] + vals[3] + vals[5] + vals[7] + vals[9]);
              totalSUS += (oddSum + evenSum) * 2.5;
              validSUSCount++;
            }
          }
        });
        systemSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;
      }
    }

    // Prototype metrics
    let prototypeCSAT = 0, prototypeSUS = 0, prototypeUsers = 0, prototypeCSATScore = 0;
    if (prototypeSurveys && prototypeSurveys.length > 0) {
      const prototypeSurveyIds = prototypeSurveys.map(s => s.id);
      const { data: prototypeResponses, error: protoErr } = await supabase
        .from('survey_responses')
        .select('id, responses, survey_id')
        .in('survey_id', prototypeSurveyIds);
      if (protoErr) throw protoErr;

      if (prototypeResponses && prototypeResponses.length > 0) {
        prototypeUsers = prototypeResponses.length;

        let totalCSATIndex = 0, surveysWithCSAT = 0;
        prototypeSurveyIds.forEach(surveyId => {
          const surveyResps = prototypeResponses.filter(r => r.survey_id === surveyId);
          if (surveyResps.length > 0) {
            totalCSATIndex += calculatePrototypeCSATIndex(surveyResps);
            surveysWithCSAT++;
          }
        });
        prototypeCSAT = surveysWithCSAT > 0 ? parseFloat((totalCSATIndex / surveysWithCSAT).toFixed(1)) : 0;

        let highProtoCSATCount = 0, validProtoCSATCount = 0;
        prototypeResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r?.csat) {
            const csatVal = parseFloat(String(r.csat));
            if (!isNaN(csatVal)) { validProtoCSATCount++; if (csatVal >= 5) highProtoCSATCount++; }
          }
        });
        prototypeCSATScore = validProtoCSATCount > 0 ? (highProtoCSATCount / validProtoCSATCount) * 100 : 0;

        let totalProjectedSUS = 0, validProjectedSUSCount = 0;
        prototypeResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r && r.easeOfUse !== undefined && r.needs !== undefined) {
            const easeOfUse = parseInt(String(r.easeOfUse));
            const needs = parseInt(String(r.needs));
            if (!isNaN(easeOfUse) && !isNaN(needs)) {
              totalProjectedSUS += ((easeOfUse + needs) / 2 - 1) * 20;
              validProjectedSUSCount++;
            }
          }
        });
        prototypeSUS = validProjectedSUSCount > 0 ? totalProjectedSUS / validProjectedSUSCount : 0;
      }
    }

    const totalSessions = (systemSurveys?.length || 0) + (prototypeSurveys?.length || 0);
    const totalUsers = systemUsers + prototypeUsers;
    const avgSUS = totalUsers > 0 ? ((systemSUS * systemUsers) + (prototypeSUS * prototypeUsers)) / totalUsers : 0;

    return {
      totalProjects: projects.length,
      totalSessions,
      totalUsers,
      avgSUS: parseFloat(avgSUS.toFixed(1)),
      prototypeSUS: parseFloat(prototypeSUS.toFixed(1)),
      prototypeCSAT: parseFloat(prototypeCSAT.toFixed(1)),
      systemCSAT: parseFloat(systemCSAT.toFixed(1)),
      systemSUS: parseFloat(systemSUS.toFixed(1)),
      prototypeCSATScore: parseFloat(prototypeCSATScore.toFixed(1)),
      systemCSATScore: parseFloat(systemCSATScore.toFixed(1)),
      projects,
      daysSinceLastTest,
    };
  } catch (error) {
    console.error("Error calculating portfolio stats:", error);
    return {
      totalProjects: 0, totalSessions: 0, totalUsers: 0, avgSUS: 0,
      prototypeSUS: 0, prototypeCSAT: 0, systemCSAT: 0, systemSUS: 0,
      prototypeCSATScore: 0, systemCSATScore: 0, projects: [], daysSinceLastTest: null,
    };
  }
};
