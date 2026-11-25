
/**
 * Prototype testing metrics calculation functions
 */

import { roundToOneDecimal } from './helpers';

/**
 * Calculate projected SUS score for prototype testing
 * Formula: ((Needs + EaseOfUse) / 2 - 1) * 20
 */
export const calculatePrototypeProjectedSUS = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  let totalSUS = 0;
  let validResponses = 0;
  
  responses.forEach(response => {
    const r = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (!r) return;
    
    const needs = parseInt(r.needs);
    const easeOfUse = parseInt(r.easeOfUse);
    
    if (!isNaN(needs) && !isNaN(easeOfUse)) {
      // Calculate projected SUS using the formula
      const average = (needs + easeOfUse) / 2;
      const projectedSUS = (average - 1) * 20;
      
      totalSUS += projectedSUS;
      validResponses++;
    }
  });
  
  return validResponses > 0 ? roundToOneDecimal(totalSUS / validResponses) : 0;
};

/**
 * Calculate CSAT index for prototype testing using the new methodology:
 * 1. Take the average of the results of the 3 prototype testing questions (user needs, ease of use, look and feel)
 * 2. If the average is 5 out of 6 and above, count as 100%. If the average is below 5 out of 6, count as 0%.
 * 3. If there are more than 1 user in that prototype test session, take the number of users who scored 5 out of 6 and above, divide by the total number of users.
 */
export const calculatePrototypeCSATIndex = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  let usersWithHighCSAT = 0;
  const totalUsers = responses.length;
  
  responses.forEach(response => {
    const r = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (!r) return;
    
    // Get the three components for this user
    const lookAndFeel = parseInt(r.lookAndFeel);
    const easeOfUse = parseInt(r.easeOfUse);
    const needs = parseInt(r.needs);
    
    // Check if all three components are valid
    if (!isNaN(lookAndFeel) && !isNaN(easeOfUse) && !isNaN(needs)) {
      // Calculate the average of the 3 questions
      const average = (lookAndFeel + easeOfUse + needs) / 3;
      
      // If average is 5 out of 6 and above, count as 100% for this user
      if (average >= 5) {
        usersWithHighCSAT++;
      }
    }
  });
  
  // Calculate CSAT Index as percentage of users who scored 5/6 and above
  const csatIndex = totalUsers > 0 ? (usersWithHighCSAT / totalUsers) * 100 : 0;
  return roundToOneDecimal(csatIndex);
};
