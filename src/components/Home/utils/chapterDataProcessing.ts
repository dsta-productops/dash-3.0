
import { supabase } from "@/integrations/supabase/client";
import { Chapter, ChapterStats, ChapterWithStats, Project } from "@/lib/types";
import { initializeChapterStatsMap, createFinalChapterObjects } from "./metrics/statsCalculation";
import { processSurveyData } from "./metrics/surveyDataProcessing";
import { convertSUSTo6PointScale } from "@/utils/csatCalculations";

/**
 * Fetch chapters data with member counts and metrics
 */
export const fetchChaptersData = async (): Promise<ChapterWithStats[]> => {
  try {
    // Fetch chapters data
    const { data: chaptersData, error: chaptersError } = await supabase
      .from('chapters')
      .select('id, name')
      .order('name');
    
    if (chaptersError) throw chaptersError;

    // Transform chapter data to include empty portfolios and projects arrays to match Chapter type
    const chaptersWithFullStructure: Chapter[] = chaptersData.map(chapter => ({
      id: chapter.id,
      name: chapter.name,
      portfolios: [], // Add empty portfolios array to meet Chapter interface requirements
      projects: [] // Add empty projects array to meet Chapter interface requirements
    }));

    // Fetch member counts for each chapter
    const { data: memberCounts, error: memberCountError } = await supabase
      .from('nominal_roll')
      .select('chapter')
      .then(result => {
        if (result.error) throw result.error;
        
        // Count members per chapter
        const counts = result.data.reduce((acc: { chapter: string, count: number }[], curr) => {
          const existingCount = acc.find(item => item.chapter === curr.chapter);
          if (existingCount) {
            existingCount.count++;
          } else {
            acc.push({ chapter: curr.chapter, count: 1 });
          }
          return acc;
        }, []);
        
        return { data: counts, error: null };
      });

    if (memberCountError) throw memberCountError;

    // Fetch all surveys, responses, metrics and projects at once for better performance
    const [
      { data: surveysData, error: surveysError },
      { data: responsesData, error: responsesError },
      { data: metricsData, error: metricsError },
      { data: projectsData, error: projectsError }
    ] = await Promise.all([
      supabase.from('surveys').select('id, project_id, chapter_id, testing_type, start_date, created_at, is_visible'),
      supabase.from('survey_responses').select('id, created_at, survey_id'),
      supabase.from('survey_metrics').select('survey_id, testing_type, response_count, sus_score, csat, csat_index'),
      supabase.from('projects').select('id, name, chapter_id, portfolio_id, programme_id, is_archived, project_status, project_type').eq('is_archived', false)
    ]);
    
    if (surveysError) throw surveysError;
    if (responsesError) throw responsesError;
    if (metricsError) throw metricsError;
    if (projectsError) throw projectsError;
    
    // Process chapters with their stats - pass chaptersWithFullStructure that has the correct type
    const processedChapters = processChapterStats(
      chaptersWithFullStructure,
      surveysData || [],
      responsesData || [],
      metricsData || [],
      projectsData || [],
      memberCounts || []
    );
    
    return processedChapters;
  } catch (error) {
    console.error("Error fetching chapters data:", error);
    throw error;
  }
};

/**
 * Process all chapters and calculate their statistics
 */
const processChapterStats = (
  chaptersData: Chapter[],
  surveysData: any[],
  responsesData: any[],
  metricsData: any[],
  projectsData: any[],
  memberCounts: {chapter: string, count: number}[]
): ChapterWithStats[] => {
  // Map for quick survey response lookups
  const surveyToLatestResponse = new Map<string, string>();
  const responsesBySurvey: Record<string, { created_at: string }[]> = {};
  
  if (responsesData) {
    responsesData.forEach(response => {
      if (!responsesBySurvey[response.survey_id]) {
        responsesBySurvey[response.survey_id] = [];
      }
      responsesBySurvey[response.survey_id].push(response);
    });
    
    Object.entries(responsesBySurvey).forEach(([surveyId, responses]) => {
      const latestResponse = responses.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )[0];
      
      if (latestResponse) {
        surveyToLatestResponse.set(surveyId, latestResponse.created_at);
      }
    });
  }

  // Map metrics by survey ID for quick lookups
  const surveyToMetrics = new Map<string, any>();
  if (metricsData) {
    metricsData.forEach(metric => {
      surveyToMetrics.set(metric.survey_id, metric);
    });
  }
  
  // Initialize stats map for each chapter
  const chapterStatsMap = initializeChapterStatsMap(chaptersData);
  
  // Process all surveys to collect statistics
  processSurveyData(surveysData, chapterStatsMap, surveyToLatestResponse, surveyToMetrics, responsesData);
  
  // Create final chapter objects with processed stats
  return createFinalChapterObjects(
    chaptersData, 
    chapterStatsMap, 
    memberCounts, 
    projectsData
  );
};

// Export this utility function so it can be used elsewhere
export { convertSUSTo6PointScale };
