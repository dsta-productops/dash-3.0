
// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type OkrStatus = 'on track' | 'at risk' | 'paused' | 'achieved' | 'dropped' | 'not met';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface Objective {
  id: string;
  project_id: string;
  title: string;
  due_date: string | null;
  status: OkrStatus;
  confidence: ConfidenceLevel;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  key_results?: KeyResult[];
  owner?: TeamMember;
}

export interface KeyResult {
  id: string;
  objective_id: string;
  title: string;
  due_date: string | null;
  status: OkrStatus;
  confidence: ConfidenceLevel;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  owner?: TeamMember;
}

export interface ObjectiveFormData {
  title: string;
  dueDate: Date | null;
  status: OkrStatus;
  confidence: ConfidenceLevel;
  ownerId: string | null;
  key_results: KeyResultFormData[];
}

export interface KeyResultFormData {
  id?: string;
  title: string;
  dueDate: Date | null;
  status: OkrStatus;
  confidence: ConfidenceLevel;
  ownerId: string | null;
}

export interface TeamMember {
  id: string;
  name: string;
  chapter: string;
  appointment: string;
  role: string;
}

// Fetch objectives for a project
export const fetchObjectives = async (projectId: string): Promise<Objective[]> => {
  try {
    const { data: objectives, error } = await supabase
      .from('objectives')
      .select(`
        id, project_id, title, due_date, status, confidence, owner_id, created_at, updated_at,
        owner:nominal_roll(id, name, chapter, appointment, role)
      `)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    
    // Fetch key results for each objective
    const objectivesWithKeyResults = await Promise.all((objectives || []).map(async (objective) => {
      const { data: keyResults, error: keyResultsError } = await supabase
        .from('key_results')
        .select(`
          *, 
          owner:nominal_roll(id, name, chapter, appointment, role)
        `)
        .eq('objective_id', objective.id)
        .order('created_at', { ascending: true });

      if (keyResultsError) {
        console.error('Error fetching key results:', keyResultsError);
        return {
          ...objective,
          key_results: []
        };
      }
      
      return {
        ...objective,
        key_results: keyResults || []
      };
    }));

    return objectivesWithKeyResults;
  } catch (error) {
    console.error('Error fetching objectives:', error);
    toast.error('Failed to load objectives');
    return [];
  }
};

// Create a new objective with key results
export const createObjective = async (projectId: string, data: ObjectiveFormData): Promise<boolean> => {
  try {
    // First insert the objective - include status and confidence
    const { data: objective, error } = await supabase
      .from('objectives')
      .insert({
        project_id: projectId,
        title: data.title,
        due_date: data.dueDate ? data.dueDate.toISOString() : null,
        owner_id: data.ownerId,
        status: data.status,
        confidence: data.confidence
      })
      .select()
      .single();

    if (error) throw error;

    // Then insert the key results
    if (data.key_results && data.key_results.length > 0) {
      const keyResultsToInsert = data.key_results.map(kr => ({
        objective_id: objective.id,
        title: kr.title,
        due_date: kr.dueDate ? kr.dueDate.toISOString() : null,
        status: kr.status,
        confidence: kr.confidence,
        owner_id: kr.ownerId
      }));

      const { error: keyResultsError } = await supabase
        .from('key_results')
        .insert(keyResultsToInsert);

      if (keyResultsError) throw keyResultsError;
    }

    toast.success('Objective created successfully');
    return true;
  } catch (error) {
    console.error('Error creating objective:', error);
    toast.error('Failed to create objective');
    return false;
  }
};

// Update an existing objective with key results
export const updateObjective = async (objectiveId: string, data: ObjectiveFormData): Promise<boolean> => {
  try {
    // First update the objective - include status and confidence
    const { error } = await supabase
      .from('objectives')
      .update({
        title: data.title,
        due_date: data.dueDate ? data.dueDate.toISOString() : null,
        owner_id: data.ownerId,
        status: data.status,
        confidence: data.confidence
      })
      .eq('id', objectiveId);

    if (error) throw error;

    // Get existing key results
    const { data: existingKeyResults, error: fetchError } = await supabase
      .from('key_results')
      .select('id')
      .eq('objective_id', objectiveId);

    if (fetchError) throw fetchError;

    const existingIds = existingKeyResults?.map(kr => kr.id) || [];
    const updatedIds = data.key_results.filter(kr => kr.id).map(kr => kr.id as string);
    
    // Delete key results that were removed
    const idsToDelete = existingIds.filter(id => !updatedIds.includes(id));
    if (idsToDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from('key_results')
        .delete()
        .in('id', idsToDelete);
        
      if (deleteError) throw deleteError;
    }
    
    // Update existing and insert new key results
    for (const kr of data.key_results) {
      if (kr.id) {
        // Update existing key result
        const { error: updateError } = await supabase
          .from('key_results')
          .update({
            title: kr.title,
            due_date: kr.dueDate ? kr.dueDate.toISOString() : null,
            status: kr.status,
            confidence: kr.confidence,
            owner_id: kr.ownerId
          })
          .eq('id', kr.id);
          
        if (updateError) throw updateError;
      } else {
        // Insert new key result
        const { error: insertError } = await supabase
          .from('key_results')
          .insert({
            objective_id: objectiveId,
            title: kr.title,
            due_date: kr.dueDate ? kr.dueDate.toISOString() : null,
            status: kr.status,
            confidence: kr.confidence,
            owner_id: kr.ownerId
          });
          
        if (insertError) throw insertError;
      }
    }

    toast.success('Objective updated successfully');
    return true;
  } catch (error) {
    console.error('Error updating objective:', error);
    toast.error('Failed to update objective');
    return false;
  }
};

// Delete an objective (key results will be deleted automatically via CASCADE)
export const deleteObjective = async (objectiveId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('objectives')
      .delete()
      .eq('id', objectiveId);

    if (error) throw error;
    
    toast.success('Objective deleted successfully');
    return true;
  } catch (error) {
    console.error('Error deleting objective:', error);
    toast.error('Failed to delete objective');
    return false;
  }
};

// Fetch team members from nominal roll
export const fetchTeamMembers = async (): Promise<TeamMember[]> => {
  try {
    const { data: teamMembers, error } = await supabase
      .from('nominal_roll')
      .select('id, name, chapter, appointment, role')
      .order('name', { ascending: true });

    if (error) throw error;
    
    return teamMembers || [];
  } catch (error) {
    console.error('Error fetching team members:', error);
    return [];
  }
};
