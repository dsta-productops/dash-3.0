// @ts-nocheck
import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import CustomButton from "@/components/ui/CustomButton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ProjectsList from "./Projects/ProjectsList";
import { useProjects } from "./Projects/useProjects";
import AddProjectModal from "./AddProjectModal";
import EditProjectModal from "./EditProjectModal";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
const ProjectsTab: React.FC = () => {
  const { canEdit } = useAuth();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('all');
  const [selectedModality, setSelectedModality] = useState<string>('all');
  const {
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
  } = useProjects();

  // Filter projects based on selected chapter and modality
  const filteredProjects = React.useMemo(() => {
    let filtered = projects;
    
    // Filter by chapter
    if (selectedChapterId !== 'all') {
      filtered = filtered.filter(project => project.chapter_id === selectedChapterId);
    }
    
    // Filter by support modality
    if (selectedModality !== 'all') {
      filtered = filtered.filter(project => {
        const modalities = project.support_modality || [];
        return modalities.includes(selectedModality);
      });
    }
    
    return filtered;
  }, [projects, selectedChapterId, selectedModality]);
  useEffect(() => {
    fetchData();
  }, []);
  return <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end md:hidden">
          <CustomButton variant="text" size="sm" icon={<Plus className="h-4 w-4" />} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none" onClick={() => setModalOpen(true)}>
            Add Project
          </CustomButton>
        </div>
      )}

      {/* Chapter Filter, Support Modality Filter, and Add Button */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="w-64">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Chapter</label>
            <Select value={selectedChapterId} onValueChange={setSelectedChapterId}>
              <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                <SelectValue placeholder="Filter by chapter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Chapters</SelectItem>
                {chapters.map(chapter => <SelectItem key={chapter.id} value={chapter.id}>
                    {chapter.name}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          
          <div className="w-64">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Support Modality</label>
            <Select value={selectedModality} onValueChange={setSelectedModality}>
              <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                <SelectValue placeholder="Filter by modality" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modalities</SelectItem>
                <SelectItem value="Strategic (Design Innovation)">1. Strategic (Design Innovation)</SelectItem>
                <SelectItem value="High (Dedicated UX Support)">2. High (Dedicated UX Support)</SelectItem>
                <SelectItem value="Medium (Design Management)">3. Medium (Design Management)</SelectItem>
                <SelectItem value="Low (User Interface QA)">4. Low (User Interface QA)</SelectItem>
                <SelectItem value="Very Low (Ad-hoc Support)">5. Very Low (Ad-hoc Support)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        
        {/* Add Button - Desktop/Tablet Only */}
        {canEdit && (
          <div className="hidden md:block">
            <CustomButton variant="text" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none hover:text-blue-800">
              Add Project
            </CustomButton>
          </div>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <ProjectsList projects={filteredProjects} isLoading={isLoading} onRename={openEditDialog} onArchiveStateChange={openArchiveDialog} onDeleted={fetchData} />
      </div>
      {/* Add Project Modal */}
      <AddProjectModal open={modalOpen} onOpenChange={setModalOpen} onProjectAdded={fetchData} chapters={chapters} />

      {/* Edit Project Modal */}
      <EditProjectModal open={editDialogOpen} onOpenChange={setEditDialogOpen} onProjectUpdated={fetchData} project={selectedProject} chapters={chapters} />

      {/* Archive/Unarchive Confirmation Dialog */}
      <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedProject?.isArchived ? "Unarchive Project" : "Archive Project"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedProject?.isArchived ? `Are you sure you want to unarchive "${selectedProject?.name}"? It will be moved back to active projects.` : `Are you sure you want to archive "${selectedProject?.name}"? It will be moved to the archived section.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isProcessing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchiveProject} disabled={isProcessing}>
              {isProcessing ? "Processing..." : selectedProject?.isArchived ? "Unarchive" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
};
export default ProjectsTab;