
import { supabase } from '@/integrations/supabase/client';
import { fiscalYears } from '@/lib/data';

/**
 * Refreshes survey data from the database
 */
export const refreshSurveyData = async (startDate?: string, endDate?: string) => {
  try {
    let query = supabase
      .from('surveys')
      .select('*, survey_responses(*)');
    
    // Apply date filters if provided
    if (startDate && endDate) {
      query = query
        .gte('start_date', startDate)
        .lte('end_date', endDate);
    }
    
    // Execute the query
    const { data, error } = await query.order('end_date', { ascending: false });
    
    if (error) {
      throw error;
    }
    
    return {
      surveys: data
    };
  } catch (error) {
    console.error('Error refreshing survey data:', error);
    return { surveys: [] };
  }
};
