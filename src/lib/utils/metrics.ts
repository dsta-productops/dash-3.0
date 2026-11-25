
import { Chapter, MetricScore, Project } from '../types';
import { supabase } from '@/integrations/supabase/client';
import { convertSUSTo6PointScale } from '@/utils/csatCalculations';
import { calculateSystemCSATIndex } from '@/utils/calculations/systemCSAT';
import { calculatePrototypeCSATIndex } from '@/utils/calculations/prototypeCSAT';

interface SurveyResponses {
  lookAndFeel?: string | number;
  performance?: string | number;
  easeOfUse?: string | number;
  needs?: string | number;
  q1?: string | number;
  q2?: string | number;
  q3?: string | number;
  q4?: string | number;
  q5?: string | number;
  q6?: string | number;
  q7?: string | number;
  q8?: string | number;
  q9?: string | number;
  q10?: string | number;
  [key: string]: string | number | undefined;
}

const getResponseValue = (responses: Record<string, any>, key: string): number | null => {
  if (!responses) return null;
  let obj: any = responses;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch { return null; }
  }
  const value = obj[key];
  if (value !== undefined && !isNaN(parseInt(value))) {
    return parseInt(value);
  }
  return null;
};

export const getRecentTests = async (count: number): Promise<Project[]> => {
  try {
    const { data: surveysData, error } = await supabase
      .from('surveys')
      .select('*')
      .order('end_date', { ascending: false })
      .limit(count);
      
    if (error) throw error;
    
    if (!surveysData || surveysData.length === 0) {
      return [];
    }
    
    const projects: Project[] = [];
    
    for (const survey of surveysData) {
      const { data: responsesData, error: responsesError } = await supabase
        .from('survey_responses')
        .select('*')
        .eq('survey_id', survey.id);
        
      if (responsesError) throw responsesError;
      
      const responses = responsesData || [];
      const testUsers = responses.length;
      
      const metrics = calculateMetricsFromResponses(responses, survey.testing_type);
      
      projects.push({
        id: survey.project_id,
        name: survey.project_name,
        chapterId: survey.chapter_id,
        lastTested: survey.end_date,
        isArchived: false,
        metrics: {
          sus: [{
            score: metrics.sus,
            testUsers,
            date: survey.end_date
          }],
          lookAndFeel: [{
            score: metrics.lookAndFeel,
            testUsers,
            date: survey.end_date
          }],
          easeOfUse: [{
            score: metrics.easeOfUse,
            testUsers,
            date: survey.end_date
          }],
          userNeeds: [{
            score: metrics.userNeeds,
            testUsers,
            date: survey.end_date
          }],
          nps: []
        }
      });
    }
    
    return projects;
  } catch (error) {
    console.error("Error fetching recent tests:", error);
    return [];
  }
};

