
import { supabase } from '@/integrations/supabase/client';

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
