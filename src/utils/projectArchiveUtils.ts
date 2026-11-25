
// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Archive or unarchive a project in the database
 * @param projectId - The ID of the project to update
 * @param isArchived - Whether to archive or unarchive the project
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const toggleProjectArchiveStatus = async (
  projectId: string,
  isArchived: boolean
): Promise<boolean> => {
  try {
    console.log(`Toggling archive status for project ${projectId} to ${isArchived}`);

    // Update the project in the database
    const { data, error } = await supabase
      .from('projects')
      .update({ is_archived: isArchived })
      .eq('id', projectId)
      .select();

    if (error) {
      console.error("Error updating project archive status:", error);
      return false;
    }

    if (!data || data.length === 0) {
      console.error("No project was updated");
      return false;
    }

    // Log the updated project data to confirm changes
    console.log("Project updated successfully:", data[0]);
    
    return true;
  } catch (error) {
    console.error("Exception in toggleProjectArchiveStatus:", error);
    return false;
  }
};

/**
 * Verify a project's archive status in the database
 * @param projectId - The ID of the project to check
 * @returns Promise<boolean | null> - The archive status, or null if there was an error
 */
export const verifyProjectArchiveStatus = async (
  projectId: string
): Promise<boolean | null> => {
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('is_archived')
      .eq('id', projectId)
      .single();

    if (error) {
      console.error("Error verifying project archive status:", error);
      return null;
    }

    return data?.is_archived || false;
  } catch (error) {
    console.error("Exception in verifyProjectArchiveStatus:", error);
    return null;
  }
};
