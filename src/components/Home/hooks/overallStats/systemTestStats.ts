/**
 * System testing related statistics calculations
 */
// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
import { DateRange } from './types';
import { roundToOneDecimal } from '@/utils/csatCalculations';

/**
 * Data structure for test metrics
 */
export interface SystemTestMetrics {
  totalSystemTests: number;
  totalSystemUsers: number;
  systemSurveyCount: number;
  totalSUSValue: number;
  totalCSATIndex: number;
}

/**
 * Fetch system test surveys and calculate metrics
 * Only includes data from active (non-archived) projects
 */
export const fetchSystemTestMetrics = async (dateRange: DateRange): Promise<SystemTestMetrics> => {
  try {
    const { startDate, endDate } = dateRange;
    console.log(`Fetching system test metrics from ${startDate} to ${endDate}`);
    
    // First fetch active projects
    const { data: activeProjects, error: projectsError } = await supabase
      .from('projects')
      .select('id')
      .eq('is_archived', false)
      .eq('project_status', 'active');
      
    if (projectsError) throw projectsError;
    
    // If no active projects, return zeros
    if (!activeProjects || activeProjects.length === 0) {
      return {
        totalSystemTests: 0,
        totalSystemUsers: 0,
        systemSurveyCount: 0,
        totalSUSValue: 0,
        totalCSATIndex: 0
      };
    }
    
    const activeProjectIds = activeProjects.map(p => p.id);
    console.log(`Found ${activeProjectIds.length} active projects`);
    
    // Get all system test surveys within the date range from active projects
    const { data: systemSurveys, error: surveysError } = await supabase
      .from('surveys')
      .select('id, project_id, chapter_id')
      .eq('testing_type', 'system')
      .eq('is_visible', true)
      .in('project_id', activeProjectIds)
      .gte('start_date', startDate)
      .lte('end_date', endDate);
      
    if (surveysError) throw surveysError;
    
    // Count only surveys that have responses (exclude empty test sessions)
    // First get survey IDs with at least 1 response via survey_metrics
    const surveyIds = systemSurveys?.map(s => s.id) || [];
    
    const { data: metricsWithResponses, error: metricsCheckError } = await supabase
      .from('survey_metrics')
      .select('survey_id, response_count')
      .in('survey_id', surveyIds)
      .gt('response_count', 0);
    
    if (metricsCheckError) throw metricsCheckError;
    
    const surveysWithResponses = new Set(metricsWithResponses?.map(m => m.survey_id) || []);
    
    // Count of system test surveys that actually have responses
    let totalSystemTests = surveysWithResponses.size;
    console.log(`Total system test surveys with responses from active projects: ${totalSystemTests}`);

    // Fetch survey metrics for all system test surveys
    const { data: surveyMetrics, error: metricsError } = await supabase
      .from('survey_metrics')
      .select('survey_id, testing_type, response_count, sus_score, csat_index, csat, created_at')
      .eq('testing_type', 'system')
      .in('survey_id', systemSurveys?.map(s => s.id) || [])
      .gte('created_at', startDate)
      .lte('created_at', endDate);
      
    if (metricsError) throw metricsError;
    console.log(`Found ${surveyMetrics?.length || 0} system survey metrics entries from active projects`);
    
    // Also fetch custom metrics (manually added test results)
    const { data: customMetrics, error: customMetricsError } = await supabase
      .from('custom_metrics')
      .select('*')
      .eq('testing_type', 'system')
      .in('project_id', activeProjectIds)
      .gte('created_at', startDate)
      .lte('created_at', endDate);
      
    if (customMetricsError) throw customMetricsError;
    console.log(`Found ${customMetrics?.length || 0} custom system metrics entries from active projects`);
    
    // Process survey metrics and responses
    let totalSystemUsers = 0;
    let totalSUSValue = 0;
    let totalCSATIndex = 0;
    let systemSurveyCount = 0;
    
    // First process regular survey metrics
    if (surveyMetrics && surveyMetrics.length > 0) {
      for (const metric of surveyMetrics) {
        // Count users from each survey
        const responseCount = metric.response_count || 0;
        totalSystemUsers += responseCount;
        
        // Add SUS values if available - calculating average per survey
        if (metric.sus_score !== null && metric.sus_score !== undefined) {
          totalSUSValue += metric.sus_score;
          systemSurveyCount++;
          console.log(`Survey ${metric.survey_id}: SUS=${metric.sus_score}`);
        }
        
        // Add CSAT Index values if available
        if (metric.csat_index !== null && metric.csat_index !== undefined) {
          totalCSATIndex += metric.csat_index;
          console.log(`Survey ${metric.survey_id}: CSAT Index=${metric.csat_index}`);
        }
      }
    }
    
    // Get the unique survey IDs that already have metrics to avoid double counting
    const existingMetricSurveyIds = new Set(surveyMetrics?.map(m => m.survey_id) || []);
    
    // Get all test sessions without metrics
    let additionalTestSessions = 0;
    if (systemSurveys) {
      for (const survey of systemSurveys) {
        if (!existingMetricSurveyIds.has(survey.id)) {
          additionalTestSessions++;
        }
      }
    }
    
    // Add these test sessions without metrics to our total
    totalSystemTests = Math.max(totalSystemTests, systemSurveyCount + additionalTestSessions);
    
    // Then process custom metrics (manually added from Excel)
    let customTestSessions = 0;
    if (customMetrics && customMetrics.length > 0) {
      // Group custom metrics by project to count unique sessions
      const sessionsByProject = new Map<string, Set<string>>();
      
      for (const metric of customMetrics) {
        const projectId = metric.project_id;
        const metricCategory = metric.category;
        
        // Create a unique identifier for this entry to avoid double counting
        const entryKey = `${projectId}-${metricCategory}`;
        
        if (!sessionsByProject.has(projectId)) {
          sessionsByProject.set(projectId, new Set());
        }
        
        // Only count as a new session if we haven't seen this metric category for this project
        if (!sessionsByProject.get(projectId)?.has(entryKey)) {
          sessionsByProject.get(projectId)?.add(entryKey);
          
          // This represents a unique test session
          customTestSessions++;
          
          // Each custom metric usually represents one user
          totalSystemUsers += 1;
          
          // Process SUS metrics - treat each custom SUS entry as a survey average
          if (metric.category === 'sus') {
            const susValue = parseFloat(metric.value);
            if (!isNaN(susValue)) {
              totalSUSValue += susValue;
              systemSurveyCount++;
              console.log(`Custom metric ${metric.id}: SUS=${susValue}`);
            }
          }
          
          // Process CSAT metrics
          if (metric.category === 'csat' || metric.category === 'csatIndex') {
            const csatValue = parseFloat(metric.value);
            if (!isNaN(csatValue)) {
              totalCSATIndex += csatValue;
              console.log(`Custom metric ${metric.id}: CSAT=${csatValue}`);
              
              // Only increment survey count for CSAT metrics if not already counted by SUS
              if (metric.category === 'csatIndex' && !sessionsByProject.get(projectId)?.has(`${projectId}-sus`)) {
                systemSurveyCount++;
              }
            }
          }
        }
      }
    }
    
    // Add custom test sessions to total
    totalSystemTests += customTestSessions;
    
    console.log(`System metrics final summary (active projects only):
      - Total system test sessions: ${totalSystemTests}
      - Total system test users: ${totalSystemUsers}
      - System surveys with metrics: ${systemSurveyCount}
      - Total SUS value: ${totalSUSValue}
      - Total CSAT Index value: ${totalCSATIndex}
    `);
    
    return {
      totalSystemTests,
      totalSystemUsers,
      systemSurveyCount,
      totalSUSValue,
      totalCSATIndex
    };
  } catch (error) {
    console.error("Error fetching system test metrics:", error);
    return {
      totalSystemTests: 0,
      totalSystemUsers: 0,
      systemSurveyCount: 0,
      totalSUSValue: 0,
      totalCSATIndex: 0
    };
  }
};
