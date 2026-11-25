
/**
 * SUS score calculation functions
 */

import { validateSUSResponse } from './metricUtils';

// Main SUS Score Calculation
export const calculateSUS = (results: any[], testingType: "prototype" | "system" | "baseline"): string => {
  if (results.length === 0) return '-';
  
  if (testingType === 'system' || testingType === 'baseline') {
    return calculateSystemSUS(results);
  } else {
    return calculatePrototypeSUS(results);
  }
};

// Calculate System SUS
const calculateSystemSUS = (results: any[]): string => {
  let totalSUS = 0;
  let validResponses = 0;
  
  results.forEach(result => {
    const r = result.responses;
    
    // Check if all required questions are answered
    const hasAllQuestions = 
      r.q1 && r.q2 && r.q3 && r.q4 && r.q5 && 
      r.q6 && r.q7 && r.q8 && r.q9 && r.q10;
    
    if (!hasAllQuestions) return;
    
    validResponses++;
    
    // Calculate SUS score based on standard formula
    const oddSum = 
      parseInt(r.q1 || '0') + 
      parseInt(r.q3 || '0') + 
      parseInt(r.q5 || '0') + 
      parseInt(r.q7 || '0') + 
      parseInt(r.q9 || '0');
    
    const x = oddSum - 5;
    
    const evenSum = 
      parseInt(r.q2 || '0') + 
      parseInt(r.q4 || '0') + 
      parseInt(r.q6 || '0') + 
      parseInt(r.q8 || '0') + 
      parseInt(r.q10 || '0');
    
    const y = 25 - evenSum;
    
    const susScore = (x + y) * 2.5;
    
    totalSUS += susScore;
  });
  
  return validResponses > 0 ? (totalSUS / validResponses).toFixed(1) : '-';
};

// Calculate Prototype SUS
const calculatePrototypeSUS = (results: any[]): string => {
  console.log('calculatePrototypeSUS called with', results.length, 'results');
  let totalSUS = 0;
  let validResponses = 0;
  
  results.forEach((result, index) => {
    const r = result.responses;
    
    const userNeedsScore = parseInt(r.needs || '0');
    const easeOfUseScore = parseInt(r.easeOfUse || '0');
    
    if (!userNeedsScore || !easeOfUseScore) {
      console.log(`Prototype SUS calculation: Response #${index} missing values:`, {
        needs: r.needs,
        easeOfUse: r.easeOfUse
      });
      return;
    }
    
    validResponses++;
    
    const average = (userNeedsScore + easeOfUseScore) / 2;
    const projectedSUS = (average - 1) * 20;
    
    console.log(`Prototype SUS calculation: Response #${index}:`, {
      needs: userNeedsScore,
      easeOfUse: easeOfUseScore,
      average,
      projectedSUS
    });
    
    totalSUS += projectedSUS;
  });
  
  const finalSUS = validResponses > 0 ? (totalSUS / validResponses).toFixed(1) : '-';
  console.log('Final prototype SUS calculation:', {
    validResponses,
    totalSUS,
    finalSUS
  });
  
  return finalSUS;
};
