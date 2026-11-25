
// @ts-nocheck

import { useState, useEffect, useCallback } from "react";
import { Project, CustomMetric } from "@/lib/types";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { 
  addCustomMetric as addMetric, 
  updateCustomMetric as updateMetric, 
  deleteCustomMetric as deleteMetric,
  fetchCustomMetrics as fetchMetrics 
} from "@/services/customMetricService";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
import { calculatePrototypeCSATIndex, calculatePrototypeProjectedSUS } from "@/utils/calculations/prototypeCSAT";
import { convertSUSTo6PointScale } from "@/utils/calculations/helpers";
import { calculateNPS } from "@/components/Survey/utils/metricCalculations";

// Helper to safely get a number from JSON object
const getResponseValue = (responses: any, key: string): number | null => {
  if (!responses) return null;
  
  // Handle if responses is a string (JSON string)
  let responseObj = responses;
  if (typeof responses === 'string') {
    try {
      responseObj = JSON.parse(responses);
    } catch (e) {
      console.error("Failed to parse response JSON:", e);
      return null;
    }
  }
  
  const value = responseObj[key];
  if (value !== undefined && !isNaN(parseInt(value))) {
    return parseInt(value);
  }
  return null;
};

export const useProjectMetrics = (
  project: Project, 
  testingType: 'all' | 'prototype' | 'system',
  yearStartDate?: string,
  yearEndDate?: string,
  systemSUS?: number | null,
  systemCSAT?: number | null,
  systemCSATScore?: number,
  systemCSATResponseCount?: number,
  systemLookAndFeel?: number | null,
  systemPerformance?: number | null,
  systemUserNeeds?: number | null,
  systemTotalUsers?: number,
  systemTotalSurveys?: number
) => {
  const [customMetricsUsability, setCustomMetricsUsability] = useState<CustomMetric[]>([]);
  const [customMetricsDesirability, setCustomMetricsDesirability] = useState<CustomMetric[]>([]);
  const [customMetricsOpsImpact, setCustomMetricsOpsImpact] = useState<CustomMetric[]>([]);
  const [customMetricsOthers, setCustomMetricsOthers] = useState<CustomMetric[]>([]);
  const [projectMetrics, setProjectMetrics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      await Promise.all([
        fetchCustomMetricsAll(),
        fetchProjectMetrics()
      ]);
    } catch (error) {
      console.error("Error fetching project metrics data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [
    project.id, 
    testingType, 
    yearStartDate, 
    yearEndDate, 
    systemSUS, 
    systemCSAT, 
    systemCSATScore,
    systemCSATResponseCount,
    systemLookAndFeel,
    systemPerformance,
    systemTotalUsers,
    systemTotalSurveys
  ]);
  
  useEffect(() => {
    fetchData();
  }, [fetchData]);
  
  const fetchAdditionalQuestionsMetrics = async () => {
    try {
      // Build query to fetch surveys with additional questions
      let query = supabase
        .from('surveys')
        .select('id, additional_questions, testing_type')
        .eq('project_id', project.id)
        .not('additional_questions', 'is', null)
        .neq('testing_type', 'baseline');
        
      // Apply testing type filter if specified  
      if (testingType !== 'all') {
        // For non-digital projects, map common testing types to 'non-digital'
        if (project.project_type === 'non-digital' && (testingType === 'prototype' || testingType === 'system')) {
          query = query.eq('testing_type', 'non-digital');
        } else {
          query = query.eq('testing_type', testingType);
        }
      } else if (project.project_type === 'non-digital') {
        // For non-digital projects, when testingType is 'all', only fetch non-digital surveys
        query = query.eq('testing_type', 'non-digital');
      }
      
      // Apply date range filter if specified
      if (yearStartDate && yearEndDate) {
        query = query
          .gte('start_date', yearStartDate)
          .lte('end_date', yearEndDate);
      }
      
      const { data: surveys, error } = await query;
      
      if (error) {
        console.error("Error fetching surveys with additional questions:", error);
        return;
      }
      
      if (!surveys || surveys.length === 0) {
        console.log("No surveys with additional questions found");
        return;
      }
      
      // Process additional questions and extract usability/desirability/others metrics
      const additionalUsabilityMetrics: CustomMetric[] = [];
      const additionalDesirabilityMetrics: CustomMetric[] = [];
      const additionalOpsImpactMetrics: CustomMetric[] = [];
      const additionalOthersMetrics: CustomMetric[] = [];
      
      // Track metrics by category to aggregate multiple instances with same name across all surveys
      const metricAggregator: {
        [key: string]: {
          total: number;
          count: number;
          scale: number;
          metricType: string;
          testing_type: string;
          questionText: string;
          metrics: string; // Store the metrics name
        }
      } = {};
      
      // Collect all question IDs that are missing metricType so we can look them up
      const missingMetricTypeIds: string[] = [];
      for (const survey of surveys) {
        for (const question of (survey.additional_questions || [])) {
          if (!question.metricType && question.id) {
            missingMetricTypeIds.push(question.id);
          }
        }
      }
      
      // Lookup metric_type from custom_question_templates for questions missing metricType
      const metricTypeLookup: Record<string, string> = {};
      if (missingMetricTypeIds.length > 0) {
        const uniqueIds = [...new Set(missingMetricTypeIds)];
        const { data: templateData } = await supabase
          .from('custom_question_templates')
          .select('id, metric_type')
          .in('id', uniqueIds);
        if (templateData) {
          templateData.forEach(t => { metricTypeLookup[t.id] = t.metric_type; });
        }
      }
      
      for (const survey of surveys) {
        
        // Get responses for this survey
        const { data: responses, error: responseError } = await supabase
          .from('survey_responses')
          .select('responses')
          .eq('survey_id', survey.id);
          
        console.log("Survey responses:", responses);
        
        if (responseError || !responses || responses.length === 0) {
          console.log("No responses for survey", survey.id);
          continue;
        }
        
        // Process each question
        for (const question of survey.additional_questions) {
          console.log("Processing question:", question);
          
          // Resolve metricType: use stored value, or fall back to lookup from templates
          const resolvedMetricType = question.metricType || metricTypeLookup[question.id] || null;
          
          if (!resolvedMetricType || !question.metrics) {
            console.log("Question missing metricType or metrics");
            continue;
          }
          
          // Attach resolved metricType for downstream use
          question.metricType = resolvedMetricType;
          
          // Create a unique key for aggregation based on metrics name and testing type
          const aggregationKey = `${question.metrics}_${survey.testing_type}`;
          
          // Initialize aggregator for this metric if not exists
          if (!metricAggregator[aggregationKey]) {
            metricAggregator[aggregationKey] = {
              total: 0,
              count: 0,
              scale: question.scale || 6,
              metricType: question.metricType,
              testing_type: survey.testing_type,
              questionText: question.text,
              metrics: question.metrics
            };
          }
          
          // Process all responses for this question in this survey
          for (const response of responses) {
            const responseData = typeof response.responses === 'string' 
              ? JSON.parse(response.responses) 
              : response.responses;
              
            // Try to find the response value using multiple key formats
            let value = null;
            
            // First try with question text (most common format)
            if (responseData && question.text && responseData[question.text] !== undefined) {
              value = parseFloat(responseData[question.text]);
            }
            // Then try with question ID as fallback
            else if (responseData && responseData[question.id] !== undefined) {
              value = parseFloat(responseData[question.id]);
            }
            // Try with metrics name as key
            else if (responseData && question.metrics && responseData[question.metrics] !== undefined) {
              value = parseFloat(responseData[question.metrics]);
            }
            
            if (!isNaN(value) && value !== null) {
              metricAggregator[aggregationKey].total += value;
              metricAggregator[aggregationKey].count++;
            }
          }
          
          console.log(`Question ${question.id} aggregated - Key: ${aggregationKey}, Total: ${metricAggregator[aggregationKey].total}, Count: ${metricAggregator[aggregationKey].count}`);
        }
      }
      
      // Convert aggregated data to custom metrics
      Object.keys(metricAggregator).forEach(key => {
        const aggregatedData = metricAggregator[key];
        
        if (aggregatedData.count > 0) {
          const average = aggregatedData.total / aggregatedData.count;
          
          const customMetric = {
            id: `aggregated_${key}`,
            category: aggregatedData.metrics,
            value: average.toFixed(1),
            testing_type: aggregatedData.testing_type,
            project_id: project.id,
            created_at: new Date().toISOString(),
            questionText: aggregatedData.questionText,
            userCount: aggregatedData.count
          };
          
          console.log(`Creating aggregated metric for ${aggregatedData.metricType}:`, customMetric);
          
          if (aggregatedData.metricType === 'usability') {
            additionalUsabilityMetrics.push(customMetric);
          } else if (aggregatedData.metricType === 'desirability') {
            additionalDesirabilityMetrics.push(customMetric);
          } else if (aggregatedData.metricType === 'ops_impact') {
            additionalOpsImpactMetrics.push(customMetric);
          } else if (aggregatedData.metricType === 'others') {
            additionalOthersMetrics.push(customMetric);
          }
        }
      });
      
      console.log("=== FINAL METRICS SUMMARY ===");
      console.log("Usability metrics:", additionalUsabilityMetrics);
      console.log("Desirability metrics:", additionalDesirabilityMetrics);
      console.log("Ops Impact metrics:", additionalOpsImpactMetrics);
      
      // Get regular custom metrics
      const regularUsabilityMetrics = await fetchMetrics(project.id, 'usability');
      const regularDesirabilityMetrics = await fetchMetrics(project.id, 'desirability');
      const opsImpactMetrics = await fetchMetrics(project.id, 'ops_impact');
      const regularOthersMetrics = await fetchMetrics(project.id, 'others');
      
      // Combine regular metrics with survey-extracted metrics
      const finalUsabilityMetrics = [...regularUsabilityMetrics, ...additionalUsabilityMetrics];
      const finalDesirabilityMetrics = [...regularDesirabilityMetrics, ...additionalDesirabilityMetrics];
      const finalOpsImpactMetrics = [...opsImpactMetrics, ...additionalOpsImpactMetrics];
      const finalOthersMetrics = [...regularOthersMetrics, ...additionalOthersMetrics];
      
      console.log("Setting final metrics:", {
        usability: finalUsabilityMetrics,
        desirability: finalDesirabilityMetrics,
        utility: finalOpsImpactMetrics,
        others: finalOthersMetrics
      });
      
      // Update the state with the final metrics
      setCustomMetricsUsability(finalUsabilityMetrics);
      setCustomMetricsDesirability(finalDesirabilityMetrics);
      setCustomMetricsOpsImpact(finalOpsImpactMetrics);
      setCustomMetricsOthers(finalOthersMetrics);
      
    } catch (error) {
      console.error("Error in fetchAdditionalQuestionsMetrics:", error);
    }
  };

  const fetchCustomMetricsAll = async () => {
    try {
      // Get regular custom metrics first
      const regularUsabilityMetrics = await fetchMetrics(project.id, 'usability');
      const regularDesirabilityMetrics = await fetchMetrics(project.id, 'desirability');
      const regularOpsImpactMetrics = await fetchMetrics(project.id, 'ops_impact');
      const regularOthersMetrics = await fetchMetrics(project.id, 'others');
      
      console.log("Regular custom metrics fetched:", {
        usability: regularUsabilityMetrics,
        desirability: regularDesirabilityMetrics,
        utility: regularOpsImpactMetrics,
        others: regularOthersMetrics
      });
      
      // Set the regular metrics first
      setCustomMetricsUsability(regularUsabilityMetrics);
      setCustomMetricsDesirability(regularDesirabilityMetrics);
      setCustomMetricsOpsImpact(regularOpsImpactMetrics);
      setCustomMetricsOthers(regularOthersMetrics);
      
      // Then get additional questions metrics which will merge with regular metrics
      await fetchAdditionalQuestionsMetrics();
    } catch (error) {
      console.error("Error fetching custom metrics:", error);
      toast.error("Failed to load custom metrics");
    }
  };
  
  const handleAddCustomMetric = async (
    category: string, 
    value: string, 
    metricTestingType: 'prototype' | 'system' | 'all',
    metricType: 'usability' | 'desirability' | 'ops_impact' | 'others',
    validated?: boolean,
    lastValidatedDate?: Date
  ) => {
    if (category && value) {
      const newMetric = await addMetric(project.id, category, value, metricTestingType, metricType, validated, lastValidatedDate);
      if (newMetric) {
        toast.success(`${metricType} metric added successfully`);
        await fetchCustomMetricsAll();
      }
    }
  };

  const handleUpdateCustomMetric = async (
    id: string, 
    category: string, 
    value: string, 
    metricTestingType: 'prototype' | 'system' | 'all',
    metricType: 'usability' | 'desirability' | 'ops_impact' | 'others',
    validated?: boolean,
    lastValidatedDate?: Date
  ) => {
    const success = await updateMetric(id, category, value, metricTestingType, metricType, validated, lastValidatedDate);
    if (success) {
      toast.success(`${metricType} metric updated successfully`);
      await fetchCustomMetricsAll();
    }
  };

  const handleDeleteCustomMetric = async (
    id: string,
    metricType: 'usability' | 'desirability' | 'ops_impact' | 'others'
  ) => {
    const success = await deleteMetric(id, metricType);
    if (success) {
      toast.success(`${metricType} metric deleted successfully`);
      await fetchCustomMetricsAll();
    }
  };
  
  const fetchProjectMetrics = async () => {
    try {
      console.log(`Fetching project metrics for ${project.id}, testing type: ${testingType}`);
      console.log(`Date range: ${yearStartDate} to ${yearEndDate}`);
      
      // For system testing, if we have externally calculated metrics, use those directly
      if (testingType === 'system' && 
          systemSUS !== undefined && 
          systemCSAT !== undefined && 
          systemTotalUsers !== undefined &&
          systemTotalSurveys !== undefined) {
        
        console.log('Using externally calculated system metrics:');
        console.log(`SUS: ${systemSUS}, CSAT: ${systemCSAT}`);
        console.log(`Look and Feel: ${systemLookAndFeel}, Performance: ${systemPerformance}`);
        console.log(`Total Users: ${systemTotalUsers}, Total Surveys: ${systemTotalSurveys}`);
        
        setProjectMetrics({
          totalTests: systemTotalSurveys,
          totalUsers: systemTotalUsers,
          latestSUS: systemSUS || 0,
          latestCSAT: systemCSAT || 0,
          latestCSATScore: systemCSATScore || 0,
          csatResponseCount: systemCSATResponseCount || 0,
          latestLookAndFeel: systemLookAndFeel || 0,
          latestPerformance: systemPerformance || 0,
          latestEaseOfUse: 0,
          latestUserNeeds: systemUserNeeds || 0,
          latestNavigation: 0,
          latestNPS: undefined
        });
        
        return;
      }
      
      // Otherwise, fetch from database
      // Build base query with project ID filter
      let query = supabase
        .from('surveys')
        .select('*')
        .eq('project_id', project.id)
        .neq('testing_type', 'baseline');
        
      // Apply testing type filter if specified  
      if (testingType !== 'all') {
        // For non-digital projects, map common testing types to 'non-digital'
        if (project.project_type === 'non-digital' && (testingType === 'prototype' || testingType === 'system')) {
          query = query.eq('testing_type', 'non-digital');
        } else {
          query = query.eq('testing_type', testingType);
        }
      } else if (project.project_type === 'non-digital') {
        // For non-digital projects, when testingType is 'all', only fetch non-digital surveys
        query = query.eq('testing_type', 'non-digital');
      }
      
      // Apply date range filter if specified
      if (yearStartDate && yearEndDate) {
        query = query
          .gte('start_date', yearStartDate)
          .lte('end_date', yearEndDate);
      }
      
      const { data: surveys, error: surveyError } = await query
        .order('end_date', { ascending: false });
        
      if (surveyError) throw surveyError;
      
      console.log(`Fetched ${surveys?.length || 0} surveys for date range: ${yearStartDate} to ${yearEndDate}`);
      
      if (!surveys || surveys.length === 0) {
        // Default metrics when no survey data exists
        const metricsData = { 
          totalTests: 0, 
          totalUsers: 0,
          latestSUS: 0,
          latestCSAT: 0,
          latestCSATScore: 0,
          csatResponseCount: 0,
          latestEaseOfUse: 0,
          latestUserNeeds: 0,
          latestLookAndFeel: 0,
          latestPerformance: 0,
          latestNavigation: 0,
          latestNPS: undefined
        };
        
        // Use provided system metrics if available
        if (testingType === 'system' && 
            systemSUS !== undefined && 
            systemCSAT !== undefined) {
          metricsData.latestSUS = systemSUS ?? 0;
          metricsData.latestCSAT = systemCSAT ?? 0;
          metricsData.latestLookAndFeel = systemLookAndFeel ?? 0;
          metricsData.latestPerformance = systemPerformance ?? 0;
          metricsData.totalUsers = systemTotalUsers ?? 0;
          metricsData.totalTests = systemTotalSurveys ?? 0;
        }
        
        setProjectMetrics(metricsData);
        return;
      }
      
      // Initialize metrics data object
      const metricsData = {
        totalTests: surveys.length,
        totalUsers: 0,
        latestSUS: 0,
        latestCSAT: 0,
        latestCSATScore: 0,
        csatResponseCount: 0,
        latestEaseOfUse: 0,
        latestUserNeeds: 0,
        latestLookAndFeel: 0,
        latestPerformance: 0,
        latestNavigation: 0,
        latestNPS: undefined
      };

      // Filter surveys by testing type
      const systemSurveys = surveys.filter(survey => survey.testing_type === 'system');
      const prototypeSurveys = surveys.filter(survey => survey.testing_type === 'prototype');
      const nonDigitalSurveys = surveys.filter(survey => survey.testing_type === 'non-digital');
      
      console.log(`Found ${systemSurveys.length} system surveys, ${prototypeSurveys.length} prototype surveys, and ${nonDigitalSurveys.length} non-digital surveys`);

      // Process non-digital testing metrics
      if (project.project_type === 'non-digital' && nonDigitalSurveys.length > 0) {
        let nonDigitalTotalUsers = 0;
        let csatHighScorers = 0;
        let csatTotal = 0;
        
        // Collect all responses for non-digital surveys
        for (const survey of nonDigitalSurveys) {
          const { data: responses, error: responseError } = await supabase
            .from('survey_responses')
            .select('*')
            .eq('survey_id', survey.id);
            
          if (responseError) {
            console.error(`Error fetching responses for survey ${survey.id}:`, responseError);
            continue;
          }
          
          if (responses && responses.length > 0) {
            nonDigitalTotalUsers += responses.length;
            
            // Calculate CSAT: percentage of users who scored 5 or above out of 6
            for (const response of responses) {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
              
              if (resp && resp.csat !== undefined && resp.csat !== null) {
                csatTotal++;
                if (Number(resp.csat) >= 5) csatHighScorers++;
              }
            }
          }
        }
        
        // Calculate CSAT percentage
        const csatScore = csatTotal > 0 ? (csatHighScorers / csatTotal) * 100 : 0;
        
        // Set metrics for non-digital projects - use correct survey count
        metricsData.totalTests = nonDigitalSurveys.length;
        metricsData.totalUsers = nonDigitalTotalUsers;
        metricsData.latestCSATScore = csatScore;
        metricsData.csatResponseCount = csatTotal;
        console.log(`Non-digital metrics - Total Users: ${nonDigitalTotalUsers}, Total Surveys: ${nonDigitalSurveys.length}, CSAT: ${csatScore.toFixed(1)}%`);
        
        setProjectMetrics(metricsData);
        return;
      }

      // Process system testing metrics
      if (testingType === 'system' || testingType === 'all') {
        // Use externally provided metrics if available
        if (testingType === 'system' && 
            systemSUS !== undefined && 
            systemCSAT !== undefined &&
            systemTotalUsers !== undefined) {
          
          metricsData.latestSUS = systemSUS ?? 0;
          metricsData.latestCSAT = systemCSAT ?? 0;
          metricsData.latestLookAndFeel = systemLookAndFeel ?? 0;
          metricsData.latestPerformance = systemPerformance ?? 0;
          metricsData.totalUsers = systemTotalUsers;
          metricsData.totalTests = systemTotalSurveys ?? 0;
        } 
        // Otherwise calculate metrics from database
        else if (systemSurveys.length > 0) {
          let allSystemResponses: any[] = [];
          let systemTotalUsers = 0;
          let systemTotalSUS = 0;
          let systemTotalLookAndFeel = 0;
          let systemTotalPerformance = 0;
          let systemValidSUSCount = 0;
          let systemValidLookAndFeelCount = 0;
          let systemValidPerformanceCount = 0;
          
          // Track NPS aggregation
          let npsResponses: any[] = [];
          let npsFound = false;
          
          // Collect all responses for system surveys
          for (const survey of systemSurveys) {
            const { data: responses, error: responseError } = await supabase
              .from('survey_responses')
              .select('*')
              .eq('survey_id', survey.id);
              
            if (responseError) {
              console.error(`Error fetching responses for survey ${survey.id}:`, responseError);
              continue;
            }
            
            if (responses && responses.length > 0) {
              systemTotalUsers += responses.length;
              allSystemResponses = [...allSystemResponses, ...responses];
              
            // Check for NPS in additional questions and collect all NPS responses
            if (survey.additional_questions && Array.isArray(survey.additional_questions)) {
              const npsQuestion = survey.additional_questions.find((q: any) => q.id === 'NPS');
              if (npsQuestion) {
                npsFound = true;
                npsResponses = [...npsResponses, ...responses];
              }
            }
              
              // Calculate raw SUS, Look and Feel, Performance totals
              for (const response of responses) {
                const resp = typeof response.responses === 'string'
                  ? JSON.parse(response.responses)
                  : response.responses;
                  
                if (!resp) continue;
                
                // Calculate SUS for each response
                if (resp.q1 && resp.q2 && resp.q3 && resp.q4 && resp.q5 && 
                    resp.q6 && resp.q7 && resp.q8 && resp.q9 && resp.q10) {
                  
                  const oddSum = 
                    parseInt(resp.q1) + parseInt(resp.q3) + parseInt(resp.q5) + 
                    parseInt(resp.q7) + parseInt(resp.q9) - 5;
                    
                  const evenSum = 
                    25 - (parseInt(resp.q2) + parseInt(resp.q4) + parseInt(resp.q6) + 
                    parseInt(resp.q8) + parseInt(resp.q10));
                    
                  const susScore = (oddSum + evenSum) * 2.5;
                  systemTotalSUS += susScore;
                  systemValidSUSCount++;
                }
                
                // Get look and feel
                const lookAndFeel = getResponseValue(resp, 'lookAndFeel');
                if (lookAndFeel !== null) {
                  systemTotalLookAndFeel += lookAndFeel;
                  systemValidLookAndFeelCount++;
                }
                
                // Get performance
                const performance = getResponseValue(resp, 'performance');
                if (performance !== null) {
                  systemTotalPerformance += performance;
                  systemValidPerformanceCount++;
                }
              }
            }
          }
          
          // Update metrics for system testing
          if (systemTotalUsers > 0) {
            // Calculate CSAT index for all system responses together
            const systemCSATIndex = calculateSystemCSATIndex(allSystemResponses);
            
            // Calculate aggregated NPS if found
            if (npsFound && npsResponses.length > 0) {
              const aggregatedNPS = calculateNPS(npsResponses, 'NPS');
              if (aggregatedNPS !== null && aggregatedNPS !== undefined) {
                metricsData.latestNPS = aggregatedNPS;
              }
            }
            
            // Set metrics calculated by dividing total values by total users
            metricsData.totalUsers += systemTotalUsers;
            metricsData.latestCSAT = systemCSATIndex;
            
            // Calculate CSAT score (% of users scoring 5+ on csat question)
            let csatHighScorers = 0;
            let csatTotal = 0;
            allSystemResponses.forEach(response => {
              const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
              if (resp && resp.csat) {
                const csatVal = parseFloat(String(resp.csat));
                if (!isNaN(csatVal)) {
                  csatTotal++;
                  if (csatVal >= 5) csatHighScorers++;
                }
              }
            });
            metricsData.latestCSATScore = csatTotal > 0 ? Number(((csatHighScorers / csatTotal) * 100).toFixed(1)) : 0;
            metricsData.csatResponseCount = csatTotal;
            
            // Calculate metrics by dividing totals by valid response counts
            metricsData.latestSUS = systemValidSUSCount > 0 
              ? Number((systemTotalSUS / systemValidSUSCount).toFixed(1)) 
              : 0;
              
            metricsData.latestLookAndFeel = systemValidLookAndFeelCount > 0 
              ? Number((systemTotalLookAndFeel / systemValidLookAndFeelCount).toFixed(1)) 
              : 0;
              
            metricsData.latestPerformance = systemValidPerformanceCount > 0 
              ? Number((systemTotalPerformance / systemValidPerformanceCount).toFixed(1)) 
              : 0;
          }
        }
      }
      
      // Process prototype testing metrics if needed
      if (testingType === 'prototype' || testingType === 'all') {
        let allPrototypeResponses: any[] = [];
        let prototypeTotalUsers = 0;
        let prototypeTotalEaseOfUse = 0;
        let prototypeTotalUserNeeds = 0;
        let prototypeTotalLookAndFeel = 0;
        let prototypeTotalNavigation = 0;
        let prototypeValidEaseOfUseCount = 0;
        let prototypeValidUserNeedsCount = 0;
        let prototypeValidLookAndFeelCount = 0;
        let prototypeValidNavigationCount = 0;
        
        // Track NPS and Navigation aggregation for prototype
        let prototypeNpsResponses: any[] = [];
        let prototypeNpsFound = false;
        
        console.log(`Processing ${prototypeSurveys.length} prototype surveys`);
        
        for (const survey of prototypeSurveys) {
          const { data: responses, error: responseError } = await supabase
            .from('survey_responses')
            .select('*')
            .eq('survey_id', survey.id);
            
          if (responseError) {
            console.error(`Error fetching responses for survey ${survey.id}:`, responseError);
            continue;
          }
          
          console.log(`Survey ${survey.id} has ${responses?.length || 0} responses`);
          
          if (responses && responses.length > 0) {
            prototypeTotalUsers += responses.length;
            allPrototypeResponses = [...allPrototypeResponses, ...responses];
            
            // Check for NPS in additional questions and collect all NPS responses
            if (survey.additional_questions && Array.isArray(survey.additional_questions)) {
              const npsQuestion = survey.additional_questions.find((q: any) => q.id === 'NPS');
              if (npsQuestion) {
                prototypeNpsFound = true;
                prototypeNpsResponses = [...prototypeNpsResponses, ...responses];
              }
            }
            
            for (const response of responses) {
              const resp = typeof response.responses === 'string'
                ? JSON.parse(response.responses)
                : response.responses;
                
              if (!resp) continue;
              
              // Log raw response data
              console.log('Prototype response data:', {
                easeOfUse: resp.easeOfUse,
                needs: resp.needs,
                lookAndFeel: resp.lookAndFeel
              });
              
              // Get ease of use
              const easeOfUse = getResponseValue(resp, 'easeOfUse');
              if (easeOfUse !== null) {
                prototypeTotalEaseOfUse += easeOfUse;
                prototypeValidEaseOfUseCount++;
              }
              
              // Get user needs
              const userNeeds = getResponseValue(resp, 'needs');
              if (userNeeds !== null) {
                prototypeTotalUserNeeds += userNeeds;
                prototypeValidUserNeedsCount++;
              }
              
              // Get look and feel for prototype
              const lookAndFeel = getResponseValue(resp, 'lookAndFeel');
              if (lookAndFeel !== null) {
                prototypeTotalLookAndFeel += lookAndFeel;
                prototypeValidLookAndFeelCount++;
              }
              
              // Get navigation score
              const navigation = getResponseValue(resp, 'navigation');
              if (navigation !== null) {
                prototypeTotalNavigation += navigation;
                prototypeValidNavigationCount++;
              }
            }
          }
        }
        
        if (prototypeTotalUsers > 0) {
          console.log('Calculating prototype metrics with data:', {
            totalUsers: prototypeTotalUsers,
            validEaseOfUseCount: prototypeValidEaseOfUseCount,
            validUserNeedsCount: prototypeValidUserNeedsCount,
            totalEaseOfUse: prototypeTotalEaseOfUse,
            totalUserNeeds: prototypeTotalUserNeeds
          });
          
          // Calculate CSAT index for all prototype responses together
          const prototypeCSATIndex = calculatePrototypeCSATIndex(allPrototypeResponses);
          
          // Calculate projected SUS using the specialized function
          const prototypeSUS = calculatePrototypeProjectedSUS(allPrototypeResponses);
          
          // Calculate aggregated NPS if found for prototype
          if (prototypeNpsFound && prototypeNpsResponses.length > 0) {
            const aggregatedNPS = calculateNPS(prototypeNpsResponses, 'NPS');
            if (aggregatedNPS !== null && aggregatedNPS !== undefined) {
              metricsData.latestNPS = aggregatedNPS;
            }
          }
          
          // Set metrics calculated by dividing total values by total users
          metricsData.totalUsers += prototypeTotalUsers;
          metricsData.latestCSAT = prototypeCSATIndex;
          
          // Calculate CSAT score (% of users scoring 5+ on csat question)
          let protoCSATHighScorers = 0;
          let protoCSATTotal = 0;
          allPrototypeResponses.forEach(response => {
            const resp = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
            if (resp && resp.csat) {
              const csatVal = parseFloat(String(resp.csat));
              if (!isNaN(csatVal)) {
                protoCSATTotal++;
                if (csatVal >= 5) protoCSATHighScorers++;
              }
            }
          });
          metricsData.latestCSATScore = protoCSATTotal > 0 ? Number(((protoCSATHighScorers / protoCSATTotal) * 100).toFixed(1)) : 0;
          metricsData.csatResponseCount = protoCSATTotal;
          
          metricsData.latestSUS = prototypeSUS; // Use directly calculated SUS
          
          // Calculate metrics by dividing totals by valid response counts
          metricsData.latestEaseOfUse = prototypeValidEaseOfUseCount > 0
            ? Number((prototypeTotalEaseOfUse / prototypeValidEaseOfUseCount).toFixed(1))
            : 0;
            
          metricsData.latestUserNeeds = prototypeValidUserNeedsCount > 0
            ? Number((prototypeTotalUserNeeds / prototypeValidUserNeedsCount).toFixed(1))
            : 0;
            
          metricsData.latestLookAndFeel = prototypeValidLookAndFeelCount > 0
            ? Number((prototypeTotalLookAndFeel / prototypeValidLookAndFeelCount).toFixed(1))
            : 0;
            
          metricsData.latestNavigation = prototypeValidNavigationCount > 0
            ? Number((prototypeTotalNavigation / prototypeValidNavigationCount).toFixed(1))
            : 0;
            
          console.log('Final prototype metrics calculated:', {
            SUS: metricsData.latestSUS.toFixed(1),
            CSAT: metricsData.latestCSAT.toFixed(1),
            easeOfUse: metricsData.latestEaseOfUse,
            userNeeds: metricsData.latestUserNeeds,
            lookAndFeel: metricsData.latestLookAndFeel,
            navigation: metricsData.latestNavigation,
            nps: metricsData.latestNPS
          });
        }
      }

      console.log(`Final calculated metrics:`, {
        totalTests: metricsData.totalTests,
        totalUsers: metricsData.totalUsers,
        SUS: metricsData.latestSUS,
        CSAT: metricsData.latestCSAT,
        lookAndFeel: metricsData.latestLookAndFeel,
        performance: metricsData.latestPerformance
      });
      
      setProjectMetrics(metricsData);
    } catch (error) {
      console.error("Error fetching project metrics:", error);
      toast.error("Failed to load project metrics");
      
      // Fallback values when error occurs
      const metricsData = {
        totalTests: 0,
        totalUsers: 0,
        latestSUS: 0,
        latestCSAT: 0,
        latestCSATScore: 0,
        csatResponseCount: 0,
        latestEaseOfUse: 0,
        latestLookAndFeel: 0,
        latestPerformance: 0,
        latestNPS: undefined
      };
      
      // Use provided system metrics if available, even in error case
      if (testingType === 'system' && 
          systemSUS !== undefined && 
          systemCSAT !== undefined) {
        metricsData.latestSUS = systemSUS ?? 0;
        metricsData.latestCSAT = systemCSAT ?? 0;
        metricsData.latestLookAndFeel = systemLookAndFeel ?? 0;
        metricsData.latestPerformance = systemPerformance ?? 0;
        metricsData.totalUsers = systemTotalUsers ?? 0;
        metricsData.totalTests = systemTotalSurveys ?? 0;
      }
      
      setProjectMetrics(metricsData);
    }
  };

  return { 
    customMetricsUsability,
    customMetricsDesirability,
    customMetricsOpsImpact,
    customMetricsOthers,
    projectMetrics,
    isLoading,
    handleAddCustomMetric,
    handleUpdateCustomMetric,
    handleDeleteCustomMetric,
    refreshData: fetchData
  };
};
