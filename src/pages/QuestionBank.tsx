// @ts-nocheck
import React, { useState, useRef } from "react";
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from "@/components/ui/tabs-like-bookmark";
import SurveyQuestionsTab from "@/components/ManageDatabase/SurveyQuestionsTab";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

const QuestionBank: React.FC = () => {
  const [activeTab, setActiveTab] = useState("ops_impact");
  const addQuestionRef = useRef<(() => void) | null>(null);

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Question Bank</h1>
        <p className="text-gray-600 text-left">Browse and manage survey questions by metric type</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full bg-transparent">
        <div className="flex items-center justify-between">
          <TabsList className="mb-0 justify-start">
            <TabsTrigger value="ops_impact">Ops Impact</TabsTrigger>
            <TabsTrigger value="usability">Usability</TabsTrigger>
            <TabsTrigger value="desirability">Desirability</TabsTrigger>
            <TabsTrigger value="others">Others</TabsTrigger>
          </TabsList>
          <Button variant="ghost" onClick={() => addQuestionRef.current?.()} className="flex items-center gap-2 text-blue-600 hover:text-blue-800 border-0 bg-transparent h-8 px-3 -mt-[10px]">
            <Plus className="h-4" />
            Add Question
          </Button>
        </div>

        <div className="h-px bg-white"></div>

        <TabsContent value="ops_impact" className="px-4 pb-4 py-[16px]">
          <SurveyQuestionsTab defaultMetricType="ops_impact" onAddRef={addQuestionRef} />
        </TabsContent>

        <TabsContent value="usability" className="px-4 pb-4 py-[16px]">
          <SurveyQuestionsTab defaultMetricType="usability" onAddRef={addQuestionRef} />
        </TabsContent>

        <TabsContent value="desirability" className="px-4 pb-4 py-[16px]">
          <SurveyQuestionsTab defaultMetricType="desirability" onAddRef={addQuestionRef} />
        </TabsContent>

        <TabsContent value="others" className="px-4 pb-4 py-[16px]">
          <SurveyQuestionsTab defaultMetricType="others" onAddRef={addQuestionRef} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default QuestionBank;