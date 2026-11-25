// @ts-nocheck
// Helper functions for CSAT and SUS calculations
import { ChapterStats } from '@/lib/types';
import { supabase } from '@/integrations/supabase/client';
import { differenceInDays } from 'date-fns';

/**
 * Initializes a map to store statistics for each chapter.
 * @param chaptersData Array of chapters.
 * @returns Map with chapter IDs as keys and initialized stats objects as values.
 */
export const initializeChapterStatsMap = (chaptersData) => {
  const chapterStatsMap = new Map();
  
  chaptersData.forEach(chapter => {
    chapterStatsMap.set(chapter.id, {
      lastTestedDate: null,
      projectIds: new Set(),
      testCount: 0,
      userCount: 0,
      
      // SUS scores and weights for weighted average calculation
      protoSUSValues: [],
      protoSUSWeights: [],
      systemSUSValues: [],
      systemSUSWeights: [],
      
      // For CSAT index calculation
      protoHighRatings: 0,
      protoTotalRatings: 0,
      systemHighRatings: 0,
      systemTotalRatings: 0,
      
      // Count of surveys by type
      protoSurveyCount: 0,
      systemSurveyCount: 0,
      
      // Count of users by type
      protoUserCount: 0,
      systemUserCount: 0,
      
      // CSAT score accumulation
      protoCSATScoreTotal: 0,
      protoCSATScoreCount: 0,
      systemCSATScoreTotal: 0,
      systemCSATScoreCount: 0,
      
      // Non-digital CSAT score accumulation
      nonDigitalCSATScoreTotal: 0,
      nonDigitalCSATScoreCount: 0,
      nonDigitalSurveyCount: 0,
      nonDigitalUserCount: 0
    });
  });
  
  return chapterStatsMap;
};

/**
 * Creates final chapter objects with processed statistics.
 * @param chaptersData Array of chapters.
 * @param chapterStatsMap Map with chapter statistics.
 * @param memberCounts Array with member counts for each chapter.
 * @param projectsData Array of projects data.
 * @returns Array of chapter objects with complete statistics.
 */
export const createFinalChapterObjects = (
  chaptersData,
  chapterStatsMap,
  memberCounts,
  projectsData
) => {
  return chaptersData.map(chapter => {
    const stats = chapterStatsMap.get(chapter.id) || {
      lastTestedDate: null,
      projectIds: new Set(),
      testCount: 0,
      userCount: 0,
      protoSUSValues: [],
      protoSUSWeights: [],
      systemSUSValues: [],
      systemSUSWeights: [],
      protoHighRatings: 0,
      protoTotalRatings: 0,
      systemHighRatings: 0,
      systemTotalRatings: 0,
      protoSurveyCount: 0,
      systemSurveyCount: 0,
      protoUserCount: 0,
      systemUserCount: 0,
      protoCSATScoreTotal: 0,
      protoCSATScoreCount: 0,
      systemCSATScoreTotal: 0,
      systemCSATScoreCount: 0,
      nonDigitalCSATScoreTotal: 0,
      nonDigitalCSATScoreCount: 0,
      nonDigitalSurveyCount: 0,
      nonDigitalUserCount: 0
    };
    
    console.log(`Debug for ${chapter.name}:`);
    console.log(`- Prototype SUS values:`, stats.protoSUSValues);
    console.log(`- Prototype SUS weights:`, stats.protoSUSWeights);
    
    // Calculate weighted average SUS score for prototype and system testing
    const calculateWeightedAverage = (values, weights) => {
      if (!values || values.length === 0) return 0;
      
      console.log(`Calculating weighted average for ${chapter.name}:`);
      console.log(`- Values:`, values);
      console.log(`- Weights:`, weights);
      
      let sum = 0;
      let weightSum = 0;
      for (let i = 0; i < values.length; i++) {
        sum += values[i] * (weights[i] || 1);
        weightSum += (weights[i] || 1);
        console.log(`- Step ${i}: value=${values[i]}, weight=${weights[i] || 1}, sum=${sum}, weightSum=${weightSum}`);
      }
      
      const average = weightSum > 0 ? sum / weightSum : 0;
      console.log(`- Final average:`, average);
      return average;
    };
    
    // Calculate CSAT index as a percentage
    const calculateCsatIndex = (highRatings, totalRatings) => {
      if (!totalRatings || totalRatings === 0) return 0;
      return (highRatings / totalRatings) * 100;
    };
    
    // Prototype testing metrics
    const prototypeSUS = calculateWeightedAverage(stats.protoSUSValues, stats.protoSUSWeights);
    const prototypeCSAT = calculateCsatIndex(stats.protoHighRatings, stats.protoTotalRatings);
    
    // System testing metrics
    const systemSUS = calculateWeightedAverage(stats.systemSUSValues, stats.systemSUSWeights);
    const systemCSAT = calculateCsatIndex(stats.systemHighRatings, stats.systemTotalRatings);
    
    // Overall metrics (combined from both types)
    const avgSUS = stats.protoSUSValues.length > 0 || stats.systemSUSValues.length > 0 
      ? (prototypeSUS * (stats.protoSurveyCount || 0) + systemSUS * (stats.systemSurveyCount || 0)) / 
        Math.max(1, (stats.protoSurveyCount || 0) + (stats.systemSurveyCount || 0))
      : 0;
    
    const totalRatings = (stats.protoTotalRatings || 0) + (stats.systemTotalRatings || 0);
    const highRatings = (stats.protoHighRatings || 0) + (stats.systemHighRatings || 0);
    const csatIndex = totalRatings > 0 ? (highRatings / totalRatings) * 100 : 0;
    
    // Find relevant projects for this chapter
    const chapterProjects = projectsData
      .filter(project => project.chapter_id === chapter.id && !project.is_archived)
      .map(project => ({
        id: project.id,
        name: project.name,
        chapterId: project.chapter_id,
        metrics: {
          sus: [],
          easeOfUse: [],
          lookAndFeel: [],
          userNeeds: [],
          nps: []
        },
        lastTested: null,
        isArchived: project.is_archived || false
      }));
    
    // Get member count for this chapter
    const memberCount = memberCounts.find(item => item.chapter === chapter.name)?.count || 0;
    
    // Calculate days since last test
    let daysSinceLastTest = null;
    if (stats.lastTestedDate) {
      daysSinceLastTest = differenceInDays(new Date(), new Date(stats.lastTestedDate));
    }
    
    // Return complete chapter object with stats
    return {
      id: chapter.id,
      name: chapter.name,
      projects: chapterProjects,
      stats: {
        testCount: stats.testCount,
        userCount: stats.userCount,
        csatIndex: parseFloat(csatIndex.toFixed(1)),
        avgSUS: parseFloat(avgSUS.toFixed(1)),
        prototypeSUS: parseFloat(prototypeSUS.toFixed(1)),
        systemSUS: parseFloat(systemSUS.toFixed(1)),
        prototypeCSAT: parseFloat(prototypeCSAT.toFixed(1)),
        systemCSAT: parseFloat(systemCSAT.toFixed(1)),
        prototypeCSATScore: stats.protoCSATScoreCount > 0 ? parseFloat(((stats.protoCSATScoreTotal / stats.protoCSATScoreCount) * 100).toFixed(1)) : 0,
        systemCSATScore: stats.systemCSATScoreCount > 0 ? parseFloat(((stats.systemCSATScoreTotal / stats.systemCSATScoreCount) * 100).toFixed(1)) : 0,
        nonDigitalCSATScore: stats.nonDigitalCSATScoreCount > 0 ? parseFloat(((stats.nonDigitalCSATScoreTotal / stats.nonDigitalCSATScoreCount) * 100).toFixed(1)) : 0
      },
      teamMembers: memberCount,
      lastTested: stats.lastTestedDate,
      daysSinceLastTest
    };
  });
};

