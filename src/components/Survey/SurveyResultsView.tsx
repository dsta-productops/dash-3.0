// @ts-nocheck
import React from "react";
import { useNavigate } from "react-router-dom";
import { Copy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";
import MetricsOverview from "./SurveyResults/MetricsOverview";
import NonDigitalMetricsOverview from "./SurveyResults/NonDigitalMetricsOverview";
import SurveyResultsTable from "./SurveyResultsTable";
import ResultsOverviewChart from "./ResultsOverviewChart";
import DeleteConfirmationModal from "@/components/ManageDatabase/DeleteConfirmationModal";
import { useSurveyResults } from "./SurveyResults/useSurveyResults";
import { supabase } from "@/integrations/supabase/client";
interface SurveyResultsViewProps {
  surveyId: string;
  testingType: "prototype" | "system" | "non-digital" | "baseline";
}
const SurveyResultsView: React.FC<SurveyResultsViewProps> = ({
  surveyId,
  testingType
}) => {
  const navigate = useNavigate();
  const {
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
    handleRemarksUpdate,
    rollbackRemarksUpdate
  } = useSurveyResults(surveyId, testingType);

  const handleDuplicateSurvey = async () => {
    if (!surveyInfo) return;

    try {
      // Fetch the full survey data including additional questions
      const { data: surveyData, error } = await supabase
        .from('surveys')
        .select('chapter_id, project_id, testing_type, additional_questions')
        .eq('id', surveyId)
        .single();

      if (error) throw error;

      // Navigate to create survey with pre-filled data
      navigate('/create-survey', {
        state: {
          duplicateFrom: {
            chapterId: surveyData.chapter_id,
            projectId: surveyData.project_id,
            testingType: surveyData.testing_type,
            additionalQuestions: surveyData.additional_questions || []
          }
        }
      });
    } catch (error) {
      console.error('Error duplicating survey:', error);
    }
  };
  if (isLoading) {
    return <div className="space-y-4">
        <Skeleton className="h-10 w-[250px]" />
        <Skeleton className="h-[300px] w-full" />
      </div>;
  }
  if (results.length === 0) {
    return <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 mb-4">
        <p className="text-yellow-700">No survey responses have been collected yet.</p>
      </div>;
  }
  return <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div className="text-left space-y-1">
          <h1 className="text-2xl text-neutral-900 font-medium">Survey Results</h1>
          <p className="text-neutral-600 text-sm">
            {surveyInfo?.projectName} • {surveyInfo?.chapterName}
          </p>
          <p className="text-neutral-600 text-sm">
            <span className="font-semibold">Survey period:</span> {surveyInfo?.startDate && surveyInfo?.endDate ? (() => {
            const startDate = new Date(surveyInfo.startDate).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            });
            const endDate = new Date(surveyInfo.endDate).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            });
            return startDate === endDate ? startDate : `${startDate} - ${endDate}`;
          })() : 'Unknown period'}
          </p>
          <p className="text-neutral-600 text-sm">
            <span className="font-semibold">Remarks:</span> {surveyInfo?.remarks || 'No remarks'}
          </p>
        </div>
        
        <Button
          onClick={handleDuplicateSurvey}
          variant="outline"
          className="flex items-center gap-2"
        >
          <Copy className="h-4 w-4" />
          Duplicate Survey Questions
        </Button>
      </div>
      
      {/* Show metrics overview - for non-digital, show simplified version with CSAT only */}
      {testingType === "non-digital" ? (
        <NonDigitalMetricsOverview results={results} />
      ) : (
        <MetricsOverview results={results} testingType={testingType} />
      )}
      
      {testingType === "non-digital" ? (
        // For non-digital projects, show table directly with section header
        <div className="space-y-4">
          <h2 className="text-lg font-medium text-neutral-900">Individual Responses ({results.length})</h2>
          <Card>
            <CardContent className="p-0">
              <SurveyResultsTable results={results} chartData={chartData} surveyStartDate={surveyInfo?.startDate} onRemarksUpdate={handleRemarksUpdate} onRemarksRollback={rollbackRemarksUpdate} testingType={testingType} />
            </CardContent>
          </Card>
        </div>
      ) : (
        // For digital projects, keep the tab structure
        <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab} className="w-full px-0 bg-transparent">
          <TabsList className="mb-0 justify-start">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="individual">Individual Responses ({results.length})</TabsTrigger>
          </TabsList>
          
          {/* White div to close the gap */}
          <div className="h-px bg-white"></div>
          
          <TabsContent value="overview" className="px-4 pb-4 py-[16px]">
            <div className="space-y-6">
              <Card>
                <CardHeader className="text-left">
                  <CardTitle className="text-lg font-medium">Overall Results</CardTitle>
                  <CardDescription>Average ratings for each standard question.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResultsOverviewChart chartData={chartData} />
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="individual" className="px-4 pb-4 py-[16px]">
            <div>
              <Card>
                <CardContent className="p-0">
                  <SurveyResultsTable results={results} chartData={chartData} surveyStartDate={surveyInfo?.startDate} onRemarksUpdate={handleRemarksUpdate} onRemarksRollback={rollbackRemarksUpdate} testingType={testingType} />
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
      
      <DeleteConfirmationModal isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} onConfirm={handleDeleteSurvey} isLoading={isDeleting} itemType="test result" />
    </div>;
};
export default SurveyResultsView;