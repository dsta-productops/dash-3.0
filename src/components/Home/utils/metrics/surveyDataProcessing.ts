
import { processPrototypeTestingSurvey, processSystemTestingSurvey, processNonDigitalTestingSurvey, processCustomMetrics } from "./chaptersMetricsCalculation";

/**
 * Process survey data to calculate metrics
 */
export const processSurveyData = (
  surveysData: any[], 
  chapterStatsMap: Map<string, any>, 
  surveyToLatestResponse: Map<string, string>,
  surveyToMetrics: Map<string, any>,
  responsesData: any[]
) => {
  if (!surveysData) return;
  
  // First, process regular surveys
  surveysData.forEach(survey => {
    const chapterStats = chapterStatsMap.get(survey.chapter_id);
    
    if (chapterStats) {
      const actualTestDate = surveyToLatestResponse.get(survey.id) || survey.created_at;
      
      // Update last tested date if this survey is more recent
      if (!chapterStats.lastTestedDate || 
          new Date(actualTestDate) > new Date(chapterStats.lastTestedDate)) {
        chapterStats.lastTestedDate = actualTestDate;
      }
      
      chapterStats.projectIds.add(survey.project_id);
      chapterStats.testCount += 1;
      
      const surveyResponses = responsesData?.filter(r => r.survey_id === survey.id) || [];
      chapterStats.userCount += surveyResponses.length;
      
      const metric = surveyToMetrics.get(survey.id);
      const testingType = survey.testing_type.toLowerCase();
      
      // Process system testing surveys
      if (testingType === 'system') {
        processSystemTestingSurvey(chapterStats, metric, surveyResponses);
      } 
      // Process prototype testing surveys
      else if (testingType === 'prototype') {
        processPrototypeTestingSurvey(chapterStats, metric, surveyResponses);
      }
      // Process non-digital testing surveys
      else if (testingType === 'non-digital') {
        processNonDigitalTestingSurvey(chapterStats, metric, surveyResponses);
      }
    }
  });
  
  // Then, check for manual metrics (from Excel uploads)
  const processedChapterIds = new Set([...chapterStatsMap.keys()]);
  
  // Process custom metrics for all chapters
  for (const chapterId of processedChapterIds) {
    const chapterStats = chapterStatsMap.get(chapterId);
    if (!chapterStats) continue;
    
    // Process custom metrics for this chapter
    processCustomMetrics(chapterId, chapterStats);
  }
};
