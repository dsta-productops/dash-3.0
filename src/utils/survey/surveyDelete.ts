
import { supabase } from '@/integrations/supabase/client';

/**
 * Deletes a survey from the database
 */
export const deleteSurvey = async (id: string) => {
  try {
    const { error } = await supabase.from('surveys').delete().eq('id', id);

    if (error) {
      throw error;
    }

    return { success: true };
  } catch (error) {
    console.error('Error deleting survey:', error);
    return { success: false };
  }
};

/**
 * Deletes both a survey and all its associated responses
 */
export const deleteSurveyWithResponses = async (surveyId: string) => {
  try {
    // First delete all survey responses
    const { error: responseError } = await supabase
      .from('survey_responses')
      .delete()
      .eq('survey_id', surveyId);

    if (responseError) {
      console.error('Error deleting survey responses:', responseError);
      return { success: false };
    }

    // Then delete the survey itself
    const { error: surveyError } = await supabase
      .from('surveys')
      .delete()
      .eq('id', surveyId);

    if (surveyError) {
      throw surveyError;
    }

    return { success: true };
  } catch (error) {
    console.error('Error deleting survey with responses:', error);
    return { success: false };
  }
};
