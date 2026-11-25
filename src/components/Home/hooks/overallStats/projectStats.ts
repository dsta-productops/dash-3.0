
/**
 * Project-related stats calculations
 */
import { supabase } from '@/integrations/supabase/client';

/**
 * Fetch total number of projects (both active and archived)
 */
export const fetchTotalProjects = async (): Promise<number> => {
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('id')
      .eq('is_archived', false)
      .eq('project_status', 'active');
    
    if (error) throw error;
    
    return data ? data.length : 0;
  } catch (error) {
    console.error("Error fetching total projects:", error);
    return 0;
  }
};
