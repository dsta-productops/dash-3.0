
// @ts-nocheck
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalYears } from "@/lib/data";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex } from "@/utils/calculations/prototypeCSAT";

export const usePortfoliosData = (selectedYearId?: string, selectedQuarterId?: string | null) => {
  const [portfoliosData, setPortfoliosData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchPortfoliosData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch portfolios with chapters
        const { data: portfolios, error: portfoliosError } = await supabase
          .from('portfolios')
          .select(`
            id,
            name,
            chapter_id,
            chapters!inner(name)
          `);

        if (portfoliosError) throw portfoliosError;

        if (!portfolios || portfolios.length === 0) {
          setPortfoliosData([]);
          return;
        }

        // For each portfolio, calculate metrics
        const portfoliosWithStats = await Promise.all(
          portfolios.map(async (portfolio) => {
            console.log(`Calculating stats for portfolio: ${portfolio.name}`);
            const stats = await calculatePortfolioStats(
              portfolio.id,
              selectedYearId,
              selectedQuarterId
            );

            // Get team members involved in projects within this portfolio
            const { data: portfolioTeamMembers } = await supabase
              .from('project_team_members')
              .select(`
                team_member_name,
                projects!inner(portfolio_id)
              `)
              .eq('projects.portfolio_id', portfolio.id);

            // Get unique team member names for this portfolio
            const uniqueTeamMembers = new Set();
            portfolioTeamMembers?.forEach(member => {
              if (member.team_member_name) {
                uniqueTeamMembers.add(member.team_member_name);
              }
            });
            const teamMembersList = Array.from(uniqueTeamMembers) as string[];

            return {
              id: portfolio.id,
              name: portfolio.name,
              chapterId: portfolio.chapter_id,
              chapterName: portfolio.chapters.name,
              teamMembersList,
              projects: stats.projects || [],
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
                systemCSATScore: stats.systemCSATScore
              },
              teamMembers: teamMembersList.length,
              daysSinceLastTest: stats.daysSinceLastTest
            };
          })
        );

        setPortfoliosData(portfoliosWithStats);

      } catch (err) {
        console.error('Error fetching portfolios data:', err);
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPortfoliosData();
  }, [selectedYearId, selectedQuarterId]);

  return { portfoliosData, isLoading, error };
};

