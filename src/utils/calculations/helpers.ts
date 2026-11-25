
/**
 * Utility functions for calculations
 */

/**
 * Converts a SUS score (0-100) to a 6-point scale
 * Formula: (SUS * 5 / 100) + 1
 */
export const convertSUSTo6PointScale = (susScore: number): number => {
  if (isNaN(susScore) || susScore === null) return 0;
  return (susScore * 5 / 100) + 1;
};

/**
 * Groups responses by their survey ID
 * Returns a Map where the keys are survey IDs and the values are arrays of responses
 */
export const groupResponsesBySurvey = (responses: any[]): Map<string, any[]> => {
  if (!responses || !Array.isArray(responses)) return new Map();
  
  const surveyResponses = new Map<string, any[]>();
  
  responses.forEach(response => {
    if (!response || !response.survey_id) return;
    
    const surveyId = response.survey_id;
    if (!surveyResponses.has(surveyId)) {
      surveyResponses.set(surveyId, []);
    }
    surveyResponses.get(surveyId)?.push(response);
  });
  
  return surveyResponses;
};

/**
 * Safely extracts a response value, handling both JSON strings and objects
 */
export const getResponseValue = (responses: Record<string, any>, key: string): number => {
  if (!responses) return 0;
  
  let obj = responses;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch {
      return 0;
    }
  }
  
  const value = obj[key];
  if (value !== undefined && !isNaN(parseInt(value))) {
    return parseInt(value);
  }
  return 0;
};

/**
 * Rounds a number to one decimal place
 */
export const roundToOneDecimal = (value: number): number => {
  if (isNaN(value) || value === null) return 0;
  return Math.round(value * 10) / 10;
};

/**
 * Safely parses a number with fallback to default value
 */
export const safeParseNumber = (value: any, defaultValue: number = 0): number => {
  if (value === null || value === undefined || value === '') return defaultValue;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
};
