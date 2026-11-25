
/**
 * Common utility functions for metric calculations
 */

// Validate SUS response to 1-5 range
export const validateSUSResponse = (value: string | number | undefined): string => {
  if (!value) return '0';
  
  const num = typeof value === 'string' ? parseInt(value) : value;
  if (isNaN(num)) return '0';
  
  // Constrain to 1-5 range for SUS questions
  return Math.max(1, Math.min(5, num)).toString();
};

// Validate lookAndFeel and performance response to 1-6 range
export const validateLookAndFeelResponse = (value: string | number | undefined): string => {
  if (!value) return '0';
  
  const num = typeof value === 'string' ? parseInt(value) : value;
  if (isNaN(num)) return '0';
  
  // Constrain to 1-6 range for lookAndFeel and performance
  return Math.max(1, Math.min(6, num)).toString();
};

// Calculate total users (responses count)
export const getTotalUsers = (results: any[]): number | string => {
  return results.length > 0 ? results.length : '-';
};

// Map question keys to human-readable labels
export const getQuestionLabel = (questionKey: string): string => {
  const labelMap: Record<string, string> = {
    'needs': 'Meet User Needs',
    'easeOfUse': 'Ease of Use',
    'lookAndFeel': 'Look and Feel',
    'performance': 'System Performance',
    'q1': 'Q1',
    'q2': 'Q2',
    'q3': 'Q3',
    'q4': 'Q4',
    'q5': 'Q5',
    'q6': 'Q6',
    'q7': 'Q7',
    'q8': 'Q8',
    'q9': 'Q9',
    'q10': 'Q10',
    'csat': 'CSAT'
  };
  
  return labelMap[questionKey] || questionKey;
};

// Helper function to safely get a value from responses object
export const safeGetResponseValue = (responses: any, key: string): number | null => {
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
  
  // Make sure the response object exists
  if (!responseObj) return null;
  
  const value = responseObj[key];
  if (value !== undefined && !isNaN(parseInt(value))) {
    return parseInt(value);
  }
  return null;
};

// Helper function to calculate SUS for a single response
export const calculateSingleSUS = (responses: any): number => {
  // Check if responses is defined
  if (!responses) return 0;
  
  // Ensure all SUS responses are within 1-5 range
  const validatedResponses = {
    q1: validateSUSResponse(responses.q1),
    q2: validateSUSResponse(responses.q2),
    q3: validateSUSResponse(responses.q3),
    q4: validateSUSResponse(responses.q4),
    q5: validateSUSResponse(responses.q5),
    q6: validateSUSResponse(responses.q6),
    q7: validateSUSResponse(responses.q7),
    q8: validateSUSResponse(responses.q8),
    q9: validateSUSResponse(responses.q9),
    q10: validateSUSResponse(responses.q10),
  };
  
  // Check if any of the responses is missing
  const hasAllResponses = Object.values(validatedResponses).every(value => value !== '0');
  if (!hasAllResponses) return 0;
  
  const oddSum = 
    parseInt(validatedResponses.q1 || '0') + 
    parseInt(validatedResponses.q3 || '0') + 
    parseInt(validatedResponses.q5 || '0') + 
    parseInt(validatedResponses.q7 || '0') + 
    parseInt(validatedResponses.q9 || '0');
  
  const x = oddSum - 5;
  
  const evenSum = 
    parseInt(validatedResponses.q2 || '0') + 
    parseInt(validatedResponses.q4 || '0') + 
    parseInt(validatedResponses.q6 || '0') + 
    parseInt(validatedResponses.q8 || '0') + 
    parseInt(validatedResponses.q10 || '0');
  
  const y = 25 - evenSum;
  
  return (x + y) * 2.5;
};

/**
 * Calculate Net Promoter Score (NPS) from responses
 * NPS = (% of Promoters) - (% of Detractors)
 * 
 * @param responses Array of response objects
 * @param questionKey The key for the NPS question (e.g., 'NPS', 'recommend')
 * @returns NPS score from -100 to +100
 */
export const calculateNPS = (responses: any[], questionKey: string = 'NPS'): number => {
  if (!responses || responses.length === 0) return 0;
  
  let promoters = 0;
  let passives = 0;
  let detractors = 0;
  let validResponses = 0;
  
  responses.forEach(response => {
    const score = safeGetResponseValue(response.responses, questionKey);
    
    if (score !== null && score >= 0 && score <= 10) {
      validResponses++;
      
      if (score >= 9) {
        promoters++;
      } else if (score >= 7) {
        passives++;
      } else {
        detractors++;
      }
    }
  });
  
  if (validResponses === 0) return 0;
  
  const promoterPercentage = (promoters / validResponses) * 100;
  const detractorPercentage = (detractors / validResponses) * 100;
  
  return Math.round(promoterPercentage - detractorPercentage);
};
