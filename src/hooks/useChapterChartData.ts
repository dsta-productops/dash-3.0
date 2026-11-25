
// @ts-nocheck

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Chapter } from "@/lib/types";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex, calculatePrototypeProjectedSUS } from "@/utils/calculations/prototypeCSAT";

interface ChartDataPoint {
  date: string;
  displayName: string;
  sus: number;
  csatIndex: number;
  testUsers?: number;
  testingType?: string;
}

interface ProjectChartData {
  projectId: string;
  projectName: string;
  lastTested: string | null;
  data: ChartDataPoint[];
}

export const useChapterChartData = (chapter: Chapter) => {
  const [projectsChartData, setProjectsChartData] = useState<ProjectChartData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchChartData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Get only active digital projects
        const activeDigitalProjects = chapter.projects.filter(p => 
          !p.isArchived && p.project_type !== 'non-digital'
        );

        if (activeDigitalProjects.length === 0) {
          setProjectsChartData([]);
          return;
        }

        const chartDataPromises = activeDigitalProjects.map(async (project) => {
          // Get surveys for this project - both system and prototype
          const { data: surveys, error: surveysError } = await supabase
            .from('surveys')
            .select('*')
            .eq('project_id', project.id)
            .in('testing_type', ['system', 'prototype'])
            .order('start_date', { ascending: true });

          if (surveysError || !surveys || surveys.length === 0) {
            return {
              projectId: project.id,
              projectName: project.name,
              lastTested: null,
              data: []
            };
          }

          // Build chart data points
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
            let sus = 0;
            let csatIndex = 0;
            
            if (testingType === 'system') {
              // Calculate system SUS
              let susSum = 0;
              let susCount = 0;
              
              for (const responseData of responsesData) {
                const r = responseData.responses as Record<string, any>;
                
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
              }
              
              sus = susCount > 0 ? Math.round((susSum / susCount) * 10) / 10 : 0;
              csatIndex = calculateSystemCSATIndex(responsesData);
              
            } else if (testingType === 'prototype') {
              sus = calculatePrototypeProjectedSUS(responsesData);
              csatIndex = calculatePrototypeCSATIndex(responsesData);
            }
            
            // Use start_date and format it properly
            const surveyDate = new Date(survey.start_date);
            const formattedDisplayName = surveyDate.toLocaleDateString("en-US", {
              day: "numeric",
              month: "short", 
              year: "numeric"
            });
            
            return {
              date: survey.start_date, // Keep the original date string for sorting
              displayName: formattedDisplayName,
              sus: sus,
              csatIndex: csatIndex,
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
            lastTested: surveys[surveys.length - 1]?.start_date || null,
            data: chartData
          };
        });

        const results = await Promise.all(chartDataPromises);
        setProjectsChartData(results);

      } catch (err) {
        console.error('Error fetching chapter chart data:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setIsLoading(false);
      }
    };

    if (chapter && chapter.projects) {
      fetchChartData();
    }
  }, [chapter]);

  return { projectsChartData, isLoading, error };
};
