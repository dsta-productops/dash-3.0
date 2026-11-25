
import { supabase } from '@/integrations/supabase/client';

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
