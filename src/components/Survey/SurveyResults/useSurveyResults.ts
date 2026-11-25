
// @ts-nocheck

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { processChartData } from "../utils/metricCalculations";
import { deleteSurveyWithResponses } from "@/utils/surveyOperations";

export const useSurveyResults = (surveyId: string, testingType: "prototype" | "system") => {
  const [results, setResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [chartData, setChartData] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [surveyInfo, setSurveyInfo] = useState<{
    projectId: string, 
    projectName: string, 
    chapterName: string, 
    remarks?: string | null,
    startDate?: string,
    endDate?: string
  } | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const navigate = useNavigate();

  const fetchResults = useCallback(async () => {
    if (!surveyId) return;
    
    setIsLoading(true);
    try {
      console.log("🔄 Fetching survey data for surveyId:", surveyId);
      
      const { data: surveyData, error: surveyError } = await supabase
        .from('surveys')
        .select('project_id, project_name, chapter_name, remarks, start_date, end_date, additional_questions')
        .eq('id', surveyId)
        .single();

      if (surveyError) {
        console.error("❌ Error fetching survey data:", surveyError);
        throw surveyError;
      }
      
      if (surveyData) {
        setSurveyInfo({
          projectId: surveyData.project_id,
          projectName: surveyData.project_name,
          chapterName: surveyData.chapter_name,
          remarks: surveyData.remarks,
          startDate: surveyData.start_date,
          endDate: surveyData.end_date
        });
      }
      
      console.log("🔄 Fetching survey responses...");
      const { data, error } = await supabase
        .from('survey_responses')
        .select('id, survey_id, responses, team_remarks, created_at')
        .eq('survey_id', surveyId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error("❌ Error fetching survey responses:", error);
        throw error;
      }
      
      console.log("✅ Fetched survey responses:", data?.length || 0, "responses");
      if (data) {
        data.forEach((response, index) => {
          console.log(`📄 Response ${index + 1} (${response.id}): team_remarks="${response.team_remarks}", feedback="${response.responses.feedback || 'none'}"`);
        });
      }
      
      // Add additional questions to each response
      const responsesWithAdditionalQuestions = (data || []).map(response => ({
        ...response,
        additionalQuestions: surveyData?.additional_questions || []
      }));
      
      setResults(responsesWithAdditionalQuestions);
      
      if (responsesWithAdditionalQuestions.length > 0) {
        setChartData(processChartData(responsesWithAdditionalQuestions, testingType));
      }
    } catch (error) {
      console.error("❌ Error fetching survey results:", error);
      toast.error("Failed to load survey results");
    } finally {
      setIsLoading(false);
    }
  }, [surveyId, testingType]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);
  
  const handleDeleteSurvey = useCallback(async () => {
    setIsDeleting(true);
    try {
      const { success } = await deleteSurveyWithResponses(surveyId);
      
      if (success) {
        toast.success("Test result and project have been deleted", {
          description: "All associated data has been removed from the database"
        });
        
        navigate("/surveys", { replace: true });
      } else {
        toast.error("Failed to delete test result", {
          description: "There was an issue deleting the data"
        });
      }
    } catch (error) {
      console.error("Error deleting survey:", error);
      toast.error("Failed to delete test result");
    } finally {
      setIsDeleting(false);
      setDeleteModalOpen(false);
    }
  }, [surveyId, navigate]);

  const handleRemarksUpdate = useCallback((responseId: string, remarks: string) => {
    console.log(`🔄 handleRemarksUpdate - Response: ${responseId}, New Remarks: "${remarks}"`);
    
    // Update local state immediately for instant UI feedback
    setResults(prev => {
      const updated = prev.map(response => 
        response.id === responseId 
          ? { ...response, team_remarks: remarks || null } 
          : response
      );
      
      console.log(`✅ Local state updated for ${responseId}`);
      return updated;
    });
  }, []);

  const rollbackRemarksUpdate = useCallback((responseId: string, originalRemarks: string | null) => {
    console.log(`🔄 rollbackRemarksUpdate - Response: ${responseId}, Rolling back to: "${originalRemarks}"`);
    
    setResults(prev => {
      const updated = prev.map(response => 
        response.id === responseId 
          ? { ...response, team_remarks: originalRemarks } 
          : response
      );
      
      console.log(`✅ Local state rolled back for ${responseId}`);
      return updated;
    });
  }, []);

  return {
    results,
    isLoading,
    chartData,
    activeTab,
    setActiveTab,
    surveyInfo,
    deleteModalOpen,
    setDeleteModalOpen,
    isDeleting,
    handleDeleteSurvey,
    fetchResults,
    handleRemarksUpdate,
    rollbackRemarksUpdate
  };
};
