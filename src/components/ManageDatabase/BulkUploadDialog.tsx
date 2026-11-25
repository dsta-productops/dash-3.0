
// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogDescription,
} from "@/components/ui/alert-dialog";
import { chapters } from "@/lib/data";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { processCSVData } from "@/services/templateService";

import StepIndicator from "./StepIndicator";
import ProjectDetailsStep from "./steps/ProjectDetailsStep";
import TemplateTypeStep from "./steps/TemplateTypeStep";
import FileUploadStep from "./steps/FileUploadStep";
import ReviewStep from "./steps/ReviewStep";

interface BulkUploadDialogProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  currentStep: number;
  setCurrentStep: React.Dispatch<React.SetStateAction<number>>;
  refreshData?: () => void;
}

const BulkUploadDialog: React.FC<BulkUploadDialogProps> = ({
  open,
  onOpenChange,
  currentStep,
  setCurrentStep,
  refreshData
}) => {
  const { toast } = useToast();
  const { isUXSC, isSuperAdmin, supabaseUser } = useAuth();
  const isRestricted = !isUXSC && !isSuperAdmin;
  
  const [testingType, setTestingType] = useState<'prototype' | 'system'>('prototype');
  const [isBaseline, setIsBaseline] = useState<boolean>(false);
  const [selectedAdditionalQuestions, setSelectedAdditionalQuestions] = useState<any[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [testDate, setTestDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [sessionRemarks, setSessionRemarks] = useState<string>('');
  const [fileUploaded, setFileUploaded] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('');
  const [validationResults, setValidationResults] = useState<{
    totalRecords: number;
    validRecords: number;
    hasErrors: boolean;
    errorMessages?: string[];
    fileContent?: string;
    responses?: any[];
  }>({ totalRecords: 0, validRecords: 0, hasErrors: false });
  
  const [submitting, setSubmitting] = useState(false);
  const [chaptersDb, setChaptersDb] = useState<{ id: string, name: string }[]>([]);
  const [projectsDb, setProjectsDb] = useState<{ id: string, name: string, chapter_id: string }[]>([]);

  useEffect(() => {
    const fetchChaptersAndProjects = async () => {
      const { data: chaptersData, error: chaptersError } = await supabase
        .from('chapters')
        .select('*')
        .order('name', { ascending: true });
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .eq('project_status', 'active')
        .order('name', { ascending: true });

      let filteredChapters = chaptersError ? [] : chaptersData || [];
      let filteredProjects = projectsError ? [] : projectsData || [];

      // For restricted users, only show projects tagged to them
      if (isRestricted && supabaseUser) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_project, work_email, email, display_name')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        const onboardingIds: string[] = profile?.onboarding_project || [];
        const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
        const displayName = profile?.display_name;
        let teamProjectIds: string[] = [];

        if (userEmail || displayName) {
          const orFilters: string[] = [];
          if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
          if (displayName) orFilters.push(`name.eq.${displayName}`);

          const { data: nominalData } = await supabase
            .from('nominal_roll')
            .select('id')
            .or(orFilters.join(','))
            .eq('is_archived', false);

          if (nominalData && nominalData.length > 0) {
            const memberIds = nominalData.map(n => n.id);
            const { data: teamData } = await supabase
              .from('project_team_members')
              .select('project_id')
              .in('team_member_id', memberIds);
            teamProjectIds = (teamData || []).map(t => t.project_id);
          }
        }

        const allowedProjectIds = new Set([...onboardingIds, ...teamProjectIds]);
        filteredProjects = filteredProjects.filter(p => allowedProjectIds.has(p.id));
        
        // Only show chapters that have at least one allowed project
        const allowedChapterIds = new Set(filteredProjects.map(p => p.chapter_id));
        filteredChapters = filteredChapters.filter(c => allowedChapterIds.has(c.id));
      }

      setChaptersDb(filteredChapters);
      setProjectsDb(filteredProjects);
    };
    if (open) fetchChaptersAndProjects();
  }, [open, isRestricted, supabaseUser]);

  const chapterProjects = projectsDb.filter(
    p => p.chapter_id === selectedChapterId && (!("is_archived" in p) || !p.is_archived)
  );
  const selectedProject = chapterProjects.find(p => p.id === selectedProjectId);
  const selectedChapter = chaptersDb.find(c => c.id === selectedChapterId);

  const handleCsvUpload = async () => {
    if (currentStep === 4) {
      if (!validationResults.fileContent || 
          validationResults.hasErrors || 
          validationResults.totalRecords === 0 ||
          !validationResults.responses ||
          validationResults.responses.length === 0) {
        toast({
          title: "Invalid Data",
          description: "Please upload a valid file with data.",
          variant: "destructive",
        });
        return;
      }

      setSubmitting(true);
      try {
        // Get the chapter and project names
        const chapterName = selectedChapter?.name || "";
        const projectName = selectedProject?.name || "";
        
        console.log("Saving survey with chapter name:", chapterName, "and project name:", projectName);
        
        const { data: surveyData, error: surveyError } = await supabase
          .from('surveys')
          .insert({
            chapter_id: selectedChapterId,
            chapter_name: chapterName,
            project_id: selectedProjectId,
            project_name: projectName,
            testing_type: isBaseline ? 'baseline' : testingType,
            start_date: new Date(testDate).toISOString(),
            end_date: new Date(testDate).toISOString(),
            remarks: sessionRemarks.trim() || null,
            additional_questions: selectedAdditionalQuestions.length > 0
              ? selectedAdditionalQuestions.map(q => ({
                  id: q.id, text: q.metrics, type: 'custom', metrics: q.metrics, scale: q.scale, metricType: q.metric_type
                }))
              : [],
          })
          .select('id')
          .single();

        if (surveyError) {
          throw new Error(`Failed to create survey: ${surveyError.message}`);
        }

        if (!surveyData || !surveyData.id) {
          throw new Error("Failed to get survey ID after creation");
        }

        const responses = validationResults.responses || [];
        
        for (const response of responses) {
          // Calculate metrics for the response
          let susScore = null;
          let projectedSus = null;
          let csatIndex = null;
          
          if (testingType === 'system') {
            // Calculate SUS for system testing
            const r = typeof response === 'string' ? JSON.parse(response) : response;
            if (r.q1 && r.q2 && r.q3 && r.q4 && r.q5 && r.q6 && r.q7 && r.q8 && r.q9 && r.q10) {
              const oddSum = (r.q1 + r.q3 + r.q5 + r.q7 + r.q9) - 5;
              const evenSum = 25 - (r.q2 + r.q4 + r.q6 + r.q8 + r.q10);
              susScore = (oddSum + evenSum) * 2.5;
              projectedSus = susScore; // Same as SUS for system testing
              
              // Calculate CSAT Index for system testing
              // 1. Convert SUS to 6-point scale: 1 + (SUS * 5 / 100)
              const susOn6Point = 1 + (susScore * 5 / 100);
              const lookAndFeel = r.lookAndFeel || 0;
              const performance = r.performance || 0;
              
              // 2. Take average of 3 metrics (6-point SUS, look and feel, performance)
              // 3. If average >= 5, count as 100%, otherwise 0%
              if (lookAndFeel && performance) {
                const average = (susOn6Point + lookAndFeel + performance) / 3;
                csatIndex = average >= 5 ? 100 : 0;
              }
            }
          } else {
            // Calculate metrics for prototype testing
            const r = typeof response === 'string' ? JSON.parse(response) : response;
            if (r.easeOfUse && r.needs) {
              susScore = (((r.easeOfUse + r.needs) / 2) - 1) * 20;
              projectedSus = susScore; // Same as SUS for prototype testing
              
              // Calculate CSAT Index for prototype testing
              // 1. Take average of 3 prototype questions (user needs, ease of use, look and feel)
              // 2. If average >= 5, count as 100%, otherwise 0%
              if (r.lookAndFeel && r.easeOfUse && r.needs) {
                const average = (r.needs + r.easeOfUse + r.lookAndFeel) / 3;
                csatIndex = average >= 5 ? 100 : 0;
              }
            }
          }
          
          const { error: responseError } = await supabase
            .from('survey_responses')
            .insert({
              survey_id: surveyData.id,
              responses: response,
              chapter_name: chapterName,
              project_name: projectName,
              sus_score: susScore ? Number(susScore.toFixed(1)) : null,
              projected_sus: projectedSus ? Number(projectedSus.toFixed(1)) : null,
              csat_index: csatIndex ? Number(csatIndex.toFixed(1)) : null
            });
            
          if (responseError) {
            throw new Error(`Failed to store response: ${responseError.message}`);
          }
        }

        toast({
          title: "Test Results Added Successfully",
          description: `${responses.length} responses have been uploaded for ${projectName}.`,
        });
        
        onOpenChange(false);
        setCurrentStep(1);
        setSelectedChapterId('');
        setSelectedProjectId('');
        setTestDate(new Date().toISOString().split('T')[0]);
        setSessionRemarks('');
        setFileUploaded(false);
        setSelectedAdditionalQuestions([]);
        setIsBaseline(false);
        setValidationResults({ totalRecords: 0, validRecords: 0, hasErrors: false });
        
        if (refreshData) {
          refreshData();
        }
      } catch (error) {
        console.error("Error submitting data:", error);
        toast({
          title: "Error Adding Results",
          description: error instanceof Error ? error.message : "An unknown error occurred",
          variant: "destructive",
        });
      } finally {
        setSubmitting(false);
      }
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const getStepSummary = (stepNumber: number) => {
    switch (stepNumber) {
      case 1:
        if (selectedChapterId && selectedProjectId) {
          const chapterName = chapters.find(c => c.id === selectedChapterId)?.name;
          const projectName = chapterProjects.find(p => p.id === selectedProjectId)?.name;
          return (
            <p>
              {chapterName} / {projectName} - {new Date(testDate).toLocaleDateString()}
              {sessionRemarks && <span className="block text-sm text-gray-600 mt-1">Remarks: {sessionRemarks}</span>}
            </p>
          );
        }
        return <p>No project details selected</p>;
      
      case 2:
        const typeLabel = testingType === 'prototype' ? 'Prototype Testing' : 'System Testing (SUS)';
        return <p>{isBaseline ? `Baseline - ${typeLabel}` : typeLabel}</p>;
      
      case 3:
        return fileUploaded ? <p>File uploaded: {fileName}</p> : <p>No file uploaded</p>;
      
      default:
        return null;
    }
  };

  return (
    <AlertDialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
      <AlertDialogHeader>
        <AlertDialogTitle className="text-xl font-semibold">Add Test Result</AlertDialogTitle>
        <AlertDialogDescription className="sr-only">
          Upload test result data in CSV format
        </AlertDialogDescription>
      </AlertDialogHeader>
      <button 
        className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
        onClick={() => onOpenChange(false)}
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </button>
      
      <ScrollArea className="flex-1 pr-4 my-4 overflow-y-auto max-h-[calc(90vh-180px)]">
        <div className="mb-6">
          <StepIndicator 
            stepNumber={1} 
            currentStep={currentStep} 
            title="Select Project Details"
            summary={currentStep > 1 ? getStepSummary(1) : undefined}
          >
            {currentStep === 1 && (
              <ProjectDetailsStep 
                selectedChapterId={selectedChapterId}
                setSelectedChapterId={setSelectedChapterId}
                selectedProjectId={selectedProjectId}
                setSelectedProjectId={setSelectedProjectId}
                testDate={testDate}
                setTestDate={setTestDate}
                sessionRemarks={sessionRemarks}
                setSessionRemarks={setSessionRemarks}
                chapters={chaptersDb}
                projects={chapterProjects}
              />
            )}
          </StepIndicator>
          
          <StepIndicator 
            stepNumber={2} 
            currentStep={currentStep} 
            title="Select Template Type"
            summary={currentStep > 2 ? getStepSummary(2) : undefined}
          >
            {currentStep === 2 && (
              <TemplateTypeStep 
                testingType={testingType}
                setTestingType={setTestingType}
                selectedAdditionalQuestions={selectedAdditionalQuestions}
                setSelectedAdditionalQuestions={setSelectedAdditionalQuestions}
                isBaseline={isBaseline}
                setIsBaseline={setIsBaseline}
              />
            )}
          </StepIndicator>
          
          <StepIndicator 
            stepNumber={3} 
            currentStep={currentStep} 
            title="Upload File"
            summary={currentStep > 3 ? getStepSummary(3) : undefined}
          >
            {currentStep === 3 && (
              <FileUploadStep 
                setFileUploaded={setFileUploaded}
                setFileName={setFileName}
                setValidationResults={setValidationResults}
                fileUploaded={fileUploaded}
                fileName={fileName}
                testingType={testingType}
                selectedAdditionalQuestions={selectedAdditionalQuestions}
              />
            )}
          </StepIndicator>

          <StepIndicator 
            stepNumber={4} 
            currentStep={currentStep} 
            title="Review"
            isLastStep={true}
          >
            {currentStep === 4 && (
              <ReviewStep 
                validationResults={validationResults} 
                fileName={fileName}
                testingType={testingType}
              />
            )}
          </StepIndicator>
        </div>
      </ScrollArea>
      
      <AlertDialogFooter>
        {currentStep > 1 && (
          <Button 
            variant="outline" 
            onClick={() => setCurrentStep(currentStep - 1)}
            className="mr-auto"
            disabled={submitting}
          >
            Back
          </Button>
        )}
        <AlertDialogCancel asChild>
          <Button variant="outline" disabled={submitting}>Cancel</Button>
        </AlertDialogCancel>
        <Button 
          onClick={handleCsvUpload}
          disabled={
            submitting ||
            (currentStep === 1 && (!selectedChapterId || !selectedProjectId || !testDate || !sessionRemarks.trim())) ||
            (currentStep === 3 && !fileUploaded) ||
            (currentStep === 4 && (validationResults.hasErrors || validationResults.totalRecords === 0))
          }
        >
          {currentStep < 4 ? "Continue" : submitting ? "Adding..." : "Add Result"}
        </Button>
      </AlertDialogFooter>
      
      <style jsx global>{`
        /* Target asterisks specifically - make them red */
        .text-red-500 {
          color: #ef4444 !important;
        }
        
        /* Target any element containing asterisk text */
        span:contains("*"),
        .required-asterisk,
        label span:last-child,
        [class*="asterisk"] {
          color: #ef4444 !important;
        }
        
        /* More specific targeting for asterisks in labels */
        label .text-red-500,
        .form-label .text-red-500,
        .asterisk {
          color: #ef4444 !important;
        }
        
        /* Target any asterisk character directly */
        .alert-dialog-content *:before,
        .alert-dialog-content *:after {
          color: inherit;
        }
        
        /* Ensure asterisks in the modal are red */
        .alert-dialog-content label *,
        .alert-dialog-content .form-label * {
          color: inherit;
        }
        
        .alert-dialog-content label .asterisk,
        .alert-dialog-content .form-label .asterisk,
        .alert-dialog-content [data-asterisk="true"] {
          color: #ef4444 !important;
        }
      `}</style>
    </AlertDialogContent>
  );
};

export default BulkUploadDialog;
