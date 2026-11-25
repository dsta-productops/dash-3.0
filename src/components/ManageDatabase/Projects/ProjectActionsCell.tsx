// @ts-nocheck
import React, { useState } from "react";
import { Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { deleteProject } from "@/services/projectService";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface Project {
  id: string;
  name: string;
  isArchived: boolean;
}
interface ProjectActionsCellProps {
  project: Project;
  onRename: (project: Project) => void;
  onArchiveStateChange: (project: Project) => void;
  onDeleted?: () => void;
}
const ProjectActionsCell: React.FC<ProjectActionsCellProps> = ({
  project,
  onRename,
  onArchiveStateChange,
  onDeleted
}) => {
  const { isSuperAdmin, canEdit } = useAuth();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const success = await deleteProject(project.id);
      if (success) {
        toast.success(`Project "${project.name}" deleted successfully`);
        onDeleted?.();
      } else {
        toast.error("Failed to delete project");
      }
    } catch (error) {
      console.error("Error deleting project:", error);
      toast.error("Failed to delete project");
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  return (
    <>
      <div className="flex items-center justify-start space-x-1">
        {canEdit && (
          <Button variant="ghost" size="icon" onClick={() => onRename(project)} className="h-8 w-8 rounded-full hover:bg-gray-200">
            <Edit className="h-4 w-4" />
          </Button>
        )}
        {isSuperAdmin && (
          <Button variant="ghost" size="icon" onClick={() => setShowDeleteDialog(true)} className="h-8 w-8 rounded-full hover:bg-red-100 text-red-500 hover:text-red-700">
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete "{project.name}"? This will also delete all associated surveys, responses, and metrics. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
export default ProjectActionsCell;