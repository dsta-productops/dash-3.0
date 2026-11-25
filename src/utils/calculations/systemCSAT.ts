
/**
 * CSAT Index calculation for System Testing using the new methodology:
 * 
 * 1. Convert the SUS value to a 6-point scale (calculation no change)
 * 2. Take the average of the results of the 4 system testing questions (6-point SUS, look and feel, system performance, meet user needs)
 * 3. If the average is 5 out of 6 and above, count as 100%. If the average is below 5 out of 6, count as 0%.
 * 4. If there are more than 1 user in that system test session, take the number of users who scored 5 out of 6 and above, divide by the total number of users.
 */

import { convertSUSTo6PointScale, roundToOneDecimal, safeParseNumber } from './helpers';

/**
 * Calculate CSAT Index for system testing using the new methodology
 * 
 * @param responses - Array of survey responses
 * @returns CSAT index as a percentage (0-100)
 */
export const calculateSystemCSATIndex = (responses: any[]): number => {
  if (!responses || responses.length === 0) return 0;
  
  let usersWithHighCSAT = 0;
  const totalUsers = responses.length;
  
  console.log(`Calculating System CSAT Index for ${responses.length} responses using new methodology`);
  
  responses.forEach((response, index) => {
    const resp = typeof response.responses === 'string' 
      ? JSON.parse(response.responses) 
      : response.responses;
    
    if (!resp) return;
    
    let componentCount = 0;
    let componentSum = 0;
    
    // Component 1: SUS converted to 6-point scale
    if (resp.q1 && resp.q2 && resp.q3 && resp.q4 && resp.q5 && 
        resp.q6 && resp.q7 && resp.q8 && resp.q9 && resp.q10) {
      
      // Calculate SUS score
      const oddSum = 
        safeParseNumber(resp.q1) + 
        safeParseNumber(resp.q3) + 
        safeParseNumber(resp.q5) + 
        safeParseNumber(resp.q7) + 
        safeParseNumber(resp.q9) - 5;
        
      const evenSum = 
        25 - (safeParseNumber(resp.q2) + 
        safeParseNumber(resp.q4) + 
        safeParseNumber(resp.q6) + 
        safeParseNumber(resp.q8) + 
        safeParseNumber(resp.q10));
        
      const susScore = (oddSum + evenSum) * 2.5;
      
      // Convert SUS to 6-point scale: (SUS * 5 / 100) + 1
      const susOn6PointScale = convertSUSTo6PointScale(susScore);
      
      componentSum += susOn6PointScale;
      componentCount++;
      
      console.log(`Response ${index}: SUS=${susScore.toFixed(1)}, SUS on 6-point scale=${susOn6PointScale.toFixed(1)}`);
    }
    
    // Component 2: Look and Feel
    if (resp.lookAndFeel !== undefined) {
      const lookAndFeel = safeParseNumber(resp.lookAndFeel);
      if (!isNaN(lookAndFeel)) {
        componentSum += lookAndFeel;
        componentCount++;
        console.log(`Response ${index}: Look and Feel=${lookAndFeel}`);
      }
    }
    
    // Component 3: Performance
    if (resp.performance !== undefined) {
      const performance = safeParseNumber(resp.performance);
      if (!isNaN(performance)) {
        componentSum += performance;
        componentCount++;
        console.log(`Response ${index}: Performance=${performance}`);
      }
    }
    
    // Component 4: User Needs
    if (resp.needs !== undefined) {
      const needs = safeParseNumber(resp.needs);
      if (!isNaN(needs)) {
        componentSum += needs;
        componentCount++;
        console.log(`Response ${index}: User Needs=${needs}`);
      }
    }
    
    // Calculate average for this user
    if (componentCount === 4) {
      const average = componentSum / componentCount;
      console.log(`Response ${index}: Average of 4 components=${average.toFixed(2)}`);
      
      // If average is 5 out of 6 and above, count as high CSAT for this user
      if (average >= 5) {
        usersWithHighCSAT++;
        console.log(`Response ${index}: User has high CSAT (average >= 5)`);
      }
    }
  });
  
  // Calculate CSAT index as percentage of users with high CSAT
  const csatIndex = totalUsers > 0 ? (usersWithHighCSAT / totalUsers) * 100 : 0;
  
  console.log(`CSAT Index calculation summary:
    Users with high CSAT (>=5/6 average): ${usersWithHighCSAT}
    Total users: ${totalUsers}
    CSAT Index: ${csatIndex}%
  `);
  
  return roundToOneDecimal(csatIndex);
};
