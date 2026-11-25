
/**
 * Date utilities for the overall stats
 */

import { fiscalYears } from '@/lib/data';

/**
 * Gets the start and end date for a selected year and quarter
 */
export const getDateRangeForPeriod = (
  yearId: string,
  quarterId: string | null
): { startDate: string; endDate: string } => {
  console.log(`getDateRangeForPeriod called with yearId: ${yearId}, quarterId: ${quarterId}`);
  
  // Find the fiscal year in our data
  const fiscalYear = fiscalYears.find(fy => fy.id.toLowerCase() === yearId.toLowerCase());
  
  if (!fiscalYear) {
    console.error(`Fiscal year not found: ${yearId}`);
    // Return current fiscal year as fallback
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth();
    const fallbackFiscalYear = currentMonth < 3 ? currentYear : currentYear + 1;
    
    return {
      startDate: `${fallbackFiscalYear - 1}-04-01`,
      endDate: `${fallbackFiscalYear}-03-31`
    };
  }

  // If a quarter is selected, filter by quarter
  if (quarterId) {
    const quarter = fiscalYear.quarters.find(q => q.id === quarterId);
    if (quarter) {
      console.log(`Date range calculated: ${quarter.startDate} to ${quarter.endDate} for ${yearId} ${quarter.name}`);
      return {
        startDate: quarter.startDate,
        endDate: quarter.endDate
      };
    }
  }

  // If no quarter is selected, use the whole fiscal year
  console.log(`Date range calculated: ${fiscalYear.startDate} to ${fiscalYear.endDate} for ${yearId} all quarters`);
  return {
    startDate: fiscalYear.startDate,
    endDate: fiscalYear.endDate
  };
};