/**
 * Calculates the average SUS score from an array of SUS scores.
 * @param susScores An array of SUS scores.
 * @returns The average SUS score, or 0 if the array is empty.
 */
export const calculateAverageSUS = (susScores: number[]): number => {
  if (!susScores || susScores.length === 0) {
    return 0;
  }
  const sum = susScores.reduce((acc, score) => acc + score, 0);
  return sum / susScores.length;
};

/**
 * Calculates the average CSAT score from an array of CSAT scores.
 * @param csatScores An array of CSAT scores.
 * @returns The average CSAT score, or 0 if the array is empty.
 */
export const calculateAverageCSAT = (csatScores: number[]): number => {
  if (!csatScores || csatScores.length === 0) {
    return 0;
  }
  const sum = csatScores.reduce((acc, score) => acc + score, 0);
  return sum / csatScores.length;
};

/**
 * Calculates the median value of an array of numbers.
 * @param numbers An array of numbers.
 * @returns The median value.
 */
export const calculateMedian = (numbers: number[]): number => {
  if (!numbers || numbers.length === 0) {
    return 0;
  }

  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * Calculates the standard deviation of an array of numbers.
 * @param numbers An array of numbers.
 * @returns The standard deviation.
 */
export const calculateStandardDeviation = (numbers: number[]): number => {
  if (!numbers || numbers.length === 0) {
    return 0;
  }

  const avg = numbers.reduce((acc, num) => acc + num, 0) / numbers.length;
  const squareDiffs = numbers.map(num => Math.pow(num - avg, 2));
  const avgSquareDiff = squareDiffs.reduce((acc, squareDiff) => acc + squareDiff, 0) / numbers.length;

  return Math.sqrt(avgSquareDiff);
};

/**
 * Calculates the Net Promoter Score (NPS) from an array of scores.
 * @param scores An array of scores.
 * @returns The NPS score.
 */
export const calculateNPS = (scores: number[]): number => {
  if (!scores || scores.length === 0) {
    return 0;
  }

  const detractors = scores.filter(score => score >= 0 && score <= 6).length;
  const passives = scores.filter(score => score >= 7 && score <= 8).length;
  const promoters = scores.filter(score => score >= 9 && score <= 10).length;

  const totalResponses = scores.length;

  const nps = ((promoters / totalResponses) - (detractors / totalResponses)) * 100;
  return nps;
};

/**
 * Calculates the Customer Effort Score (CES) from an array of scores.
 * @param scores An array of scores.
 * @returns The CES score.
 */
export const calculateCES = (scores: number[]): number => {
  if (!scores || scores.length === 0) {
    return 0;
  }

  const sum = scores.reduce((acc, score) => acc + score, 0);
  return sum / scores.length;
};

/**
 * Calculates the System Usability Scale (SUS) score from an array of answers.
 * @param answers An array of answers.
 * @returns The SUS score.
 */
export const calculateSUSScore = (answers: number[]): number => {
  if (!answers || answers.length !== 10) {
    return 0;
  }

  let score = 0;
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) {
      score += answers[i] - 1;
    } else {
      score += 5 - answers[i];
    }
  }

  return score * 2.5;
};

