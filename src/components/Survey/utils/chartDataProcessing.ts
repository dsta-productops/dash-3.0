
/**
 * Chart data processing functionality
 */

import { validateLookAndFeelResponse, validateSUSResponse, getQuestionLabel } from './metricUtils';

// Process chart data for visualization
export const processChartData = (results: any[], testingType: "prototype" | "system"): any[] => {
  const questions = testingType === 'prototype' 
    ? ['needs', 'easeOfUse', 'lookAndFeel', 'csat'] 
    : ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'lookAndFeel', 'performance', 'needs', 'csat'];

  return questions.map(q => {
    const ratings: Record<string, number> = {};
    
    results.forEach(result => {
      let rating = result.responses[q];
      
      // Apply appropriate validation based on question type
      if (q === 'lookAndFeel' || q === 'performance' || q === 'needs' || q === 'csat') {
        rating = validateLookAndFeelResponse(rating);
      } else if (q.startsWith('q')) {
        // SUS questions are 1-5
        rating = validateSUSResponse(rating);
      }
      
      if (rating && rating !== '0') {
        ratings[rating] = (ratings[rating] || 0) + 1;
      }
    });
    
    let sum = 0;
    let count = 0;
    Object.entries(ratings).forEach(([rating, value]) => {
      sum += parseInt(rating) * value;
      count += value;
    });
    
    const average = count > 0 ? (sum / count).toFixed(2) : 'N/A';
    
    let label = getQuestionLabel(q);
    
    return {
      question: label,
      questionKey: q,
      average: average !== 'N/A' ? parseFloat(average) : 0,
      responses: count,
      distribution: ratings
    };
  });
};
