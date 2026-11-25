
/**
 * CSAT index calculation functions
 */

import { calculatePrototypeCSATIndex } from './calculations/prototypeCSAT';
import { calculateSystemCSATIndex } from './calculations/systemCSAT';

/**
 * Converts SUS score to a 6-point scale
 * @param susScore SUS score (0-100)
 * @returns Equivalent score on a 6-point scale (1-6)
 */
export const convertSUSTo6PointScale = (susScore: number): number => {
  // Normalize SUS score to a scale of 1-6
  const normalizedScore = (susScore / 20) + 1;
  
  // Ensure the score is within the range of 1 to 6
  return Math.max(1, Math.min(6, normalizedScore));
};

/**
 * Formats CSAT value as a percentage string
 * @param csatValue CSAT value (0-100)
 * @returns CSAT value formatted as a percentage string
 */
export const formatCSATAsPercentage = (csatValue: number): string => {
  return `${csatValue}%`;
};

/**
 * Parses CSAT percentage string to number
 * @param csatPercentage CSAT percentage string
 * @returns CSAT value as a number
 */
export const parseCSATPercentage = (csatPercentage: string): number => {
  const parsedValue = parseFloat(csatPercentage);
  return isNaN(parsedValue) ? 0 : parsedValue;
};

/**
 * Calculate CSAT for display purposes
 * @param csatValue CSAT value (0-100)
 * @returns CSAT value for display
 */
export const calculateCSATForDisplay = (csatValue: number): string => {
  return `${csatValue}%`;
};

/**
 * Rounds a number to one decimal place
 * @param num Number to round
 * @returns Rounded number
 */
export const roundToOneDecimal = (num: number): number => {
  return Math.round(num * 10) / 10;
};

/**
 * Calculate CSAT based on testing type and responses using the new methodology
 * @param responses Survey responses array
 * @param testingType Testing type ('prototype' or 'system')
 * @returns CSAT value (0-100 for percentage)
 */
export const calculateCSAT = (responses: any[], testingType: 'prototype' | 'system'): number => {
  if (!responses || responses.length === 0) return 0;
  
  if (testingType === 'prototype') {
    // Use the new prototype CSAT calculation
    return calculatePrototypeCSATIndex(responses);
  } else {
    // Use the new system CSAT calculation
    return calculateSystemCSATIndex(responses);
  }
};
