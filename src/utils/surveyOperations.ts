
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

/**
 * Creates a new survey in the database
 */
export const createSurvey = async (
  chapter_id: string,
  chapter_name: string,
  project_id: string,
  project_name: string,
  start_date: string,
  end_date: string,
  testing_type: string,
  remarks: string
) => {
  try {
    // Fetch chapter and project names if not provided
    if (!chapter_name || !project_name) {
      // Get chapter name if not provided
      if (!chapter_name) {
        const { data: chapterData } = await supabase
          .from('chapters')
          .select('name')
          .eq('id', chapter_id)
          .single();
        
        if (chapterData) {
          chapter_name = chapterData.name;
        }
      }

      // Get project name if not provided
      if (!project_name) {
        const { data: projectData } = await supabase
          .from('projects')
          .select('name')
          .eq('id', project_id)
          .single();
        
        if (projectData) {
          project_name = projectData.name;
        }
      }
    }

    const { data, error } = await supabase
      .from('surveys')
      .insert({
        chapter_id,
        chapter_name,
        project_id,
        project_name,
        start_date,
        end_date,
        testing_type,
        remarks,
      })
      .select();

    if (error) {
      throw error;
    }

    return {
      survey: data ? data[0] : null,
    };
  } catch (error) {
    console.error('Error creating survey:', error);
    return { survey: null };
  }
};

/**
 * Updates an existing survey in the database
 */
export const updateSurvey = async (
  id: string,
  chapter_id: string,
  project_id: string,
  project_name: string,
  start_date: string,
  end_date: string,
  testing_type: string,
  remarks: string
) => {
  try {
    // Get chapter name
    const { data: chapterData, error: chapterError } = await supabase
      .from('chapters')
      .select('name')
      .eq('id', chapter_id)
      .single();

    if (chapterError) {
      console.error('Error fetching chapter:', chapterError);
    }

    // Get project name if not provided
    if (!project_name) {
      const { data: projectData } = await supabase
        .from('projects')
        .select('name')
        .eq('id', project_id)
        .single();
      
      if (projectData) {
        project_name = projectData.name;
      }
    }

    const { data, error } = await supabase
      .from('surveys')
      .update({
        chapter_id,
        chapter_name: chapterData?.name || '',
        project_id,
        project_name,
        start_date,
        end_date,
        testing_type,
        remarks,
      })
      .eq('id', id)
      .select();

    if (error) {
      throw error;
    }

    return {
      survey: data ? data[0] : null,
    };
  } catch (error) {
    console.error('Error updating survey:', error);
    return { survey: null };
  }
};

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

/**
 * Adds a new survey response to the database
 */
export const addSurveyResponse = async (
  survey_id: string,
  user_id: string,
  responses: any
) => {
  try {
    // Fetch survey to get chapter name and project name
    const { data: surveyData, error: surveyError } = await supabase
      .from('surveys')
      .select('chapter_name, project_name')
      .eq('id', survey_id)
      .single();
      
    if (surveyError) {
      console.error('Error fetching survey:', surveyError);
    }
    
    const { data, error } = await supabase
      .from('survey_responses')
      .insert([
        {
          survey_id,
          user_id,
          responses,
          chapter_name: surveyData?.chapter_name,
          project_name: surveyData?.project_name
        },
      ])
      .select();

    if (error) {
      throw error;
    }

    return {
      surveyResponse: data ? data[0] : null,
    };
  } catch (error) {
    console.error('Error adding survey response:', error);
    return { surveyResponse: null };
  }
};

/**
 * Updates an existing survey response in the database
 */
export const updateSurveyResponse = async (
  id: string,
  survey_id: string,
  user_id: string,
  responses: any
) => {
  try {
    // Fetch survey to get chapter name and project name
    const { data: surveyData, error: surveyError } = await supabase
      .from('surveys')
      .select('chapter_name, project_name')
      .eq('id', survey_id)
      .single();
      
    if (surveyError) {
      console.error('Error fetching survey:', surveyError);
    }
    
    const { data, error } = await supabase
      .from('survey_responses')
      .update({
        survey_id,
        user_id,
        responses,
        chapter_name: surveyData?.chapter_name,
        project_name: surveyData?.project_name
      })
      .eq('id', id)
      .select();

    if (error) {
      throw error;
    }

    return {
      surveyResponse: data ? data[0] : null,
    };
  } catch (error) {
    console.error('Error updating survey response:', error);
    return { surveyResponse: null };
  }
};

/**
 * Deletes a survey response from the database
 */
export const deleteSurveyResponse = async (id: string) => {
  try {
    const { error } = await supabase
      .from('survey_responses')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    return { success: true };
  } catch (error) {
    console.error('Error deleting survey response:', error);
    return { success: false };
  }
};
