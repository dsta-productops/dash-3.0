
// Import the functions from utils instead of redefining them
import { calculateCSAT, formatCSATAsPercentage } from '@/utils/csatCalculations';

export const calculateChapterMetrics = async (chapterId: string, surveys: any[], responses: any[]): Promise<{ systemCSAT: string; prototypeCSAT: string }> => {
  let systemTotalRatings = 0;
  let systemHighRatings = 0;
  let prototypeTotalRatings = 0;
  let prototypeHighRatings = 0;

  const systemSurveys = surveys.filter(survey => survey.chapter_id === chapterId && survey.testing_type === 'system');
  const prototypeSurveys = surveys.filter(survey => survey.chapter_id === chapterId && survey.testing_type === 'prototype');

  let systemResponses = [];
  if (systemSurveys.length > 0) {
    const systemSurveyIds = systemSurveys.map(survey => survey.id);
    systemResponses = responses.filter(response => systemSurveyIds.includes(response.survey_id));
  }

  let prototypeResponses = [];
  if (prototypeSurveys.length > 0) {
    const prototypeSurveyIds = prototypeSurveys.map(survey => survey.id);
    prototypeResponses = responses.filter(response => prototypeSurveyIds.includes(response.survey_id));
  }

  // When using calculateCSAT, make sure to match the signature:
  const systemCSATValue = systemResponses.length > 0 ? calculateCSAT(systemResponses, 'system') : 0;
  const formattedSystemCSAT = formatCSATAsPercentage(systemCSATValue);

  const prototypeCSATValue = prototypeResponses.length > 0 ? calculateCSAT(prototypeResponses, 'prototype') : 0;
  const formattedPrototypeCSAT = formatCSATAsPercentage(prototypeCSATValue);

  return {
    systemCSAT: formattedSystemCSAT,
    prototypeCSAT: formattedPrototypeCSAT,
  };
};
