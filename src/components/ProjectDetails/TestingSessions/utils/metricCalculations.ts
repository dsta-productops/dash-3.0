
import { calculatePrototypeProjectedSUS, calculatePrototypeCSATIndex } from '@/utils/calculations/prototypeCSAT';
import { calculateSystemCSATIndex } from '@/utils/calculations/systemCSAT';
import { convertSUSTo6PointScale } from '@/utils/csatCalculations';

/**
 * Get total users count from responses
 */
export const getTotalUsers = (responses: any[]): number => {
  return responses ? responses.length : 0;
};

/**
 * Validate if response has a valid look and feel rating
 */
export const validateLookAndFeelResponse = (response: any): boolean => {
  const responses = typeof response.responses === 'string' 
    ? JSON.parse(response.responses) 
    : response.responses;
  
  return responses && responses.lookAndFeel !== undefined;
};

/**
 * Validate if response has valid SUS questions
 */
export const validateSUSResponse = (response: any): boolean => {
  const responses = typeof response.responses === 'string' 
    ? JSON.parse(response.responses) 
    : response.responses;
  
  return responses && 
    responses.q1 !== undefined && 
    responses.q2 !== undefined && 
    responses.q3 !== undefined && 
    responses.q4 !== undefined && 
    responses.q5 !== undefined && 
    responses.q6 !== undefined && 
    responses.q7 !== undefined && 
    responses.q8 !== undefined && 
    responses.q9 !== undefined && 
    responses.q10 !== undefined;
};

/**
 * Calculate SUS for a single response
 */
export const calculateSingleSUS = (response: any): number => {
  const resp = typeof response.responses === 'string' 
    ? JSON.parse(response.responses) 
    : response.responses;
  
  if (!resp) return 0;
  
  const oddSum = (parseInt(resp.q1) + parseInt(resp.q3) + parseInt(resp.q5) + 
                  parseInt(resp.q7) + parseInt(resp.q9) - 5);
  
  const evenSum = (25 - (parseInt(resp.q2) + parseInt(resp.q4) + parseInt(resp.q6) + 
                  parseInt(resp.q8) + parseInt(resp.q10)));
  
  return (oddSum + evenSum) * 2.5;
};

/**
 * Calculate average SUS score
 * @param responses - Survey responses
 * @param testingType - Testing type ('system' or 'prototype')
 * @returns Average SUS score
 */
export const calculateSUS = (responses: any[], testingType: 'prototype' | 'system'): number => {
  if (!responses || responses.length === 0) return 0;
  
  console.log(`calculateSUS - Calculating for ${responses.length} responses, type: ${testingType}`);
  
  if (testingType === 'system') {
    // For system testing, use standard SUS calculation
    let validResponses = 0;
    let totalSUS = 0;
    
    responses.forEach(response => {
      if (validateSUSResponse(response)) {
        const susScore = calculateSingleSUS(response);
        totalSUS += susScore;
        validResponses++;
      }
    });
    
    const result = validResponses > 0 ? +(totalSUS / validResponses).toFixed(1) : 0;
    console.log(`calculateSUS - System testing result: ${result}, valid responses: ${validResponses}`);
    return result;
  } else {
    // For prototype testing, calculate projected SUS based on ease of use and user needs
    const result = +(calculatePrototypeProjectedSUS(responses)).toFixed(1);
    console.log(`calculateSUS - Prototype testing result: ${result}`);
    return result;
  }
};

/**
 * Calculate average value for a specific question across all responses
 * @param responses - Survey responses
 * @param questionKey - Question key in responses
 * @param defaultValue - Default value if no valid responses found
 * @returns Average value for the question
 */