const calculateMetricsFromResponses = (responses: any[], testingType: string) => {
  const metrics = {
    sus: 0,
    csat: 0,
    lookAndFeel: 0,
    easeOfUse: 0,
    userNeeds: 0,
    performance: 0
  };
  
  if (responses.length === 0) return metrics;
  
  if (testingType === 'system') {
    let totalSUS = 0;
    let validSUSResponses = 0;
    
    // Calculate SUS
    responses.forEach(response => {
      const r = response.responses as SurveyResponses;
      
      const q1 = getResponseValue(r as Record<string, any>, 'q1');
      const q2 = getResponseValue(r as Record<string, any>, 'q2');
      const q3 = getResponseValue(r as Record<string, any>, 'q3');
      const q4 = getResponseValue(r as Record<string, any>, 'q4');
      const q5 = getResponseValue(r as Record<string, any>, 'q5');
      const q6 = getResponseValue(r as Record<string, any>, 'q6');
      const q7 = getResponseValue(r as Record<string, any>, 'q7');
      const q8 = getResponseValue(r as Record<string, any>, 'q8');
      const q9 = getResponseValue(r as Record<string, any>, 'q9');
      const q10 = getResponseValue(r as Record<string, any>, 'q10');
      
      if (q1 !== null && q2 !== null && q3 !== null && q4 !== null && q5 !== null &&
          q6 !== null && q7 !== null && q8 !== null && q9 !== null && q10 !== null) {
        
        validSUSResponses++;
        
        const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
        const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
        
        const susScore = (oddSum + evenSum) * 2.5;
        totalSUS += susScore;
      }
    });
    
    metrics.sus = validSUSResponses > 0 ? totalSUS / validSUSResponses : 0;
    
    // Calculate CSAT using new methodology
    metrics.csat = calculateSystemCSATIndex(responses);
    
  } else {
    let easeOfUseSum = 0;
    let userNeedsSum = 0;
    let validResponses = 0;
    
    responses.forEach(response => {
      const r = response.responses as SurveyResponses;
      
      const easeOfUse = getResponseValue(r as Record<string, any>, 'easeOfUse');
      const needs = getResponseValue(r as Record<string, any>, 'needs');
      
      if (easeOfUse !== null && needs !== null) {
        easeOfUseSum += easeOfUse;
        userNeedsSum += needs;
        validResponses++;
      }
    });
    
    if (validResponses > 0) {
      metrics.easeOfUse = easeOfUseSum / validResponses;
      metrics.userNeeds = userNeedsSum / validResponses;
      const averageRating = (metrics.easeOfUse + metrics.userNeeds) / 2;
      metrics.sus = (averageRating - 1) * 20; 
    }
    
    // Calculate CSAT using new methodology
    metrics.csat = calculatePrototypeCSATIndex(responses);
  }
  
  let lookAndFeelSum = 0;
  let performanceSum = 0;
  let lookAndFeelCount = 0;
  let performanceCount = 0;
  
  responses.forEach(response => {
    const r = response.responses as SurveyResponses;
    
    const lookAndFeel = getResponseValue(r as Record<string, any>, 'lookAndFeel');
    if (lookAndFeel !== null) {
      lookAndFeelSum += lookAndFeel;
      lookAndFeelCount++;
    }
    
    const performance = getResponseValue(r as Record<string, any>, 'performance');
    if (performance !== null) {
      performanceSum += performance;
      performanceCount++;
    }
  });
  
  if (lookAndFeelCount > 0) {
    metrics.lookAndFeel = lookAndFeelSum / lookAndFeelCount;
  }
  
  if (performanceCount > 0) {
    metrics.performance = performanceSum / performanceCount;
  }
  
  return metrics;
};

export const getTotalTestsCount = async (): Promise<number> => {
  try {
    const { count, error } = await supabase
      .from('surveys')
      .select('id', { count: 'exact', head: true });
      
    if (error) throw error;
    
    return count || 0;
  } catch (error) {
    console.error("Error fetching total test count:", error);
    return 0;
  }
};

export const getTotalTestUsersCount = async (): Promise<number> => {
  try {
    const { count, error } = await supabase
      .from('survey_responses')
      .select('id', { count: 'exact', head: true });
      
    if (error) throw error;
    
    return count || 0;
  } catch (error) {
    console.error("Error fetching total test users count:", error);
    return 0;
  }
};

export const getAverageCSATIndex = async (): Promise<number> => {
  try {
    // Get all survey metrics with CSAT index values
    const { data: metrics, error } = await supabase
      .from('survey_metrics')
      .select('csat_index, response_count')
      .not('csat_index', 'is', null);
      
    if (error) throw error;
    
    if (!metrics || metrics.length === 0) return 0;
    
    // Calculate weighted average based on response count
    let totalWeightedCSAT = 0;
    let totalUsers = 0;
    
    metrics.forEach(metric => {
      const responseCount = metric.response_count || 1;
      totalWeightedCSAT += (metric.csat_index || 0) * responseCount;
      totalUsers += responseCount;
    });
    
    return totalUsers > 0 ? totalWeightedCSAT / totalUsers : 0;
  } catch (error) {
    console.error("Error calculating average CSAT index:", error);
    return 0;
  }
};

