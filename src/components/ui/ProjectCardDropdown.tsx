
// @ts-nocheck
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Project } from "@/lib/types";
import { MoreVertical, Archive, ArchiveRestore, Edit, ExternalLink } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import EditProjectModal from "@/components/ManageDatabase/EditProjectModal";
import { toast } from "sonner";
import { updateProject } from "@/services/projectService";
import { useAuth } from "@/contexts/AuthContext";

interface ProjectCardDropdownProps {
  project: Project;
  onArchive?: (projectId: string) => void;
  onUnarchive?: (projectId: string) => void;
  onRename?: (projectId: string, newName: string) => void;
}

const ProjectCardDropdown: React.FC<ProjectCardDropdownProps> = ({
  project,
  onArchive,
  onUnarchive,
  onRename
}) => {
  const { canEdit } = useAuth();
  const [showArchiveDialog, setShowArchiveDialog] = useState(false);
  const [showUnarchiveDialog, setShowUnarchiveDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleArchive = async () => {
    if (onArchive) {
      onArchive(project.id);
    } else {
      setIsProcessing(true);
      try {
        const success = await updateProject(project.id, { isArchived: true });
        if (success) {
          toast.success(`Project "${project.name}" archived successfully`);
          // Redirect or update UI as needed
        } else {
          throw new Error("Failed to archive project");
        }
      } catch (error) {
        console.error("Error archiving project:", error);
        toast.error("Failed to archive project");
      } finally {
        setIsProcessing(false);
      }
    }
    setShowArchiveDialog(false);
  };

  const handleUnarchive = async () => {
    if (onUnarchive) {
      onUnarchive(project.id);
    } else {
      setIsProcessing(true);
      try {
        const success = await updateProject(project.id, { isArchived: false });
        if (success) {
          toast.success(`Project "${project.name}" unarchived successfully`);
          // Redirect or update UI as needed
        } else {
          throw new Error("Failed to unarchive project");
        }
      } catch (error) {
        console.error("Error unarchiving project:", error);
        toast.error("Failed to unarchive project");
      } finally {
        setIsProcessing(false);
      }
    }
    setShowUnarchiveDialog(false);
  };


  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="focus:outline-none">
          <MoreVertical className="h-5 w-5 text-gray-500 hover:text-gray-700" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link to={`/project/${project.id}`} className="flex items-center cursor-pointer">
              <ExternalLink className="mr-2 h-4 w-4" />
              View Project
            </Link>
          </DropdownMenuItem>
          {canEdit && (
            <DropdownMenuItem className="cursor-pointer" onClick={() => setShowEditDialog(true)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit Project
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      
      {/* Archive Confirmation Dialog */}
      <AlertDialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive "{project.name}"? It will be moved to the archived section.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchive}>
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Unarchive Confirmation Dialog */}
      <AlertDialog open={showUnarchiveDialog} onOpenChange={setShowUnarchiveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unarchive Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to unarchive "{project.name}"? It will be moved back to active projects.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnarchive}>
              Unarchive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Edit Project Modal */}
      <EditProjectModal 
        open={showEditDialog} 
        onOpenChange={setShowEditDialog} 
        onProjectUpdated={() => {
          // Refresh the data if callback is provided
          if (onRename) {
            onRename(project.id, project.name);
          }
        }} 
        project={project}
      />
    </>
  );
};

export default ProjectCardDropdown;
