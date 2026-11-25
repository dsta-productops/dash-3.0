
/**
 * CSAT index calculation functions
 */

import { validateLookAndFeelResponse, validateSUSResponse, calculateSingleSUS } from './metricUtils';
import { 
  calculateCSAT,
  calculateCSATForDisplay, 
  formatCSATAsPercentage, 
  convertSUSTo6PointScale,
  roundToOneDecimal,
  parseCSATPercentage
} from '@/utils/csatCalculations';

// Re-export everything from main utils for consistency
export { 
  convertSUSTo6PointScale, 
  formatCSATAsPercentage, 
  calculateCSATForDisplay, 
  calculateCSAT,
  roundToOneDecimal,
  parseCSATPercentage
};