export const getChapterStats = async (chapterId: string) => {
  try {
    const { data: surveys, error: surveyError } = await supabase
      .from('surveys')
      .select('id, project_id, testing_type')
      .eq('chapter_id', chapterId);
      
    if (surveyError) throw surveyError;
    
    if (!surveys || surveys.length === 0) {
      return {
        testCount: 0,
        userCount: 0,
        csatIndex: 0,
        avgSUS: 0,
        prototypeSUS: 0,
        systemSUS: 0,
        prototypeCSAT: 0,
        systemCSAT: 0
      };
    }
    
    let testCount = surveys.length;
    let userCount = 0;
    
    let sysTotalCsat = 0;
    let sysValidCsatCount = 0;
    let sysTotalSus = 0;
    let sysValidSusCount = 0;
    
    let protoTotalCsat = 0;
    let protoValidCsatCount = 0;
    let protoTotalSus = 0;
    let protoValidSusCount = 0;

    for (const survey of surveys) {
      const { data: responses, error: responseError } = await supabase
        .from('survey_responses')
        .select('*')
        .eq('survey_id', survey.id);
        
      if (responseError) throw responseError;

      if (responses) userCount += responses.length;

      if (responses && responses.length > 0) {
        if (survey.testing_type.toLowerCase() === 'system') {
          // Calculate system CSAT using new methodology
          const csatValue = calculateSystemCSATIndex(responses);
          sysTotalCsat += csatValue;
          sysValidCsatCount++;
          
          // Calculate system SUS
          let totalSUS = 0;
          let validSUSCount = 0;
          
          for (const response of responses) {
            const r = typeof response.responses === "string"
              ? JSON.parse(response.responses)
              : response.responses;
            
            const q1 = getResponseValue(r, 'q1');
            const q2 = getResponseValue(r, 'q2');
            const q3 = getResponseValue(r, 'q3');
            const q4 = getResponseValue(r, 'q4');
            const q5 = getResponseValue(r, 'q5');
            const q6 = getResponseValue(r, 'q6');
            const q7 = getResponseValue(r, 'q7');
            const q8 = getResponseValue(r, 'q8');
            const q9 = getResponseValue(r, 'q9');
            const q10 = getResponseValue(r, 'q10');
            
            if (q1 !== null && q2 !== null && q3 !== null && q4 !== null && q5 !== null &&
                q6 !== null && q7 !== null && q8 !== null && q9 !== null && q10 !== null) {
              
              const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
              const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
              const susScore = (oddSum + evenSum) * 2.5;
              
              totalSUS += susScore;
              validSUSCount++;
            }
          }
          
          if (validSUSCount > 0) {
            sysTotalSus += totalSUS / validSUSCount;
            sysValidSusCount++;
          }
          
        } else if (survey.testing_type.toLowerCase() === 'prototype') {
          // Calculate prototype CSAT using new methodology
          const csatValue = calculatePrototypeCSATIndex(responses);
          protoTotalCsat += csatValue;
          protoValidCsatCount++;
          
          // Calculate prototype SUS
          let totalSUS = 0;
          let validSUSCount = 0;
          
          for (const response of responses) {
            const r = typeof response.responses === "string"
              ? JSON.parse(response.responses)
              : response.responses;
            
            const easeOfUse = getResponseValue(r, 'easeOfUse');
            const needs = getResponseValue(r, 'needs');
            
            if (easeOfUse !== null && needs !== null) {
              const avgRating = (easeOfUse + needs) / 2;
              const projSus = (avgRating - 1) * 20;
              totalSUS += projSus;
              validSUSCount++;
            }
          }
          
          if (validSUSCount > 0) {
            protoTotalSus += totalSUS / validSUSCount;
            protoValidSusCount++;
          }
        }
      }
    }
    
    const systemCSAT = sysValidCsatCount > 0 ? sysTotalCsat / sysValidCsatCount : 0;
    const systemSUS = sysValidSusCount > 0 ? sysTotalSus / sysValidSusCount : 0;
    const prototypeCSAT = protoValidCsatCount > 0 ? protoTotalCsat / protoValidCsatCount : 0;
    const prototypeSUS = protoValidSusCount > 0 ? protoTotalSus / protoValidSusCount : 0;
    
    const validCSAT = sysValidCsatCount + protoValidCsatCount;
    const validSUS = sysValidSusCount + protoValidSusCount;
    const csatIndex = validCSAT > 0 ? (sysTotalCsat + protoTotalCsat) / validCSAT : 0;
    const avgSUS = validSUS > 0 ? (sysTotalSus + protoTotalSus) / validSUS : 0;
    
    return {
      testCount,
      userCount,
      csatIndex: parseFloat(csatIndex.toFixed(1)),
      avgSUS: parseFloat(avgSUS.toFixed(1)),
      prototypeSUS: parseFloat(prototypeSUS.toFixed(1)),
      systemSUS: parseFloat(systemSUS.toFixed(1)),
      prototypeCSAT: parseFloat(prototypeCSAT.toFixed(1)),
      systemCSAT: parseFloat(systemCSAT.toFixed(1))
    };
  } catch (error) {
    console.error("Error calculating chapter stats:", error);
    return {
      testCount: 0,
      userCount: 0,
      csatIndex: 0,
      avgSUS: 0,
      prototypeSUS: 0,
      systemSUS: 0,
      prototypeCSAT: 0,
      systemCSAT: 0
    };
  }
};