const calculatePortfolioStats = async (
  portfolioId: string,
  selectedYearId?: string,
  selectedQuarterId?: string | null
) => {
  try {
    console.log(`Starting calculation for portfolio ID: ${portfolioId}`);
    
    // Find selected year and quarter dates for filtering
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

    console.log(`Date range: ${startDate} to ${endDate}`);

    // Get all projects under this portfolio
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('id, name, is_archived')
      .eq('portfolio_id', portfolioId);

    if (projectsError) throw projectsError;

    if (!projects || projects.length === 0) {
      console.log(`No projects found for portfolio ${portfolioId}`);
      return {
        totalProjects: 0,
        totalSessions: 0,
        totalUsers: 0,
        avgSUS: 0,
        prototypeSUS: 0,
        prototypeCSAT: 0,
        systemCSAT: 0,
        systemSUS: 0,
        prototypeCSATScore: 0,
        systemCSATScore: 0,
        projects: [],
        daysSinceLastTest: null
      };
    }

    console.log(`Found ${projects.length} projects in portfolio`);
    const projectIds = projects.map(p => p.id);

    // Build query for surveys with date filtering
    let systemSurveyQuery = supabase
      .from('surveys')
      .select('id, project_id, end_date')
      .in('project_id', projectIds)
      .eq('testing_type', 'system');

    let prototypeSurveyQuery = supabase
      .from('surveys')
      .select('id, project_id, end_date')
      .in('project_id', projectIds)
      .eq('testing_type', 'prototype');

    // Apply date filtering if provided
    if (startDate && endDate) {
      systemSurveyQuery = systemSurveyQuery
        .gte('start_date', startDate)
        .lte('start_date', endDate);
      
      prototypeSurveyQuery = prototypeSurveyQuery
        .gte('start_date', startDate)
        .lte('start_date', endDate);
    }

    const [
      { data: systemSurveys, error: systemSurveysError },
      { data: prototypeSurveys, error: prototypeSurveysError }
    ] = await Promise.all([
      systemSurveyQuery,
      prototypeSurveyQuery
    ]);

    if (systemSurveysError) throw systemSurveysError;
    if (prototypeSurveysError) throw prototypeSurveysError;

    console.log(`Found ${systemSurveys?.length || 0} system surveys and ${prototypeSurveys?.length || 0} prototype surveys`);

    // Calculate days since last test based on most recent survey
    // For platform-created surveys: use survey_responses.created_at
    // For manually uploaded surveys: use surveys.start_date
    let daysSinceLastTest: number | null = null;
    const allSurveys = [...(systemSurveys || []), ...(prototypeSurveys || [])];
    
    if (allSurveys.length > 0) {
      let mostRecentDate: string | null = null;
      
      for (const survey of allSurveys) {
        const { data: responses, error: responsesError } = await supabase
          .from('survey_responses')
          .select('created_at')
          .eq('survey_id', survey.id)
          .order('created_at', { ascending: false })
          .limit(1);
        
        let dateToUse: string | null = null;
        
        if (!responsesError && responses && responses.length > 0) {
          // Platform-created survey: use the latest response date
          dateToUse = responses[0].created_at;
        } else {
          // Manually uploaded survey (no responses): use start_date
          dateToUse = survey.start_date;
        }
        
        if (dateToUse && (!mostRecentDate || new Date(dateToUse) > new Date(mostRecentDate))) {
          mostRecentDate = dateToUse;
        }
      }
      
      if (mostRecentDate) {
        const daysDiff = Math.floor((Date.now() - new Date(mostRecentDate).getTime()) / (1000 * 60 * 60 * 24));
        daysSinceLastTest = daysDiff;
        console.log(`Most recent test date: ${mostRecentDate}, days ago: ${daysDiff}`);
      }
    }

    // Calculate system testing metrics using new CSAT methodology
    let systemCSAT = 0;
    let systemSUS = 0;
    let systemUsers = 0;
    let systemCSATScore = 0;

    if (systemSurveys && systemSurveys.length > 0) {
      const systemSurveyIds = systemSurveys.map(s => s.id);
      
      const { data: systemResponses, error: systemResponsesError } = await supabase
        .from('survey_responses')
        .select('id, responses, survey_id')
        .in('survey_id', systemSurveyIds);

      if (systemResponsesError) throw systemResponsesError;

      if (systemResponses && systemResponses.length > 0) {
        systemUsers = systemResponses.length;
        console.log(`Processing ${systemUsers} system test responses for CSAT calculation`);
        
        // Use new CSAT Index calculation methodology
        systemCSAT = calculateSystemCSATIndex(systemResponses);
        console.log(`System CSAT Index calculated: ${systemCSAT}%`);

        // Calculate system CSAT score (% of users scoring 5+ out of 6)
        let highCSATCount = 0;
        let validCSATCount = 0;
        systemResponses.forEach(response => {
          const r = typeof response.responses === 'string' 
            ? JSON.parse(response.responses) 
            : response.responses;
          if (r && r.csat) {
            const csatVal = parseFloat(String(r.csat));
            if (!isNaN(csatVal)) {
              validCSATCount++;
              if (csatVal >= 5) highCSATCount++;
            }
          }
        });
        systemCSATScore = validCSATCount > 0 ? (highCSATCount / validCSATCount) * 100 : 0;

        // Calculate system SUS with proper error handling
        let totalSUS = 0;
        let validSUSCount = 0;

        systemResponses.forEach(response => {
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

        systemSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;
        console.log(`System SUS calculated: ${systemSUS}`);
      }
    }

    // Calculate prototype testing metrics using per-survey CSAT methodology
    // "total csat index value across all prototype testing surveys / total number of prototype test surveys"
    let prototypeCSAT = 0;
    let prototypeSUS = 0;
    let prototypeUsers = 0;
    let prototypeCSATScore = 0;

    if (prototypeSurveys && prototypeSurveys.length > 0) {
      const prototypeSurveyIds = prototypeSurveys.map(s => s.id);
      
      const { data: prototypeResponses, error: prototypeResponsesError } = await supabase
        .from('survey_responses')
        .select('id, responses, survey_id')
        .in('survey_id', prototypeSurveyIds);

      if (prototypeResponsesError) throw prototypeResponsesError;

      if (prototypeResponses && prototypeResponses.length > 0) {
        prototypeUsers = prototypeResponses.length;
        console.log(`Processing ${prototypeUsers} prototype test responses for CSAT calculation`);
        
        // Calculate CSAT Index per survey, then average across surveys
        let totalCSATIndexAcrossSurveys = 0;
        let surveysWithCSATData = 0;
        
        prototypeSurveyIds.forEach(surveyId => {
          const surveyResponses = prototypeResponses.filter(r => r.survey_id === surveyId);
          if (surveyResponses.length > 0) {
            const surveyCSAT = calculatePrototypeCSATIndex(surveyResponses);
            totalCSATIndexAcrossSurveys += surveyCSAT;
            surveysWithCSATData++;
            console.log(`Prototype survey ${surveyId}: CSAT Index = ${surveyCSAT}% (${surveyResponses.length} responses)`);
          }
        });
        
        prototypeCSAT = surveysWithCSATData > 0 ? parseFloat((totalCSATIndexAcrossSurveys / surveysWithCSATData).toFixed(1)) : 0;
        console.log(`Prototype CSAT Index (avg across ${surveysWithCSATData} surveys): ${prototypeCSAT}%`);

        // Calculate prototype CSAT score (% of users scoring 5+ out of 6)
        let highProtoCSATCount = 0;
        let validProtoCSATCount = 0;
        prototypeResponses.forEach(response => {
          const r = typeof response.responses === 'string' 
            ? JSON.parse(response.responses) 
            : response.responses;
          if (r && r.csat) {
            const csatVal = parseFloat(String(r.csat));
            if (!isNaN(csatVal)) {
              validProtoCSATCount++;
              if (csatVal >= 5) highProtoCSATCount++;
            }
          }
        });
        prototypeCSATScore = validProtoCSATCount > 0 ? (highProtoCSATCount / validProtoCSATCount) * 100 : 0;

        // Calculate prototype projected SUS
        let totalProjectedSUS = 0;
        let validProjectedSUSCount = 0;

        prototypeResponses.forEach(response => {
          const r = typeof response.responses === 'string' 
            ? JSON.parse(response.responses) 
            : response.responses;
          
          if (r && typeof r === 'object' && r.easeOfUse !== undefined && r.needs !== undefined) {
            const easeOfUse = parseInt(String(r.easeOfUse));
            const needs = parseInt(String(r.needs));
            
            if (!isNaN(easeOfUse) && !isNaN(needs)) {
              const avgRating = (easeOfUse + needs) / 2;
              const projectedSUS = (avgRating - 1) * 20;
              totalProjectedSUS += projectedSUS;
              validProjectedSUSCount++;
            }
          }
        });

        prototypeSUS = validProjectedSUSCount > 0 ? totalProjectedSUS / validProjectedSUSCount : 0;
        console.log(`Prototype SUS calculated: ${prototypeSUS}`);
      }
    }

    const totalSessions = (systemSurveys?.length || 0) + (prototypeSurveys?.length || 0);
    const totalUsers = systemUsers + prototypeUsers;
    const avgSUS = totalUsers > 0 ? 
      ((systemSUS * systemUsers) + (prototypeSUS * prototypeUsers)) / totalUsers : 0;

    console.log(`Final portfolio stats:
      - Total Sessions: ${totalSessions}
      - Total Users: ${totalUsers}
      - System CSAT: ${systemCSAT}%
      - Prototype CSAT: ${prototypeCSAT}%
      - Average SUS: ${avgSUS}
      - Days since last test: ${daysSinceLastTest}
    `);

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
      daysSinceLastTest
    };

  } catch (error) {
    console.error("Error calculating portfolio stats:", error);
    return {
      totalProjects: 0,
      totalSessions: 0,
      totalUsers: 0,
      avgSUS: 0,
      prototypeSUS: 0,
      prototypeCSAT: 0,
      systemCSAT: 0,
      systemSUS: 0,
      prototypeCSATScore: 0,
      systemCSATScore: 0,
      projects: [],
      daysSinceLastTest: null
    };
  }
};
