
// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";
import { Project, ProjectMetrics } from "@/lib/types";

export interface UpdateProjectData {
  name?: string;
  isArchived?: boolean;
}

/**
 * Fetch project data from the database
 * @param projectId - The ID of the project to fetch
 * @returns Promise<Project> - The project data
 */
export const fetchProjectData = async (projectId: string): Promise<Project> => {
  try {
    console.log("Fetching project data for:", projectId);
    
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();
    
    if (error) {
      console.error("Error fetching project:", error);
      throw new Error(`Failed to fetch project: ${error.message}`);
    }
    
    if (!data) {
      throw new Error("Project not found");
    }
    
    console.log("Project data fetched successfully:", data);
    
    // Get surveys related to this project
    const { data: surveysData, error: surveysError } = await supabase
      .from('surveys')
      .select('*')
      .eq('project_id', projectId);
      
    if (surveysError) {
      console.error("Error fetching project surveys:", surveysError);
      // Continue without surveys data
    }
    
    // Transform the database record to match the Project type
    const project: Project = {
      id: data.id,
      name: data.name,
      chapterId: data.chapter_id,
      isArchived: data.is_archived || false,
      project_type: data.project_type,
      lastTested: surveysData && surveysData.length > 0 ? surveysData[0].end_date : null,
      metrics: {
        sus: [], 
        easeOfUse: [],
        lookAndFeel: [],
        userNeeds: [],
        nps: [],
        customMetrics: {}
      }
    };
    
    return project;
  } catch (error) {
    console.error("Exception in fetchProjectData:", error);
    throw error;
  }
};

/**
 * Update a project in the database
 * @param projectId - The ID of the project to update
 * @param data - The data to update
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const updateProject = async (projectId: string, data: UpdateProjectData): Promise<boolean> => {
  try {
    console.log("Updating project:", projectId, "with data:", data);
    
    // Convert the UpdateProjectData to match database column names
    const dbData: any = {};
    
    if (data.name !== undefined) {
      dbData.name = data.name;
    }
    
    if (data.isArchived !== undefined) {
      dbData.is_archived = data.isArchived;
    }
    
    const { error } = await supabase
      .from('projects')
      .update(dbData)
      .eq('id', projectId);
    
    if (error) {
      console.error("Error updating project:", error);
      return false;
    }
    
    console.log("Project updated successfully");
    return true;
  } catch (error) {
    console.error("Exception in updateProject:", error);
    return false;
  }
};

/**
 * Delete a project and its related data from the database
 * @param projectId - The ID of the project to delete
 * @returns Promise<boolean> - Whether the operation was successful
 */
export const deleteProject = async (projectId: string): Promise<boolean> => {
  try {
    console.log("Deleting project:", projectId);
    
    // Step 1: Delete associated survey responses
    const { data: surveysData } = await supabase
      .from('surveys')
      .select('id')
      .eq('project_id', projectId);
    
    if (surveysData && surveysData.length > 0) {
      const surveyIds = surveysData.map(survey => survey.id);
      console.log("Deleting associated survey responses for surveys:", surveyIds);
      
      const { error: responsesError } = await supabase
        .from('survey_responses')
        .delete()
        .in('survey_id', surveyIds);
      
      if (responsesError) {
        console.error("Error deleting survey responses:", responsesError);
        // Continue with deletion despite this error
      }
    }
    
    // Step 2: Delete associated surveys
    const { error: surveysError } = await supabase
      .from('surveys')
      .delete()
      .eq('project_id', projectId);
    
    if (surveysError) {
      console.error("Error deleting surveys:", surveysError);
      // Continue with deletion despite this error
    }
    
    // Step 3: Delete associated custom metrics
    const { error: metricsError } = await supabase
      .from('custom_metrics')
      .delete()
      .eq('project_id', projectId);
    
    if (metricsError) {
      console.error("Error deleting custom metrics:", metricsError);
      // Continue with deletion despite this error
    }
    
    // Step 4: Delete the project itself
    const { error: projectError } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId);
    
    if (projectError) {
      console.error("Error deleting project:", projectError);
      return false;
    }
    
    console.log("Project and all related data deleted successfully");
    return true;
  } catch (error) {
    console.error("Exception in deleteProject:", error);
    return false;
  }
};
