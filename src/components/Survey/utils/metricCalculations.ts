
/**
 * Main metrics calculation exports
 * 
 * This file re-exports all metric calculation functions from various modules
 * for backward compatibility with existing code
 */

// Re-export all functions from individual modules
export { getTotalUsers, validateLookAndFeelResponse, validateSUSResponse, calculateSingleSUS, calculateNPS } from './metricUtils';
export { calculateSUS } from './susCalculations';
export { 
  calculateCSAT, 
  formatCSATAsPercentage, 
  calculateCSATForDisplay,
  parseCSATPercentage,
  convertSUSTo6PointScale,
  roundToOneDecimal
} from '@/utils/csatCalculations';
export { processChartData } from './chartDataProcessing';
