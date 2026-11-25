
// @ts-nocheck

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Project } from "@/lib/types";
import { fiscalYears } from "@/lib/data/fiscalYears";

interface PortfolioChartData {
  projectId: string;
  projectName: string;
  lastTested: string | null;
  isDigital: boolean;
  metrics: {
    sus: number;
    csatIndex: number;
    lookAndFeel: number;
    performance: number;
  };
  data: Array<{
    date: string;
    displayName: string;
    sus: number;
    csatIndex: number;
    testUsers?: number;
    testingType?: string;
  }>;
}

export const usePortfolioChartData = (portfolioId: string, selectedYearId?: string, selectedQuarterId?: string | null) => {
  const [projectsChartData, setProjectsChartData] = useState<PortfolioChartData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchChartData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch projects for this portfolio
        const { data: projects, error: projectsError } = await supabase
          .from('projects')
          .select('*')
          .eq('portfolio_id', portfolioId)
          .eq('is_archived', false)
          .eq('project_status', 'active');

        if (projectsError) {
          throw projectsError;
        }

        if (!projects || projects.length === 0) {
          setProjectsChartData([]);
          return;
        }

        const chartDataPromises = projects.map(async (project) => {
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

          // Get surveys for this project with date filtering - both system and prototype
          let surveyQuery = supabase
            .from('surveys')
            .select('*')
            .eq('project_id', project.id)
            .in('testing_type', ['system', 'prototype'])
            .order('start_date', { ascending: true });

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
              lastTested: null,
              isDigital: project.project_type !== 'non-digital',
              metrics: { sus: 0, csatIndex: 0, lookAndFeel: 0, performance: 0 },
              data: []
            };
          }

          // Find the most recent survey with actual survey responses
          let mostRecentTestDate: string | null = null;
          for (const survey of surveys) {
            const { data: responses } = await supabase
              .from('survey_responses')
              .select('created_at')
              .eq('survey_id', survey.id)
              .order('created_at', { ascending: false })
              .limit(1);
            
            if (responses && responses.length > 0) {
              const responseDate = responses[0].created_at;
              if (!mostRecentTestDate || new Date(responseDate) > new Date(mostRecentTestDate)) {
                mostRecentTestDate = responseDate;
              }
            }
          }

          // Build chart data points for both prototype and system testing
          const chartDataPromises = surveys.map(async (survey) => {
            // Fetch responses for this survey
            const { data: responsesData, error: responsesError } = await supabase
              .from('survey_responses')
              .select('*')
              .eq('survey_id', survey.id);

            if (responsesError || !responsesData || responsesData.length === 0) {
              return null;
            }

            const testingType = survey.testing_type.toLowerCase();
            
            // Initialize metrics counters
            let susSum = 0;
            let susCount = 0;
            let csatSum = 0;
            let csatCount = 0;
            
            for (const responseData of responsesData) {
              const r = responseData.responses as Record<string, any>;
              
              if (testingType === 'system') {
                // Calculate SUS for system testing
                if (r.q1 !== undefined && r.q2 !== undefined && r.q3 !== undefined && 
                    r.q4 !== undefined && r.q5 !== undefined && r.q6 !== undefined && 
                    r.q7 !== undefined && r.q8 !== undefined && r.q9 !== undefined && 
                    r.q10 !== undefined) {
                  
                  const oddSum = 
                    parseInt(r.q1) + parseInt(r.q3) + parseInt(r.q5) + 
                    parseInt(r.q7) + parseInt(r.q9) - 5;
                    
                  const evenSum = 
                    25 - (parseInt(r.q2) + parseInt(r.q4) + parseInt(r.q6) + 
                    parseInt(r.q8) + parseInt(r.q10));
                    
                  const susScore = (oddSum + evenSum) * 2.5;
                  
                  susSum += susScore;
                  susCount++;
                }
              } else if (testingType === 'prototype') {
                // Calculate projected SUS for prototype testing
                if (r.easeOfUse && r.needs) {
                  const easeOfUse = parseInt(r.easeOfUse);
                  const needs = parseInt(r.needs);
                  
                  if (!isNaN(easeOfUse) && !isNaN(needs)) {
                    const avgRating = (easeOfUse + needs) / 2;
                    const susScore = (avgRating - 1) * 20;
                    
                    susSum += susScore;
                    susCount++;
                  }
                }
              }
              
              // Calculate CSAT Index from high ratings (5-6 on a 6-point scale)
              if (testingType === 'prototype') {
                if (r.easeOfUse) {
                  const easeOfUseValue = parseInt(r.easeOfUse);
                  if (!isNaN(easeOfUseValue)) {
                    csatCount++;
                    if (easeOfUseValue >= 5) csatSum++;
                  }
                }
                
                if (r.needs) {
                  const needsValue = parseInt(r.needs);
                  if (!isNaN(needsValue)) {
                    csatCount++;
                    if (needsValue >= 5) csatSum++;
                  }
                }
              }
              
              // Look and Feel metrics - for both testing types
              if (r.lookAndFeel) {
                const lookAndFeelValue = parseInt(r.lookAndFeel);
                if (!isNaN(lookAndFeelValue)) {
                  csatCount++;
                  if (lookAndFeelValue >= 5) csatSum++;
                }
              }
              
              // Performance metrics for system testing
              if (testingType === 'system' && r.performance) {
                const performanceValue = parseInt(r.performance);
                if (!isNaN(performanceValue)) {
                  csatCount++;
                  if (performanceValue >= 5) csatSum++;
                }
              }
              
              // For system testing, also consider SUS converted to 6-point scale
              if (testingType === 'system' && r.q1 && r.q2 && r.q3 && r.q4 && r.q5 && 
                  r.q6 && r.q7 && r.q8 && r.q9 && r.q10) {
                
                const oddSum = parseInt(r.q1) + parseInt(r.q3) + parseInt(r.q5) + 
                  parseInt(r.q7) + parseInt(r.q9) - 5;
                  
                const evenSum = 25 - (parseInt(r.q2) + parseInt(r.q4) + parseInt(r.q6) + 
                  parseInt(r.q8) + parseInt(r.q10));
                  
                const susScore = (oddSum + evenSum) * 2.5;
                const susOn6Point = 1 + (susScore * 5 / 100);
                
                csatCount++;
                if (susOn6Point >= 5) csatSum++;
              }
            }
            
            // Calculate averages
            const avgSus = susCount > 0 ? Math.round((susSum / susCount) * 10) / 10 : 0;
            const csatIndex = csatCount > 0 ? Math.round((csatSum / csatCount) * 100 * 10) / 10 : 0;
            
            // Use the earliest response creation date as the survey date for charting
            const surveyResponseDate = responsesData.reduce((earliest, response) => {
              return new Date(response.created_at) < new Date(earliest) ? response.created_at : earliest;
            }, responsesData[0].created_at);
            
            return {
              date: surveyResponseDate,
              displayName: new Date(surveyResponseDate).toLocaleDateString("en-US", {
                day: "numeric",
                month: "short",
                year: "numeric"
              }),
              sus: avgSus,
              csatIndex,
              testUsers: responsesData.length,
              testingType: testingType
            };
          });

          const chartPoints = await Promise.all(chartDataPromises);
          const chartData = chartPoints
            .filter(item => item !== null && (item.sus > 0 || item.csatIndex > 0))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

          return {
            projectId: project.id,
            projectName: project.name,
            lastTested: mostRecentTestDate,
            isDigital: project.project_type !== 'non-digital',
            metrics: {
              sus: chartData.length > 0 ? chartData[chartData.length - 1].sus : 0,
              csatIndex: chartData.length > 0 ? chartData[chartData.length - 1].csatIndex : 0,
              lookAndFeel: 0,
              performance: 0
            },
            data: chartData
          };
        });

        const results = await Promise.all(chartDataPromises);
        setProjectsChartData(results);

      } catch (err) {
        console.error('Error fetching portfolio chart data:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setIsLoading(false);
      }
    };

    if (portfolioId) {
      fetchChartData();
    }
  }, [portfolioId, selectedYearId, selectedQuarterId]);

  return { projectsChartData, isLoading, error };
};
