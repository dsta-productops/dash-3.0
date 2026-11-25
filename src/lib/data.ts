
// Re-export data and utility functions from their respective files
import { chapters } from './data/chapters';
import { fiscalYears } from './data/fiscalYears';
import { 
  getRecentTests, 
  getTotalTestsCount, 
  getTotalTestUsersCount, 
  getAverageCSATIndex, 
  getChapterStats 
} from './utils/metrics';

export { 
  chapters, 
  fiscalYears, 
  getRecentTests, 
  getTotalTestsCount, 
  getTotalTestUsersCount, 
  getAverageCSATIndex, 
  getChapterStats 
};
