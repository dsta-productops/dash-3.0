
/**
 * System testing SUS score calculation functions
 */

import { getResponseValue, groupResponsesBySurvey } from './helpers';

/**
 * Calculates SUS score for a single system test survey
 */
export const calculateSingleSurveySUS = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  let totalSUS = 0;
  let validResponses = 0;
  
  responses.forEach(response => {
    const r = typeof response.responses === 'string' 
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
    
    // Only calculate if all questions were answered
    if (q1 !== 0 && q2 !== 0 && q3 !== 0 && q4 !== 0 && q5 !== 0 &&
        q6 !== 0 && q7 !== 0 && q8 !== 0 && q9 !== 0 && q10 !== 0) {
      
      // Calculate using standard SUS formula
      const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
      const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
      const susScore = (oddSum + evenSum) * 2.5;
      
      totalSUS += susScore;
      validResponses++;
    }
  });
  
  return validResponses > 0 ? totalSUS / validResponses : 0;
};

/**
 * Calculates average SUS across multiple system test surveys
 * Returns the average SUS value with one decimal place
 */
export const calculateSystemSUS = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  // Group responses by survey
  const surveyResponses = groupResponsesBySurvey(responses);
  
  // Calculate SUS for each survey
  const surveySUSValues: number[] = [];
  surveyResponses.forEach(responses => {
    const surveySUS = calculateSingleSurveySUS(responses);
    if (surveySUS > 0) {
      surveySUSValues.push(surveySUS);
    }
  });
  
  // Calculate average across all surveys
  if (surveySUSValues.length === 0) return 0;
  
  const totalSUS = surveySUSValues.reduce((sum, score) => sum + score, 0);
  const avgSUS = totalSUS / surveySUSValues.length;
  
  // Round to one decimal place
  return Number(avgSUS.toFixed(1));
};
