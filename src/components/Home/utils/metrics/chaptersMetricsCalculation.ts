
// @ts-nocheck
import { ChapterStats } from "@/lib/types";
import { convertSUSTo6PointScale } from "@/utils/csatCalculations";

/**
 * Process prototype testing survey data for chapter metrics using new CSAT methodology
 */
export const processPrototypeTestingSurvey = (chapterStats: any, metric: any, responses: any[]) => {
  const responseCount = responses.length;
  
  if (responseCount === 0) return;
  
  // Increment prototype survey count
  chapterStats.protoSurveyCount++;
  
  // Add prototype users count - count each user once
  chapterStats.protoUserCount += responseCount;
  
  if (metric && metric.sus_score !== undefined && metric.sus_score !== null) {
    // Add SUS values with response count as weight
    chapterStats.protoSUSValues.push(metric.sus_score);
    chapterStats.protoSUSWeights.push(responseCount);
    console.log(`Added prototype SUS from metric: ${metric.sus_score} for chapter with weight ${responseCount}`);
  } else {
    // Calculate SUS from responses if not available in metric
    const totalSUS = calculatePrototypeSUSFromResponses(responses);
    if (totalSUS > 0) {
      const avgSUS = totalSUS / responseCount;
      console.log(`Calculated prototype SUS from responses: ${avgSUS} for chapter with weight ${responseCount}`);
      chapterStats.protoSUSValues.push(avgSUS);
      chapterStats.protoSUSWeights.push(responseCount);
    }
  }

  // Calculate CSAT using the new methodology
  let usersWithHighCSAT = 0;
  
  responses.forEach(response => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
      
    if (!resp) return;
    
    // Get the three components for this user
    const lookAndFeel = parseInt(resp.lookAndFeel);
    const easeOfUse = parseInt(resp.easeOfUse);
    const needs = parseInt(resp.needs);
    
    // Check if all three components are valid
    if (!isNaN(lookAndFeel) && !isNaN(easeOfUse) && !isNaN(needs)) {
      // Calculate the average of the 3 questions
      const average = (lookAndFeel + easeOfUse + needs) / 3;
      
      // If average is 5 out of 6 and above, count as high CSAT for this user
      if (average >= 5) {
        usersWithHighCSAT++;
      }
    }
  });
  
  // Update totals for overall stats using new methodology
  chapterStats.protoHighRatings += usersWithHighCSAT;
  chapterStats.protoTotalRatings += responseCount; // Now represents total users, not total ratings

  // Accumulate CSAT scores (percentage-based: count users scoring 5+ out of 6)
  responses.forEach(response => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    if (resp && resp.csat) {
      const csatVal = parseFloat(resp.csat);
      if (!isNaN(csatVal)) {
        chapterStats.protoCSATScoreCount++;
        if (csatVal >= 5) {
          chapterStats.protoCSATScoreTotal++;
        }
      }
    }
  });
};

/**
 * Process system testing survey data for chapter metrics using new CSAT methodology
 */
export const processSystemTestingSurvey = (chapterStats: any, metric: any, responses: any[]) => {
  // Track system survey count
  chapterStats.systemSurveyCount++;
  
  if (metric) {
    // Use pre-calculated metrics if available
    if (metric.sus_score !== null) {
      chapterStats.systemSUSValues.push(metric.sus_score);
      chapterStats.systemSUSWeights.push(metric.response_count || 1);
    }
    
    if (metric.csat_index !== null) {
      // With new methodology, CSAT index is already percentage of users with high CSAT
      const usersWithHighCSAT = Math.round((metric.csat_index / 100) * (metric.response_count || 1));
      
      chapterStats.systemHighRatings += usersWithHighCSAT;
      chapterStats.systemTotalRatings += (metric.response_count || 1); // Now represents total users
    }

    // Accumulate CSAT score from metric if available (now percentage-based)
    if (metric.csat !== null && metric.csat !== undefined) {
      // metric.csat is already % of users scoring 5+, convert back to counts
      const usersWithHighCSAT_csat = Math.round((metric.csat / 100) * (metric.response_count || 1));
      chapterStats.systemCSATScoreTotal += usersWithHighCSAT_csat;
      chapterStats.systemCSATScoreCount += (metric.response_count || 1);
    }
  } else {
    // Calculate metrics manually if not pre-calculated
    processSurveyResponsesForSystem(responses, chapterStats);
  }
};

/**
 * Process individual survey responses for system testing using new CSAT methodology
 */
