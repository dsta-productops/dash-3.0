
// @ts-nocheck

import { useState, useEffect, useCallback } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { toast } from "sonner";
import { deleteSurveyWithResponses } from "@/utils/surveyOperations";
import { fetchProjectTestingSessions } from './services/testingSessionsService';
import { TestingSession } from './types/testingSessions';

export const useTestingSessions = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(true);
  const [testingSessions, setTestingSessions] = useState<TestingSession[]>([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const fetchTestingSessions = useCallback(async () => {
    if (!projectId) {
      console.error("useTestingSessions - No project ID available");
      return;
    }
    
    setIsLoading(true);
    try {
      console.log("useTestingSessions - Fetching project testing sessions for:", projectId);
      const { pastSessions, ongoingSessions } = await fetchProjectTestingSessions(projectId);
      
      console.log("useTestingSessions - Fetched sessions:", { 
        pastSessions: pastSessions.length, 
        ongoingSessions: ongoingSessions.length 
      });
      
      // Combine past and ongoing sessions
      const allSessions = [...ongoingSessions, ...pastSessions];
      
      // Sort sessions with active ones first, then by date (most recent first)
      allSessions.sort((a, b) => {
        // Active sessions first
        if ((a.status === 'active' || a.isActive) && !(b.status === 'active' || b.isActive)) {
          return -1;
        }
        if (!(a.status === 'active' || a.isActive) && (b.status === 'active' || b.isActive)) {
          return 1;
        }
        // Then sort by date (most recent first)
        return new Date(b.startDate || b.date).getTime() - 
               new Date(a.startDate || a.date).getTime();
      });
      
      console.log(`useTestingSessions - Total sessions: ${allSessions.length}`);
      setTestingSessions(allSessions);
    } catch (error) {
      console.error("useTestingSessions - Error fetching sessions:", error);
      toast.error("Error loading testing sessions");
      setTestingSessions([]);
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);
  
  useEffect(() => {
    fetchTestingSessions();
  }, [fetchTestingSessions, location]);
  
  const handleDeleteClick = useCallback((id: string) => {
    setDeletingItemId(id);
    setDeleteModalOpen(true);
  }, []);
  
  const handleConfirmDelete = useCallback(async () => {
    if (!deletingItemId) return;
    
    setIsDeleting(true);
    try {
      const { success } = await deleteSurveyWithResponses(deletingItemId);
      
      if (success) {
        toast.success("Test result has been deleted", {
          description: "All related data has been removed from the database"
        });
        
        fetchTestingSessions();
      } else {
        toast.error("Failed to delete test result", {
          description: "There was an issue removing data from the database"
        });
      }
    } catch (error) {
      console.error("Error deleting test result:", error);
      toast.error("Failed to delete test result");
    } finally {
      setIsDeleting(false);
      setDeleteModalOpen(false);
      setDeletingItemId(null);
    }
  }, [deletingItemId, fetchTestingSessions]);
  
  return {
    testingSessions,
    isLoading,
    deleteModalOpen,
    setDeleteModalOpen,
    isDeleting,
    handleDeleteClick,
    handleConfirmDelete
  };
};
