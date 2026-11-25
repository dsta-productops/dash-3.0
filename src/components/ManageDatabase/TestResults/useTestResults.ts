
// @ts-nocheck

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { refreshSurveyData } from '@/utils/survey';
import { format } from 'date-fns';
import { fiscalYears } from '@/lib/data';
import { supabase } from "@/integrations/supabase/client";

export const useTestResults = () => {
  const [testResults, setTestResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  const refreshData = useCallback(async (yearId?: string, quarterId?: string | null) => {
    setLoading(true);
    try {
      // Find the selected fiscal year and quarter dates
      let startDate: string | undefined;
      let endDate: string | undefined;

      if (yearId) {
        const selectedYear = fiscalYears.find(y => y.id === yearId);
        if (selectedYear) {
          if (quarterId) {
            const selectedQuarter = selectedYear.quarters.find(q => q.id === quarterId);
            if (selectedQuarter) {
              startDate = selectedQuarter.startDate;
              endDate = selectedQuarter.endDate;
            }
          } else {
            startDate = selectedYear.startDate;
            endDate = selectedYear.endDate;
          }
        }
      }

      // Fetch surveys ordered by end_date descending (most recent first)
      let query = supabase
        .from('surveys')
        .select('*')
        .eq('is_visible', true)
        .order('end_date', { ascending: false });

      if (startDate && endDate) {
        query = query.gte('start_date', startDate).lte('end_date', endDate);
      }

      const { data: surveys, error } = await query;

      if (error) throw error;

      // Format dates in the survey data
      let formattedSurveys = (surveys || [])
        .filter(survey => !survey.chapter_name?.toLowerCase().includes('benchmark') && !survey.chapter_id?.toLowerCase().includes('benchmark'))
        .map(survey => {
          if (survey.start_date) {
            survey.start_date = format(new Date(survey.start_date), 'dd MMM yyyy');
          }
          if (survey.end_date) {
            survey.end_date = format(new Date(survey.end_date), 'dd MMM yyyy');
          }
          return survey;
        });
      
      // Fetch responses for all surveys to calculate metrics
      const enrichedSurveys = await Promise.all(
        formattedSurveys.map(async (survey) => {
          const { data: responses, error: responsesError } = await supabase
            .from('survey_responses')
            .select('*')
            .eq('survey_id', survey.id);
            
          if (responsesError) {
            console.error("Error fetching responses for survey:", survey.id, responsesError);
            return { ...survey, survey_responses: [] };
          }
          
          return { 
            ...survey, 
            survey_responses: responses || [],
            response_count: responses?.length || 0
          };
        })
      );
      
      setTestResults(enrichedSurveys || []);
    } catch (error) {
      console.error("Error fetching test results:", error);
      toast.error("Failed to load test results");
    } finally {
      setLoading(false);
    }
  }, []);
  
  useEffect(() => {
    refreshData();
  }, [refreshData]);
  
  return {
    testResults,
    filteredResults: testResults,
    loading,
    refreshData
  };
};