export const calculateAverageForQuestion = (
  responses: any[], 
  questionKey: string, 
  defaultValue: number = 0
): number => {
  if (!responses || responses.length === 0) return defaultValue;
  
  let validResponses = 0;
  let totalValue = 0;
  
  console.log(`calculateAverageForQuestion - Calculating for question: ${questionKey}`);
  
  responses.forEach((response, index) => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (!resp) return;
    
    // Map question keys to database field names
    let dbKey = questionKey;
    if (questionKey === 'Work Efficiency') {
      dbKey = 'work_efficiency';
    } else if (questionKey === 'NPS') {
      dbKey = 'NPS';
    }
    
    // Try the mapped key first
    if (resp[dbKey] !== undefined) {
      const value = parseInt(resp[dbKey]);
      console.log(`calculateAverageForQuestion - Found value for ${questionKey} using key ${dbKey}: ${value}`);
      if (!isNaN(value)) {
        totalValue += value;
        validResponses++;
      }
    } else {
      // Try alternative key formats
      const alternativeKeys = [
        questionKey,
        questionKey.toLowerCase(),
        questionKey.replace(/\s+/g, ''),
        questionKey.replace(/\s+/g, '_'),
        questionKey.replace(/\s+/g, '-'),
        questionKey.toLowerCase().replace(/\s+/g, '_'),
        questionKey.toLowerCase().replace(/\s+/g, '-')
      ];
      
      for (const altKey of alternativeKeys) {
        if (resp[altKey] !== undefined) {
          const value = parseInt(resp[altKey]);
          console.log(`calculateAverageForQuestion - Found value for ${questionKey} using alternative key ${altKey}: ${value}`);
          if (!isNaN(value)) {
            totalValue += value;
            validResponses++;
            break;
          }
        }
      }
    }
  });
  
  const result = validResponses > 0 ? +(totalValue / validResponses).toFixed(1) : defaultValue;
  console.log(`calculateAverageForQuestion - Final result for ${questionKey}: ${result} (${validResponses} valid responses)`);
  
  return result;
};

/**
 * Calculate CSAT index for system testing using new methodology
 * @param responses - System test survey responses
 * @returns CSAT index (0-100)
 */
export const calculateSystemCSAT = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  // Use the new system CSAT calculation
  const result = calculateSystemCSATIndex(responses);
  console.log(`calculateSystemCSAT - Result: ${result}%`);
  
  return result;
};

/**
 * Calculate CSAT index for prototype testing using new methodology
 * @param responses - Prototype test survey responses
 * @returns CSAT index (0-100)
 */
export const calculatePrototypeCSAT = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  // Use the new prototype CSAT calculation
  const result = calculatePrototypeCSATIndex(responses);
  console.log(`calculatePrototypeCSAT - Result: ${result}%`);
  
  return result;
};

/**
 * Calculate Net Promoter Score (NPS) for responses
 * @param responses - Survey responses
 * @param questionKey - Question key for NPS (default: 'NPS')
 * @returns NPS score (-100 to +100)
 */
export const calculateNPS = (responses: any[], questionKey: string = 'NPS'): number => {
  if (!responses || responses.length === 0) return 0;
  
  console.log(`calculateNPS - Processing ${responses.length} responses for question: ${questionKey}`);
  
  let promoters = 0;
  let passives = 0;
  let detractors = 0;
  let validResponses = 0;
  
  responses.forEach(response => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (resp && resp[questionKey] !== undefined) {
      const score = parseInt(resp[questionKey]);
      if (!isNaN(score) && score >= 0 && score <= 10) {
        validResponses++;
        if (score >= 9) {
          promoters++;
        } else if (score >= 7) {
          passives++;
        } else {
          detractors++;
        }
      }
    }
  });
  
  if (validResponses === 0) {
    console.log(`calculateNPS - No valid responses found for ${questionKey}`);
    return 0;
  }
  
  const promoterPercentage = (promoters / validResponses) * 100;
  const detractorPercentage = (detractors / validResponses) * 100;
  const npsScore = +(promoterPercentage - detractorPercentage).toFixed(1);
  
  console.log(`calculateNPS - Promoters: ${promoters}, Passives: ${passives}, Detractors: ${detractors}`);
  console.log(`calculateNPS - Valid responses: ${validResponses}, NPS: ${npsScore}`);
  
  return npsScore;
};