export const processSurveyResponsesForSystem = (surveyResponses: any[], chapterStats: any) => {
  let usersWithHighCSAT = 0;
  
  surveyResponses.forEach(response => {
    const responses = typeof response.responses === 'string'
      ? JSON.parse(response.responses)
      : response.responses;
    
    if (!responses) return;
    
    let componentCount = 0;
    let componentSum = 0;
    
    // Calculate SUS score and convert to 6-point scale
    if (responses.q1 && responses.q2 && responses.q3 && responses.q4 && responses.q5 && 
        responses.q6 && responses.q7 && responses.q8 && responses.q9 && responses.q10) {
      
      const oddSum = 
        parseInt(responses.q1) + parseInt(responses.q3) + parseInt(responses.q5) + 
        parseInt(responses.q7) + parseInt(responses.q9) - 5;
        
      const evenSum = 
        25 - (parseInt(responses.q2) + parseInt(responses.q4) + parseInt(responses.q6) + 
        parseInt(responses.q8) + parseInt(responses.q10));
        
      const susScore = (oddSum + evenSum) * 2.5;
      chapterStats.systemSUSValues.push(susScore);
      chapterStats.systemSUSWeights.push(1);
      
      // Convert SUS to 6-point scale for CSAT calculation
      const susOn6Point = convertSUSTo6PointScale(susScore);
      componentSum += susOn6Point;
      componentCount++;
    }
    
    // Process Look and Feel rating
    if (responses.lookAndFeel) {
      const lookAndFeelValue = parseInt(responses.lookAndFeel);
      if (!isNaN(lookAndFeelValue)) {
        componentSum += lookAndFeelValue;
        componentCount++;
      }
    }
    
    // Process Performance rating
    if (responses.performance) {
      const performanceValue = parseInt(responses.performance);
      if (!isNaN(performanceValue)) {
        componentSum += performanceValue;
        componentCount++;
      }
    }
    
    // Calculate average for this user using new methodology
    if (componentCount === 3) {
      const average = componentSum / componentCount;
      
      // If average is 5 out of 6 and above, count as high CSAT for this user
      if (average >= 5) {
        usersWithHighCSAT++;
      }
    }
  });
  
  // Update totals using new methodology
  chapterStats.systemHighRatings += usersWithHighCSAT;
  chapterStats.systemTotalRatings += surveyResponses.length; // Now represents total users

  // Accumulate CSAT scores (percentage-based: count users scoring 5+ out of 6)
  surveyResponses.forEach(response => {
    const resp = typeof response.responses === 'string'
      ? JSON.parse(response.responses)
      : response.responses;
    if (resp && resp.csat) {
      const csatVal = parseFloat(resp.csat);
      if (!isNaN(csatVal)) {
        chapterStats.systemCSATScoreCount++;
        if (csatVal >= 5) {
          chapterStats.systemCSATScoreTotal++;
        }
      }
    }
  });
};

/**
 * Helper function to calculate projected SUS from prototype responses
 */
const calculatePrototypeSUSFromResponses = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  let totalSUSValue = 0;
  let validSUSCount = 0;
  
  responses.forEach(response => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
      
    if (!resp) return;
    
    if (resp.easeOfUse && resp.needs) {
      const easeOfUseValue = parseInt(resp.easeOfUse);
      const needsValue = parseInt(resp.needs);
      
      if (!isNaN(easeOfUseValue) && !isNaN(needsValue)) {
        const avgRating = (easeOfUseValue + needsValue) / 2;
        // Convert from 1-6 scale to 0-100 scale: (avgRating - 1) * 20
        const projectedSUS = (avgRating - 1) * 20;
        
        totalSUSValue += projectedSUS;
        validSUSCount++;
      }
    }
  });
  
  return validSUSCount > 0 ? totalSUSValue : 0;
};

/**
 * Process individual survey responses for prototype testing using new CSAT methodology
 */
export const processSurveyResponsesForPrototype = (surveyResponses: any[], chapterStats: any) => {
  if (!surveyResponses || surveyResponses.length === 0) return;
  
  let usersWithHighCSAT = 0;
  
  surveyResponses.forEach(response => {
    const responses = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (!responses) return;
    
    // Get the three components for this user
    const lookAndFeel = parseInt(responses.lookAndFeel || '0');
    const easeOfUse = parseInt(responses.easeOfUse || '0');
    const needs = parseInt(responses.needs || '0');
    
    // Check if all three components are valid
    if (!isNaN(lookAndFeel) && !isNaN(easeOfUse) && !isNaN(needs)) {
      // Calculate the average of the 3 questions
      const average = (lookAndFeel + easeOfUse + needs) / 3;
      
      // If average is 5 out of 6 and above, count as high CSAT for this user
      if (average >= 5) {
        usersWithHighCSAT++;
      }
    }
    
    // Calculate projected SUS
    if (!isNaN(easeOfUse) && !isNaN(needs)) {
      const avgRating = (easeOfUse + needs) / 2;
      const projSusScore = (avgRating - 1) * 20;
      chapterStats.protoSUSValues.push(projSusScore);
      chapterStats.protoSUSWeights.push(1);
    }
  });
  
  // Update totals using new methodology
  chapterStats.protoHighRatings += usersWithHighCSAT;
  chapterStats.protoTotalRatings += surveyResponses.length; // Now represents total users

  // Accumulate CSAT scores (percentage-based: count users scoring 5+ out of 6)
  surveyResponses.forEach(response => {
    const resp = typeof response.responses === 'string'
      ? JSON.parse(response.responses)
      : response.responses;
    if (resp && resp.csat) {
      const csatVal = parseFloat(resp.csat);
      if (!isNaN(csatVal)) {
        chapterStats.protoCSATScoreCount++;
        if (csatVal >= 5) {
          chapterStats.protoCSATScoreTotal++;
        }
      }
    }
  });
};