/**
 * Calculates the average time to complete a task from an array of start and end times.
 * @param startTimes An array of start times.
 * @param endTimes An array of end times.
 * @returns The average time to complete a task.
 */
export const calculateAverageTimeToCompleteTask = (startTimes: Date[], endTimes: Date[]): number => {
  if (!startTimes || !endTimes || startTimes.length !== endTimes.length || startTimes.length === 0) {
    return 0;
  }

  let totalTime = 0;
  for (let i = 0; i < startTimes.length; i++) {
    totalTime += endTimes[i].getTime() - startTimes[i].getTime();
  }

  return totalTime / startTimes.length;
};

/**
 * Calculates the task success rate from an array of task completion statuses.
 * @param taskCompletionStatuses An array of task completion statuses.
 * @returns The task success rate.
 */
export const calculateTaskSuccessRate = (taskCompletionStatuses: boolean[]): number => {
  if (!taskCompletionStatuses || taskCompletionStatuses.length === 0) {
    return 0;
  }

  const successfulTasks = taskCompletionStatuses.filter(status => status).length;
  return successfulTasks / taskCompletionStatuses.length;
};

/**
 * Calculates the error rate from an array of error counts.
 * @param errorCounts An array of error counts.
 * @returns The error rate.
 */
export const calculateErrorRate = (errorCounts: number[]): number => {
  if (!errorCounts || errorCounts.length === 0) {
    return 0;
  }

  const totalErrors = errorCounts.reduce((acc, count) => acc + count, 0);
  return totalErrors / errorCounts.length;
};

/**
 * Calculates the number of unique users from an array of user IDs.
 * @param userIds An array of user IDs.
 * @returns The number of unique users.
 */
export const calculateNumberOfUniqueUsers = (userIds: string[]): number => {
  if (!userIds || userIds.length === 0) {
    return 0;
  }

  const uniqueUsers = new Set(userIds);
  return uniqueUsers.size;
};

/**
 * Calculates the abandonment rate from an array of abandonment statuses.
 * @param abandonmentStatuses An array of abandonment statuses.
 * @returns The abandonment rate.
 */
export const calculateAbandonmentRate = (abandonmentStatuses: boolean[]): number => {
  if (!abandonmentStatuses || abandonmentStatuses.length === 0) {
    return 0;
  }

  const abandonedTasks = abandonmentStatuses.filter(status => status).length;
  return abandonedTasks / abandonmentStatuses.length;
};

/**
 * Calculates the average number of clicks to complete a task from an array of click counts.
 * @param clickCounts An array of click counts.
 * @returns The average number of clicks to complete a task.
 */
export const calculateAverageNumberOfClicksToCompleteTask = (clickCounts: number[]): number => {
  if (!clickCounts || clickCounts.length === 0) {
    return 0;
  }

  const totalClicks = clickCounts.reduce((acc, count) => acc + count, 0);
  return totalClicks / clickCounts.length;
};

/**
 * Calculates the average number of page views per session from an array of page view counts.
 * @param pageViewCounts An array of page view counts.
 * @returns The average number of page views per session.
 */
export const calculateAverageNumberOfPageViewsPerSession = (pageViewCounts: number[]): number => {
  if (!pageViewCounts || pageViewCounts.length === 0) {
    return 0;
  }

  const totalPageViews = pageViewCounts.reduce((acc, count) => acc + count, 0);
  return totalPageViews / pageViewCounts.length;
};

/**
 * Calculates the average scroll depth from an array of scroll depths.
 * @param scrollDepths An array of scroll depths.
 * @returns The average scroll depth.
 */
export const calculateAverageScrollDepth = (scrollDepths: number[]): number => {
  if (!scrollDepths || scrollDepths.length === 0) {
    return 0;
  }

  const totalScrollDepth = scrollDepths.reduce((acc, depth) => acc + depth, 0);
  return totalScrollDepth / scrollDepths.length;
};

/**
 * Calculates the average time on page from an array of time on page values.
 * @param timeOnPageValues An array of time on page values.
 * @returns The average time on page.
 */
export const calculateAverageTimeOnPage = (timeOnPageValues: number[]): number => {
  if (!timeOnPageValues || timeOnPageValues.length === 0) {
    return 0;
  }

  const totalTimeOnPage = timeOnPageValues.reduce((acc, time) => acc + time, 0);
  return totalTimeOnPage / timeOnPageValues.length;
};