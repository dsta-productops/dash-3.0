
import { FiscalYear } from '../types';

const START_YEAR = 2022;

function generateFiscalYear(year: number): FiscalYear {
  return {
    id: `fy${year}`,
    name: `FY ${year}`,
    startDate: `${year}-04-01`,
    endDate: `${year + 1}-03-31`,
    quarters: [
      { id: `q1-${year}`, name: 'Q1', startDate: `${year}-04-01`, endDate: `${year}-06-30` },
      { id: `q2-${year}`, name: 'Q2', startDate: `${year}-07-01`, endDate: `${year}-09-30` },
      { id: `q3-${year}`, name: 'Q3', startDate: `${year}-10-01`, endDate: `${year}-12-31` },
      { id: `q4-${year}`, name: 'Q4', startDate: `${year + 1}-01-01`, endDate: `${year + 1}-03-31` },
    ],
  };
}

function generateFiscalYears(): FiscalYear[] {
  const now = new Date();
  const currentMonth = now.getMonth(); // 0-indexed: March=2, April=3
  const currentYear = now.getFullYear();
  const latestFY = currentMonth >= 3 ? currentYear : currentYear - 1;

  const years: FiscalYear[] = [];
  for (let y = latestFY; y >= START_YEAR; y--) {
    years.push(generateFiscalYear(y));
  }

  years.push({
    id: 'all-time',
    name: 'All Time',
    startDate: `${START_YEAR}-04-01`,
    endDate: `${latestFY + 1}-03-31`,
    quarters: [],
  });

  return years;
}

export const fiscalYears: FiscalYear[] = generateFiscalYears();
