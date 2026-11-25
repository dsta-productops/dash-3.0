
/**
 * Types for overall stats data and calculations
 */

export interface OverallStats {
  totalProjects: number;
  totalTests: number;
  totalUsers: number;
  avgCSAT: number;
  avgSUS: number;
  isLoading: boolean;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}