/**
 * Process non-digital testing survey data for chapter metrics
 * Non-digital projects only have CSAT (percentage of users scoring 5+ out of 6)
 */
export const processNonDigitalTestingSurvey = (chapterStats: any, metric: any, responses: any[]) => {
  const responseCount = responses.length;
  
  if (responseCount === 0) return;
  
  // Increment non-digital survey count
  chapterStats.nonDigitalSurveyCount++;
  chapterStats.nonDigitalUserCount += responseCount;
  
  // Calculate CSAT from responses (percentage of users who scored 5+ out of 6 on the 'csat' field)
  responses.forEach(response => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    if (resp && resp.csat !== undefined) {
      const csatVal = parseFloat(resp.csat);
      if (!isNaN(csatVal)) {
        chapterStats.nonDigitalCSATScoreCount++;
        if (csatVal >= 5) {
          chapterStats.nonDigitalCSATScoreTotal++;
        }
      }
    }
  });
  
  // Also use pre-calculated metric CSAT if available from survey_metrics
  if (metric && metric.csat !== null && metric.csat !== undefined) {
    console.log(`Non-digital survey CSAT from metric: ${metric.csat}%`);
  }
};

/**
 * Process manually added custom metrics for a chapter (from Excel uploads)
 */
export const processCustomMetrics = async (chapterId: string, chapterStats: any) => {
  try {
    const { supabase } = await import('@/integrations/supabase/client');
    
    // Fetch custom metrics for this chapter
    const { data: customMetrics, error } = await supabase
      .from('custom_metrics')
      .select('*')
      .eq('project_id', chapterId);
      
    if (error) {
      console.error(`Error fetching custom metrics for chapter ${chapterId}:`, error);
      return;
    }
    
    if (!customMetrics || customMetrics.length === 0) {
      return;
    }
    
    console.log(`Found ${customMetrics.length} custom metrics for chapter ${chapterId}`);
    
    // Process each custom metric
    customMetrics.forEach(metric => {
      const testingType = metric.testing_type?.toLowerCase() || 'all';
      const value = parseFloat(metric.value);
      
      if (isNaN(value)) return;
      
      console.log(`Processing custom metric for chapter ${chapterId}: ${metric.category} = ${value}, testingType = ${testingType}`);
      
      if (testingType === 'prototype' || testingType === 'all') {
        // For prototype SUS
        if (metric.category === 'sus' || metric.category === 'projectedSus') {
          console.log(`Adding prototype SUS custom metric for ${chapterId}: ${value}`);
          
          chapterStats.protoSUSValues.push(value);
          chapterStats.protoSUSWeights.push(1);
          
          // Track as a separate survey and user
          chapterStats.protoSurveyCount++;
          chapterStats.userCount++;
          chapterStats.protoUserCount++;
          
          console.log(`After adding custom SUS: protoSUSValues=${chapterStats.protoSUSValues.length}, weights=${chapterStats.protoSUSWeights.length}`);
        }
        
        // For prototype CSAT - now using new methodology where value represents % of users with high CSAT
        if (metric.category === 'csat' || metric.category === 'csatIndex') {
          // Value is already percentage, so calculate users with high CSAT accordingly
          const csatProportion = value / 100;
          
          // Assume 1 user for custom metrics
          const usersWithHighCSAT = Math.round(csatProportion * 1);
          
          chapterStats.protoHighRatings += usersWithHighCSAT;
          chapterStats.protoTotalRatings += 1; // 1 user
          chapterStats.protoUserCount++;
          chapterStats.protoSurveyCount++;
        }
      }
      
      if (testingType === 'system' || testingType === 'all') {
        // For system SUS
        if (metric.category === 'sus') {
          chapterStats.systemSUSValues.push(value);
          chapterStats.systemSUSWeights.push(1);
          
          chapterStats.systemSurveyCount++;
          chapterStats.userCount++;
        }
        
        // For system CSAT - now using new methodology where value represents % of users with high CSAT
        if (metric.category === 'csat' || metric.category === 'csatIndex') {
          // Value is already percentage, so calculate users with high CSAT accordingly
          const csatProportion = value / 100;
          
          // Assume 1 user for custom metrics
          const usersWithHighCSAT = Math.round(csatProportion * 1);
          
          chapterStats.systemHighRatings += usersWithHighCSAT;
          chapterStats.systemTotalRatings += 1; // 1 user
        }
      }
      
      // Update test count regardless of type
      chapterStats.testCount++;
    });
    
  } catch (error) {
    console.error(`Error processing custom metrics for chapter ${chapterId}:`, error);
  }
};
