
// @ts-nocheck

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { calculatePrototypeProjectedSUS, calculatePrototypeCSATIndex } from '@/utils/calculations/prototypeCSAT';
import { calculateSystemCSATIndex } from '@/utils/calculations/systemCSAT';
import { format } from "date-fns";

interface TrendDataPoint {
  date: string;
  displayName: string;
  value: number;
  dataKey: string;
  testUsers?: number;
}

interface TrendData {
  sus: TrendDataPoint[];
  easeOfUse: TrendDataPoint[];
  lookAndFeel: TrendDataPoint[];
  userNeeds: TrendDataPoint[];
  csat: TrendDataPoint[];
  systemPerformance: TrendDataPoint[];
}

export const useTrendData = (
  projectId: string, 
  testingType: 'all' | 'prototype' | 'system',
  yearStartDate?: string,
  yearEndDate?: string
) => {
  const [trendData, setTrendData] = useState<TrendData>({
    sus: [],
    easeOfUse: [],
    lookAndFeel: [],
    userNeeds: [],
    csat: [],
    systemPerformance: []
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTrendData = async () => {
      if (!projectId) return;
      
      setIsLoading(true);
      
      try {
        console.log(`Fetching trend data for project ${projectId}, testing type: ${testingType}`);
        console.log(`Date range: ${yearStartDate} to ${yearEndDate}`);
        
        // Build base query
        let query = supabase
          .from('surveys')
          .select('*')
          .eq('project_id', projectId);
          
        // Apply testing type filter
        if (testingType !== 'all') {
          query = query.eq('testing_type', testingType);
        }
        
        // Apply date range filter
        if (yearStartDate && yearEndDate) {
          query = query
            .gte('start_date', yearStartDate)
            .lte('end_date', yearEndDate);
        }
        
        const { data: surveys, error: surveysError } = await query
          .order('start_date', { ascending: true });
          
        if (surveysError) throw surveysError;
        
        if (!surveys || surveys.length === 0) {
          console.log('No surveys found for the specified criteria');
          setTrendData({
            sus: [],
            easeOfUse: [],
            lookAndFeel: [],
            userNeeds: [],
            csat: [],
            systemPerformance: []
          });
          setIsLoading(false);
          return;
        }
        
        console.log(`Found ${surveys.length} surveys`);
        
        // Group surveys by date (start_date)
        const surveysByDate = surveys.reduce((acc, survey) => {
          const dateKey = format(new Date(survey.start_date), 'yyyy-MM-dd');
          if (!acc[dateKey]) {
            acc[dateKey] = [];
          }
          acc[dateKey].push(survey);
          return acc;
        }, {} as Record<string, typeof surveys>);
        
        console.log(`Grouped surveys into ${Object.keys(surveysByDate).length} unique dates`);
        
        // Process each date group
        const processedData: TrendData = {
          sus: [],
          easeOfUse: [],
          lookAndFeel: [],
          userNeeds: [],
          csat: [],
          systemPerformance: []
        };
        
        for (const [dateKey, dateSurveys] of Object.entries(surveysByDate)) {
          console.log(`Processing ${dateSurveys.length} surveys for date ${dateKey}`);
          
          // Collect ALL responses from ALL surveys for this date
          const allResponsesForDate: any[] = [];
          
          for (const survey of dateSurveys) {
            const { data: responses, error: responsesError } = await supabase
              .from('survey_responses')
              .select('*')
              .eq('survey_id', survey.id);
              
            if (responsesError) {
              console.error(`Error fetching responses for survey ${survey.id}:`, responsesError);
              continue;
            }
            
            if (responses && responses.length > 0) {
              allResponsesForDate.push(...responses);
            }
          }
          
          if (allResponsesForDate.length === 0) {
            console.log(`No responses found for date ${dateKey}`);
            continue;
          }
          
          console.log(`Found ${allResponsesForDate.length} total responses for date ${dateKey}`);
          
          const displayName = format(new Date(dateKey), 'dd MMM yyyy');
          
          // Separate responses by testing type
          const systemResponses = allResponsesForDate.filter(response => {
            const survey = dateSurveys.find(s => s.id === response.survey_id);
            return survey?.testing_type === 'system';
          });
          
          const prototypeResponses = allResponsesForDate.filter(response => {
            const survey = dateSurveys.find(s => s.id === response.survey_id);
            return survey?.testing_type === 'prototype';
          });
          
          // Process system testing data
          if (systemResponses.length > 0 && (testingType === 'system' || testingType === 'all')) {
            console.log(`Processing ${systemResponses.length} system responses for ${dateKey}`);
            
            // Calculate individual metric values for averaging
            const susScores: number[] = [];
            const lookAndFeelScores: number[] = [];
            const performanceScores: number[] = [];
            const userNeedsScores: number[] = [];
            
            systemResponses.forEach(response => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
                
              if (!resp) return;
              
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
                susScores.push(susScore);
              }
              
              // Look and Feel
              const lookAndFeelValue = parseInt(resp.lookAndFeel);
              if (!isNaN(lookAndFeelValue)) {
                lookAndFeelScores.push(lookAndFeelValue);
              }
              
              // Performance
              const performanceValue = parseInt(resp.performance);
              if (!isNaN(performanceValue)) {
                performanceScores.push(performanceValue);
              }
              
              // User Needs (for system testing)
              const userNeedsValue = parseInt(resp.needs);
              if (!isNaN(userNeedsValue)) {
                userNeedsScores.push(userNeedsValue);
              }
            });
            
            // Add averaged system metrics
            if (susScores.length > 0) {
              const avgSUS = susScores.reduce((sum, score) => sum + score, 0) / susScores.length;
              processedData.sus.push({
                date: dateKey,
                displayName,
                value: Number(avgSUS.toFixed(1)),
                dataKey: 'SUS',
                testUsers: systemResponses.length
              });
            }
            
            if (lookAndFeelScores.length > 0) {
              const avgLookAndFeel = lookAndFeelScores.reduce((sum, score) => sum + score, 0) / lookAndFeelScores.length;
              processedData.lookAndFeel.push({
                date: dateKey,
                displayName,
                value: Number(avgLookAndFeel.toFixed(1)),
                dataKey: 'Look and Feel',
                testUsers: systemResponses.length
              });
            }
            
            if (performanceScores.length > 0) {
              const avgPerformance = performanceScores.reduce((sum, score) => sum + score, 0) / performanceScores.length;
              processedData.systemPerformance.push({
                date: dateKey,
                displayName,
                value: Number(avgPerformance.toFixed(1)),
                dataKey: 'System Performance',
                testUsers: systemResponses.length
              });
            }
            
            if (userNeedsScores.length > 0) {
              const avgUserNeeds = userNeedsScores.reduce((sum, score) => sum + score, 0) / userNeedsScores.length;
              processedData.userNeeds.push({
                date: dateKey,
                displayName,
                value: Number(avgUserNeeds.toFixed(1)),
                dataKey: 'Meet User Needs',
                testUsers: systemResponses.length
              });
            }
            
            // Calculate CSAT (% of users scoring 5-6 on csat question) for system testing
            let validCsatCount = 0;
            let highCsatCount = 0;
            systemResponses.forEach(response => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
              if (resp && resp.csat !== undefined) {
                const csatVal = parseFloat(String(resp.csat));
                if (!isNaN(csatVal)) {
                  validCsatCount++;
                  if (csatVal >= 5) highCsatCount++;
                }
              }
            });
            if (validCsatCount > 0) {
              const csatPercent = +((highCsatCount / validCsatCount) * 100).toFixed(1);
              processedData.csat.push({
                date: dateKey,
                displayName,
                value: csatPercent,
                dataKey: 'CSAT',
                testUsers: systemResponses.length
              });
            }
          }
          
          // Process prototype testing data
          if (prototypeResponses.length > 0 && (testingType === 'prototype' || testingType === 'all')) {
            console.log(`Processing ${prototypeResponses.length} prototype responses for ${dateKey}`);
            
            // Calculate individual metric values for averaging
            const easeOfUseScores: number[] = [];
            const userNeedsScores: number[] = [];
            const lookAndFeelScores: number[] = [];
            
            prototypeResponses.forEach(response => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
                
              if (!resp) return;
              
              // Ease of Use
              const easeOfUseValue = parseInt(resp.easeOfUse);
              if (!isNaN(easeOfUseValue)) {
                easeOfUseScores.push(easeOfUseValue);
              }
              
              // User Needs
              const userNeedsValue = parseInt(resp.needs);
              if (!isNaN(userNeedsValue)) {
                userNeedsScores.push(userNeedsValue);
              }
              
              // Look and Feel
              const lookAndFeelValue = parseInt(resp.lookAndFeel);
              if (!isNaN(lookAndFeelValue)) {
                lookAndFeelScores.push(lookAndFeelValue);
              }
            });
            
            // Add averaged prototype metrics
            if (easeOfUseScores.length > 0) {
              const avgEaseOfUse = easeOfUseScores.reduce((sum, score) => sum + score, 0) / easeOfUseScores.length;
              processedData.easeOfUse.push({
                date: dateKey,
                displayName,
                value: Number(avgEaseOfUse.toFixed(1)),
                dataKey: 'Ease of Use',
                testUsers: prototypeResponses.length
              });
            }
            
            if (userNeedsScores.length > 0) {
              const avgUserNeeds = userNeedsScores.reduce((sum, score) => sum + score, 0) / userNeedsScores.length;
              processedData.userNeeds.push({
                date: dateKey,
                displayName,
                value: Number(avgUserNeeds.toFixed(1)),
                dataKey: 'Meet User Needs',
                testUsers: prototypeResponses.length
              });
            }
            
            if (lookAndFeelScores.length > 0) {
              const avgLookAndFeel = lookAndFeelScores.reduce((sum, score) => sum + score, 0) / lookAndFeelScores.length;
              processedData.lookAndFeel.push({
                date: dateKey,
                displayName,
                value: Number(avgLookAndFeel.toFixed(1)),
                dataKey: 'Look and Feel',
                testUsers: prototypeResponses.length
              });
            }
            
            // Calculate Projected SUS for prototype testing
            const projectedSUS = calculatePrototypeProjectedSUS(prototypeResponses);
            processedData.sus.push({
              date: dateKey,
              displayName,
              value: Number(projectedSUS.toFixed(1)),
              dataKey: 'Projected SUS',
              testUsers: prototypeResponses.length
            });
            
            // Calculate CSAT (% of users scoring 5-6 on csat question) for prototype testing
            let validCsatCount = 0;
            let highCsatCount = 0;
            prototypeResponses.forEach(response => {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
              if (resp && resp.csat !== undefined) {
                const csatVal = parseFloat(String(resp.csat));
                if (!isNaN(csatVal)) {
                  validCsatCount++;
                  if (csatVal >= 5) highCsatCount++;
                }
              }
            });
            if (validCsatCount > 0) {
              const csatPercent = +((highCsatCount / validCsatCount) * 100).toFixed(1);
              processedData.csat.push({
                date: dateKey,
                displayName,
                value: csatPercent,
                dataKey: 'CSAT',
                testUsers: prototypeResponses.length
              });
            }
          }
        }
        
        console.log('Final processed trend data:', processedData);
        setTrendData(processedData);
        
      } catch (error) {
        console.error('Error fetching trend data:', error);
        setTrendData({
          sus: [],
          easeOfUse: [],
          lookAndFeel: [],
          userNeeds: [],
          csat: [],
          systemPerformance: []
        });
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchTrendData();
  }, [projectId, testingType, yearStartDate, yearEndDate]);
  
  return { trendData, isLoading };
};
