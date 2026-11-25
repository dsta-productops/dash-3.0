
// @ts-nocheck
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalYears } from "@/lib/data";

export const useOverallStats = (selectedYearId: string, selectedQuarterId: string | null, userProjectIds?: string[] | null) => {
  const [totalProjects, setTotalProjects] = useState(0);
  const [totalTests, setTotalTests] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [avgSUS, setAvgSUS] = useState(0);
  const [avgCSATScore, setAvgCSATScore] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Whether to filter by user's tagged projects
  const shouldFilterByUser = Array.isArray(userProjectIds);

  useEffect(() => {
    const fetchOverallStats = async () => {
      try {
        setIsLoading(true);

        // If user-scoped but no projects tagged, return zeros
        if (shouldFilterByUser && userProjectIds.length === 0) {
          setTotalProjects(0);
          setTotalTests(0);
          setTotalUsers(0);
          setAvgSUS(0);
          setAvgCSATScore(0);
          setIsLoading(false);
          return;
        }

        const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
        if (!selectedYear) {
          setTotalProjects(0);
          setTotalTests(0);
          setTotalUsers(0);
          setAvgSUS(0);
          setAvgCSATScore(0);
          setIsLoading(false);
          return;
        }

        let startDate = selectedYear.startDate;
        let endDate = selectedYear.endDate;
        let applyDateFilter = selectedYearId !== 'all-time';

        if (selectedQuarterId && selectedYearId !== 'all-time') {
          const selectedQuarter = selectedYear.quarters.find(q => q.id === selectedQuarterId);
          if (selectedQuarter) {
            startDate = selectedQuarter.startDate;
            endDate = selectedQuarter.endDate;
          }
        }

        const HIDDEN_CHAPTERS_FILTER = '(benchmarks,productstrategy)';

        // Count projects, optionally filtered by user's tagged projects
        let allProjectsQuery = supabase
          .from('projects')
          .select('id')
          .eq('is_archived', false)
          .eq('project_status', 'active')
          .not('chapter_id', 'in', HIDDEN_CHAPTERS_FILTER);

        if (shouldFilterByUser) {
          allProjectsQuery = allProjectsQuery.in('id', userProjectIds);
        }

        const { data: allProjects, error: projectsError } = await allProjectsQuery;
        if (projectsError) throw projectsError;

        const totalProjectsCount = allProjects?.length || 0;
        setTotalProjects(totalProjectsCount);

        if (!allProjects || allProjects.length === 0) {
          setTotalTests(0);
          setTotalUsers(0);
          setAvgSUS(0);
          setAvgCSATScore(0);
          setIsLoading(false);
          return;
        }

        let digitalQuery = supabase
          .from('projects')
          .select('id')
          .neq('project_type', 'non-digital')
          .eq('is_archived', false)
          .eq('project_status', 'active')
          .not('chapter_id', 'in', HIDDEN_CHAPTERS_FILTER);

        if (shouldFilterByUser) {
          digitalQuery = digitalQuery.in('id', userProjectIds);
        }

        const { data: digitalProjects, error: digitalProjectsError } = await digitalQuery;
        if (digitalProjectsError) throw digitalProjectsError;

        let ndQuery = supabase
          .from('projects')
          .select('id')
          .eq('project_type', 'non-digital')
          .eq('is_archived', false)
          .eq('project_status', 'active')
          .not('chapter_id', 'in', HIDDEN_CHAPTERS_FILTER);

        if (shouldFilterByUser) {
          ndQuery = ndQuery.in('id', userProjectIds);
        }

        const { data: nonDigitalProjects, error: ndProjectsError } = await ndQuery;
        if (ndProjectsError) throw ndProjectsError;

        const digitalProjectIds = digitalProjects?.map(p => p.id) || [];
        const nonDigitalProjectIds = nonDigitalProjects?.map(p => p.id) || [];

        let surveysQuery = supabase
          .from('surveys')
          .select('id, project_id')
          .in('project_id', digitalProjectIds.length > 0 ? digitalProjectIds : ['__none__'])
          .eq('testing_type', 'system');

        if (applyDateFilter) {
          surveysQuery = surveysQuery
            .gte('start_date', startDate)
            .lte('start_date', endDate);
        }

        const { data: surveys, error: surveyError } = await surveysQuery;
        if (surveyError) throw surveyError;

        let ndSurveysQuery = supabase
          .from('surveys')
          .select('id, project_id')
          .in('project_id', nonDigitalProjectIds.length > 0 ? nonDigitalProjectIds : ['__none__'])
          .eq('testing_type', 'non-digital');

        if (applyDateFilter) {
          ndSurveysQuery = ndSurveysQuery
            .gte('start_date', startDate)
            .lte('start_date', endDate);
        }

        const { data: ndSurveys, error: ndSurveyError } = await ndSurveysQuery;
        if (ndSurveyError) throw ndSurveyError;

        const systemSurveyIds = surveys?.map(s => s.id) || [];
        const ndSurveyIds = ndSurveys?.map(s => s.id) || [];

        if (systemSurveyIds.length === 0 && ndSurveyIds.length === 0) {
          setTotalTests(0);
          setTotalUsers(0);
          setAvgSUS(0);
          setAvgCSATScore(0);
          setIsLoading(false);
          return;
        }

        setTotalTests((surveys?.length || 0) + (ndSurveys?.length || 0));

        let filteredResponses: any[] = [];
        if (systemSurveyIds.length > 0) {
          const { data: responses, error: responsesError } = await supabase
            .from('survey_responses')
            .select('id, responses, survey_id')
            .in('survey_id', systemSurveyIds);
          if (responsesError) throw responsesError;
          filteredResponses = responses || [];
        }

        let ndResponses: any[] = [];
        if (ndSurveyIds.length > 0) {
          const { data: responses, error: responsesError } = await supabase
            .from('survey_responses')
            .select('id, responses, survey_id')
            .in('survey_id', ndSurveyIds);
          if (responsesError) throw responsesError;
          ndResponses = responses || [];
        }

        setTotalUsers(filteredResponses.length + ndResponses.length);

        if (filteredResponses.length === 0 && ndResponses.length === 0) {
          setAvgSUS(0);
          setAvgCSATScore(0);
          setIsLoading(false);
          return;
        }

        

        let totalSUS = 0;
        let validSUSCount = 0;

        filteredResponses.forEach(response => {
          const r = response.responses as Record<string, any>;
          if (r && typeof r === 'object' && r.q1 && r.q2 && r.q3 && r.q4 && r.q5 && 
              r.q6 && r.q7 && r.q8 && r.q9 && r.q10) {
            const oddSum = parseInt(r.q1) + parseInt(r.q3) + parseInt(r.q5) + 
              parseInt(r.q7) + parseInt(r.q9) - 5;
            const evenSum = 25 - (parseInt(r.q2) + parseInt(r.q4) + parseInt(r.q6) + 
              parseInt(r.q8) + parseInt(r.q10));
            const susScore = (oddSum + evenSum) * 2.5;
            totalSUS += susScore;
            validSUSCount++;
          }
        });

        const overallAvgSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;

        let csatHighCount = 0;
        let csatTotalCount = 0;
        
        filteredResponses.forEach(response => {
          const r = response.responses as Record<string, any>;
          if (r && r.csat) {
            const csatVal = parseFloat(r.csat);
            if (!isNaN(csatVal)) {
              csatTotalCount++;
              if (csatVal >= 5) csatHighCount++;
            }
          }
        });
        
        ndResponses.forEach(response => {
          const r = response.responses as Record<string, any>;
          if (r && r.csat) {
            const csatVal = parseFloat(r.csat);
            if (!isNaN(csatVal)) {
              csatTotalCount++;
              if (csatVal >= 5) csatHighCount++;
            }
          }
        });
        
        const overallCSATPercentage = csatTotalCount > 0 ? (csatHighCount / csatTotalCount) * 100 : 0;

        setAvgSUS(overallAvgSUS);
        setAvgCSATScore(overallCSATPercentage);

      } catch (error) {
        console.error("Error fetching overall stats:", error);
        setTotalProjects(0);
        setTotalTests(0);
        setTotalUsers(0);
        setAvgSUS(0);
        setAvgCSATScore(0);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOverallStats();
  }, [selectedYearId, selectedQuarterId, userProjectIds]);

  return {
    totalProjects,
    totalTests,
    totalUsers,
    avgSUS,
    avgCSATScore,
    isLoading
  };
};
