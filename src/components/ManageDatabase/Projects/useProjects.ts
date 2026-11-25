// @ts-nocheck
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getMemberDisplayName } from "@/lib/utils/roleLabel";
import { toast } from "sonner";

interface Project {
  id: string;
  name: string;
  chapterName: string;
  chapter_id: string;
  lastTested?: string;
  isArchived: boolean;
  projectStatus: 'active' | 'on_hold' | 'archived';
  project_status?: 'active' | 'on_hold' | 'archived';
  uxTeamMembers?: string[];
  vendor_ux_team_size?: number | null;
  programme_name?: string;
  support_modality?: string[];
}

interface Chapter {
  id: string;
  name: string;
}

export const useProjects = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [newProjectName, setNewProjectName] = useState("");
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch chapters
      const { data: chaptersData, error: chaptersError } = await supabase
        .from('chapters')
        .select('*')
        .order('name', { ascending: true });
      
      if (chaptersError) throw chaptersError;
      setChapters((chaptersData || []).filter((ch: any) => !ch.name.toLowerCase().includes('benchmark')));

      // Fetch projects with chapter names and programme names
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          name,
          chapter_id,
          is_archived,
          project_status,
          portfolio_id,
          portfolio_name,
          programme_id,
          programme_name,
          project_type,
          support_modality,
          chapters!inner(name)
        `)
        .order('name', { ascending: true });

      if (projectsError) throw projectsError;

      // Filter out benchmark chapter projects
      const filteredProjectsData = (projectsData || []).filter(
        (p: any) => !p.chapters?.name?.toLowerCase().includes('benchmark') && !p.chapter_id?.toLowerCase().includes('benchmark')
      );

      console.log("Raw projects data from database:", projectsData);

      // Get vendor UX team data for each project
      const projectsWithVendorData = await Promise.all(
        (filteredProjectsData || []).map(async (project) => {
          // Get team members for each project
          const { data: teamMembers, error: teamError } = await supabase
            .from('project_team_members')
            .select(`
              team_member_id,
              nominal_roll!inner(name, role, is_archived, staff_type, appointment)
            `)
            .eq('project_id', project.id)
            .eq('nominal_roll.is_archived', false);

          if (teamError) {
            console.error('Error fetching team members:', teamError);
          }

          // Get vendor UX team size from new table
          const { data: vendorData, error: vendorError } = await supabase
            .from('vendor_ux_team')
            .select('vendor_ux_team_size')
            .eq('project_id', project.id)
            .maybeSingle();

          if (vendorError) {
            console.error('Error fetching vendor UX team data:', vendorError);
          }

          // Get last tested date based on project type
          let lastTestedDate: string | undefined;
          
          if (project.project_type === 'non-digital') {
            // For non-digital projects, check scorecards table
            const { data: scorecards, error: scorecardsError } = await supabase
              .from('scorecards')
              .select('last_tested')
              .eq('project_id', project.id)
              .order('last_tested', { ascending: false })
              .limit(1);

            if (scorecardsError) {
              console.error('Error fetching scorecards:', scorecardsError);
            } else if (scorecards && scorecards.length > 0 && scorecards[0].last_tested) {
              lastTestedDate = scorecards[0].last_tested;
            }
          } else {
            // For digital projects, check surveys table using start_date
            const { data: surveys, error: surveysError } = await supabase
              .from('surveys')
              .select('start_date')
              .eq('project_id', project.id)
              .order('start_date', { ascending: false })
              .limit(1);

            if (surveysError) {
              console.error('Error fetching surveys:', surveysError);
            } else if (surveys && surveys.length > 0) {
              lastTestedDate = surveys[0].start_date;
            }
          }

          const statusVal = (project.project_status as 'active' | 'on_hold' | 'archived') || (project.is_archived ? 'archived' : 'active');
          const mappedProject: Project = {
            id: project.id,
            name: project.name,
            chapterName: project.chapters.name,
            chapter_id: project.chapter_id,
            isArchived: project.is_archived,
            projectStatus: statusVal,
            project_status: statusVal,
            portfolio_id: project.portfolio_id || null,
            portfolio_name: project.portfolio_name || null,
            programme_id: project.programme_id || null,
            vendor_ux_team_size: project.chapter_id === 'Command Centre Experience'
              ? (teamMembers?.filter(tm => tm.nominal_roll.staff_type === 'dsta_iwf' || tm.nominal_roll.staff_type === 'dsta_iwf_non_di').length || null)
              : (vendorData?.vendor_ux_team_size || null),
            lastTested: lastTestedDate,
            uxTeamMembers: teamMembers?.map(tm => getMemberDisplayName(tm.nominal_roll.name, tm.nominal_roll.role, tm.nominal_roll.staff_type, tm.nominal_roll.appointment)) || [],
            programme_name: project.programme_name || null,
            support_modality: project.support_modality
          };

          console.log(`Project ${project.name} - programme_name from projects table:`, project.programme_name);
          console.log(`Project ${project.name} - mapped programme_name:`, mappedProject.programme_name);
          
          return mappedProject;
        })
      );

      console.log("Final mapped projects:", projectsWithVendorData);
      setProjects(projectsWithVendorData);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to fetch data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRenameProject = async () => {
    if (!selectedProject || !newProjectName.trim()) return;
    
    setIsProcessing(true);
    try {
      const { error } = await supabase
        .from('projects')
        .update({ name: newProjectName.trim() })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast.success("Project renamed successfully");
      setRenameDialogOpen(false);
      setNewProjectName("");
      setSelectedProject(null);
      fetchData();
    } catch (error) {
      console.error("Error renaming project:", error);
      toast.error("Failed to rename project");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleArchiveProject = async () => {
    if (!selectedProject) return;
    
    setIsProcessing(true);
    try {
      const newArchived = !selectedProject.isArchived;
      const newStatus = newArchived ? 'archived' : 'active';
      const { error } = await supabase
        .from('projects')
        .update({ is_archived: newArchived, project_status: newStatus })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast.success(`Project ${selectedProject.isArchived ? 'unarchived' : 'archived'} successfully`);
      setArchiveDialogOpen(false);
      setSelectedProject(null);
      fetchData();
    } catch (error) {
      console.error("Error updating project archive status:", error);
      toast.error("Failed to update project");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStatusChange = async (projectId: string, newStatus: 'active' | 'on_hold' | 'archived') => {
    try {
      const isArchived = newStatus === 'archived';
      const { error } = await supabase
        .from('projects')
        .update({ project_status: newStatus, is_archived: isArchived })
        .eq('id', projectId);

      if (error) throw error;

      toast.success(`Project status updated to ${newStatus === 'on_hold' ? 'On Hold' : newStatus === 'archived' ? 'Archived' : 'Active'}`);
      fetchData();
    } catch (error) {
      console.error("Error updating project status:", error);
      toast.error("Failed to update project status");
    }
  };

  const openRenameDialog = (project: Project) => {
    setSelectedProject(project);
    setNewProjectName(project.name);
    setRenameDialogOpen(true);
  };

  const openEditDialog = (project: Project) => {
    setSelectedProject(project);
    setEditDialogOpen(true);
  };

  const openArchiveDialog = (project: Project) => {
    setSelectedProject(project);
    setArchiveDialogOpen(true);
  };

  return {
    projects,
    chapters,
    isLoading,
    selectedProject,
    newProjectName,
    renameDialogOpen,
    editDialogOpen,
    archiveDialogOpen,
    isProcessing,
    fetchData,
    handleRenameProject,
    handleArchiveProject,
    handleStatusChange,
    openRenameDialog,
    openEditDialog,
    openArchiveDialog,
    setNewProjectName,
    setRenameDialogOpen,
    setEditDialogOpen,
    setArchiveDialogOpen
  };
};
