// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";

export interface UpdateNominalRollData {
  name?: string;
  role?: string;
  appointment?: string;
  chapter?: string;
  isArchived?: boolean;
}

/**
 * Update a nominal roll entry in the database
 * @param entryId - The ID of the entry to update
 * @param data - The data to update
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const updateNominalRollEntry = async (
  entryId: string,
  data: UpdateNominalRollData
): Promise<boolean> => {
  try {
    console.log("Updating nominal roll entry:", entryId, "with data:", data);
    
    const dbData: any = {};
    
    if (data.name !== undefined) dbData.name = data.name;
    if (data.role !== undefined) dbData.role = data.role;
    if (data.appointment !== undefined) dbData.appointment = data.appointment;
    if (data.chapter !== undefined) dbData.chapter = data.chapter;
    if (data.isArchived !== undefined) dbData.is_archived = data.isArchived;
    
    const { error } = await supabase
      .from('nominal_roll')
      .update(dbData)
      .eq('id', entryId);
    
    if (error) {
      console.error("Error updating nominal roll entry:", error);
      return false;
    }
    
    console.log("Nominal roll entry updated successfully");
    return true;
  } catch (error) {
    console.error("Exception in updateNominalRollEntry:", error);
    return false;
  }
};

/**
 * Archive a nominal roll entry
 * @param entryId - The ID of the entry to archive
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const archiveNominalRollEntry = async (entryId: string): Promise<boolean> => {
  try {
    console.log("Archiving nominal roll entry:", entryId);
    
    // First, remove the person from all project assignments
    const { error: projectError } = await supabase
      .from('project_team_members')
      .delete()
      .eq('team_member_id', entryId);
    
    if (projectError) {
      console.error("Error removing project assignments:", projectError);
      // Continue with archiving even if this fails
    }
    
    // Then archive the nominal roll entry
    const success = await updateNominalRollEntry(entryId, { isArchived: true });
    
    if (success) {
      console.log("Nominal roll entry archived and removed from all projects");
    }
    
    return success;
  } catch (error) {
    console.error("Exception in archiveNominalRollEntry:", error);
    return false;
  }
};

/**
 * Permanently delete a nominal roll entry and all associated data
 * Only callable by superadmins via edge function
 */
export const deleteNominalRollEntry = async (entryId: string): Promise<boolean> => {
  try {
    console.log("Permanently deleting nominal roll entry:", entryId);

    const { data, error } = await supabase.functions.invoke('delete-team-member', {
      body: { memberId: entryId },
    });

    if (error) {
      const message =
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error?: unknown }).error)
          : error.message || 'Failed to delete member';

      console.error("Error deleting nominal roll entry:", { error, data });
      throw new Error(message);
    }

    if (data && typeof data === 'object' && 'success' in data && !(data as { success?: boolean }).success) {
      const message = 'error' in data ? String((data as { error?: unknown }).error) : 'Failed to delete member';
      throw new Error(message);
    }

    console.log("Nominal roll entry permanently deleted");
    return true;
  } catch (error) {
    console.error("Exception in deleteNominalRollEntry:", error);
    throw error instanceof Error ? error : new Error("Failed to delete member");
  }
};
