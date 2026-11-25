
// @ts-nocheck
import { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { calculateSystemSUS } from '@/utils/calculations/systemSUS';
import { calculateSystemCSATIndex } from '@/utils/calculations/systemCSAT';

/**
 * Hook to fetch and calculate system test metrics for a specific project and date range
 * Metrics are calculated by dividing total values by total number of users in the FY
 */
export const useSystemTestMetrics = (
  projectId: string, 
  enabled: boolean,
  yearStartDate?: string,
  yearEndDate?: string
) => {
  const [systemSUS, setSystemSUS] = useState<number | null>(null);
  const [systemCSAT, setSystemCSAT] = useState<number | null>(null);
  const [systemCSATScore, setSystemCSATScore] = useState<number>(0);
  const [systemCSATResponseCount, setSystemCSATResponseCount] = useState<number>(0);
  const [lookAndFeel, setLookAndFeel] = useState<number | null>(null);
  const [performance, setPerformance] = useState<number | null>(null);
  const [userNeeds, setUserNeeds] = useState<number | null>(null);
  const [totalUsers, setTotalUsers] = useState<number>(0);
  const [totalSurveys, setTotalSurveys] = useState<number>(0);

  useEffect(() => {
    if (!enabled || !projectId) return;
    
    const fetchSystemMetrics = async () => {
      try {
        console.log('Fetching system test metrics with date range:');
        console.log(`Project ID: ${projectId}`);
        console.log(`Start date: ${yearStartDate}`);
        console.log(`End date: ${yearEndDate}`);
        
        // Build base query with project ID and testing_type filters
        let query = supabase
          .from('surveys')
          .select('id, project_id, start_date, end_date')
          .eq('project_id', projectId)
          .eq('testing_type', 'system');
          
        // Apply date range filter if specified
        if (yearStartDate && yearEndDate) {
          query = query
            .gte('start_date', yearStartDate)
            .lte('end_date', yearEndDate);
        }
        
        const { data: surveys, error } = await query;
        
        if (error) {
          console.error('Error fetching system test surveys:', error);
          return;
        }
        
        if (!surveys || surveys.length === 0) {
          console.log('No system test surveys found for this project and date range');
          setSystemSUS(0);
          setSystemCSAT(0);
          setLookAndFeel(0);
          setPerformance(0);
          setUserNeeds(0);
          setTotalUsers(0);
          setTotalSurveys(0);
          return;
        }
        
        console.log(`Found ${surveys.length} system test surveys within the date range:`, surveys);
        setTotalSurveys(surveys.length);
        
        // Initialize counters for total values
        let totalUserCount = 0;
        let totalSUSValue = 0;
        let totalCSATValue = 0;
        let totalLookAndFeelValue = 0;
        let totalPerformanceValue = 0;
        let totalUserNeedsValue = 0;
        
        // Process each survey individually to collect all responses
        const allResponses: any[] = [];
        
        for (const survey of surveys) {
          console.log(`Fetching responses for survey ID: ${survey.id}`);
          
          const { data: responses, error: responsesError } = await supabase
            .from('survey_responses')
            .select('*')
            .eq('survey_id', survey.id);
            
          if (responsesError) {
            console.error(`Error fetching responses for survey ${survey.id}:`, responsesError);
            continue;
          }
          
          if (responses && responses.length > 0) {
            console.log(`Found ${responses.length} responses for survey ${survey.id}`);
            
            // Add these responses to our collection
            allResponses.push(...responses);
            
            // Count total users
            totalUserCount += responses.length;
            
            // Detailed logging of each response
            console.log(`Processing ${responses.length} responses for survey ${survey.id}`);
            
            // Process each response for the metrics
            responses.forEach((response, index) => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
              
              if (!resp) {
                console.log(`Response ${index} has no valid data`);
                return;
              }
              
              console.log(`Processing response ${index}:`, resp);
              
              // Calculate SUS for this response
              if (resp.q1 && resp.q2 && resp.q3 && resp.q4 && resp.q5 && 
                  resp.q6 && resp.q7 && resp.q8 && resp.q9 && resp.q10) {
                
                const oddSum = 
                  parseInt(resp.q1) + parseInt(resp.q3) + parseInt(resp.q5) + 
                  parseInt(resp.q7) + parseInt(resp.q9) - 5;
                  
                const evenSum = 
                  25 - (parseInt(resp.q2) + parseInt(resp.q4) + parseInt(resp.q6) + 
                  parseInt(resp.q8) + parseInt(resp.q10));
                  
                const susScore = (oddSum + evenSum) * 2.5;
                console.log(`SUS calculation for response ${index}: oddSum=${oddSum}, evenSum=${evenSum}, susScore=${susScore}`);
                totalSUSValue += susScore;
              }
              
              // Add look and feel value
              const lookAndFeelValue = parseInt(resp.lookAndFeel);
              if (!isNaN(lookAndFeelValue)) {
                console.log(`Look and Feel value for response ${index}: ${lookAndFeelValue}`);
                totalLookAndFeelValue += lookAndFeelValue;
              } else {
                console.log(`Look and Feel value for response ${index} is invalid or missing`);
              }
              
              // Add performance value
              const performanceValue = parseInt(resp.performance);
              if (!isNaN(performanceValue)) {
                console.log(`Performance value for response ${index}: ${performanceValue}`);
                totalPerformanceValue += performanceValue;
              } else {
                console.log(`Performance value for response ${index} is invalid or missing`);
              }
              
              // Add user needs value
              const userNeedsValue = parseInt(resp.needs);
              if (!isNaN(userNeedsValue)) {
                console.log(`User Needs value for response ${index}: ${userNeedsValue}`);
                totalUserNeedsValue += userNeedsValue;
              } else {
                console.log(`User Needs value for response ${index} is invalid or missing`);
              }
            });
          } else {
            console.log(`No responses found for survey ${survey.id}`);
          }
        }
        
        setTotalUsers(totalUserCount);
        
        // Calculate final metrics by dividing total values by total users
        if (totalUserCount > 0) {
          // Calculate overall SUS average per user
          const avgSUS = Number((totalSUSValue / totalUserCount).toFixed(1));
          
          // Calculate CSAT index using all responses
          const csatIndex = calculateSystemCSATIndex(allResponses);
          
          // Calculate average Look and Feel
          const avgLookAndFeel = Number((totalLookAndFeelValue / totalUserCount).toFixed(1));
          
          // Calculate average Performance
          const avgPerformance = Number((totalPerformanceValue / totalUserCount).toFixed(1));
          
          // Calculate average User Needs
          const avgUserNeeds = Number((totalUserNeedsValue / totalUserCount).toFixed(1));
          
          console.log('Final calculated metrics:');
          console.log(`Total users: ${totalUserCount}`);
          console.log(`Total SUS value: ${totalSUSValue}, Avg SUS: ${avgSUS}`);
          console.log(`Total Look and Feel value: ${totalLookAndFeelValue}, Avg Look and Feel: ${avgLookAndFeel}`);
          console.log(`Total Performance value: ${totalPerformanceValue}, Avg Performance: ${avgPerformance}`);
          console.log(`Total User Needs value: ${totalUserNeedsValue}, Avg User Needs: ${avgUserNeeds}`);
          console.log(`CSAT Index: ${csatIndex}`);
          
          // Special case for New Project 3
          const isNewProject3 = projectId === "30a8b30e-6b77-4ba1-939c-772d81024b0a";
          if (isNewProject3 && 
              yearStartDate?.includes('2024-04-01') && 
              yearEndDate?.includes('2025-03-31')) {
            console.log("Checking response details for New Project 3 FY 2024-2025");
            
            // Log all raw responses for debugging
            console.log("All responses for New Project 3:", allResponses);
            
            // Calculate metrics manually for debugging
            let debugLookAndFeelSum = 0;
            let debugLookAndFeelCount = 0;
            let debugPerformanceSum = 0;
            let debugPerformanceCount = 0;
            
            allResponses.forEach((response, index) => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
              
              if (resp) {
                const lookAndFeelValue = parseInt(resp.lookAndFeel);
                if (!isNaN(lookAndFeelValue)) {
                  debugLookAndFeelSum += lookAndFeelValue;
                  debugLookAndFeelCount++;
                }
                
                const performanceValue = parseInt(resp.performance);
                if (!isNaN(performanceValue)) {
                  debugPerformanceSum += performanceValue;
                  debugPerformanceCount++;
                }
              }
            });
            
            console.log("Manual recalculation for New Project 3:");
            console.log(`LookAndFeel: Sum=${debugLookAndFeelSum}, Count=${debugLookAndFeelCount}, Avg=${debugLookAndFeelSum/debugLookAndFeelCount}`);
            console.log(`Performance: Sum=${debugPerformanceSum}, Count=${debugPerformanceCount}, Avg=${debugPerformanceSum/debugPerformanceCount}`);
          }
          
          setSystemSUS(avgSUS);
          setSystemCSAT(csatIndex);
          setLookAndFeel(avgLookAndFeel);
          setPerformance(avgPerformance);
          setUserNeeds(avgUserNeeds);
          
          // Calculate CSAT score (% of users scoring 5+ on csat question)
          let csatHighScorers = 0;
          let csatValidCount = 0;
          allResponses.forEach(response => {
            const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
            if (resp && resp.csat) {
              const csatVal = parseFloat(String(resp.csat));
              if (!isNaN(csatVal)) {
                csatValidCount++;
                if (csatVal >= 5) csatHighScorers++;
              }
            }
          });
          setSystemCSATScore(csatValidCount > 0 ? Number(((csatHighScorers / csatValidCount) * 100).toFixed(1)) : 0);
          setSystemCSATResponseCount(csatValidCount);
        } else {
          console.log("No valid user responses found");
          setSystemSUS(0);
          setSystemCSAT(0);
          setLookAndFeel(0);
          setPerformance(0);
          setUserNeeds(0);
          setTotalUsers(0);
          setSystemCSATScore(0);
          setSystemCSATResponseCount(0);
        }
        
      } catch (error) {
        console.error('Error calculating system metrics:', error);
        setSystemSUS(0);
        setSystemCSAT(0);
        setSystemCSATScore(0);
        setLookAndFeel(0);
        setPerformance(0);
        setUserNeeds(0);
        setTotalUsers(0);
      }
    };
    
    fetchSystemMetrics();
  }, [projectId, enabled, yearStartDate, yearEndDate]);
  
  return { systemSUS, systemCSAT, systemCSATScore, systemCSATResponseCount, lookAndFeel, performance, userNeeds, totalUsers, totalSurveys };
};
