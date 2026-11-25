
// @ts-nocheck
import * as React from "react";
import * as DateFns from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import * as LucideReact from "lucide-react";
import SurveyLinkModal from "./SurveyLinkModal";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import * as ReactRouterDOM from "react-router-dom";
import { Badge } from "@/components/ui/badge";

const { useState, useEffect } = React;
const { format } = DateFns;
const { Share2, BarChart3 } = LucideReact;
const { useNavigate } = ReactRouterDOM;

interface Survey {
  id: string;
  project_id: string;
  project_name: string;
  chapter_id: string;
  chapter_name: string;
  start_date: string;
  end_date: string;
  testing_type: string;
  remarks?: string;
}

const OngoingSurveys: React.FC = () => {
  const [selectedSurvey, setSelectedSurvey] = useState<Survey | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchOngoingSurveys();
  }, []);

  const fetchOngoingSurveys = async () => {
    setIsLoading(true);
    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('surveys')
        .select('*')
        .gt('end_date', now)
        .order('start_date', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      
      setSurveys(data || []);
    } catch (error) {
      console.error('Error fetching ongoing surveys:', error);
      toast({
        title: 'Error',
        description: 'Failed to load ongoing surveys.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewSurvey = (survey: Survey) => {
    setSelectedSurvey(survey);
    setModalOpen(true);
  };

  const handleViewResults = (survey: Survey) => {
    navigate(`/surveys`, {
      state: {
        viewResults: true,
        surveyId: survey.id
      }
    });
  };

  const getSurveyLink = (surveyId: string) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/survey?id=${surveyId}&type=${selectedSurvey?.testing_type}&name=${encodeURIComponent(selectedSurvey?.project_name || '')}`;
  };
  
  const closeModal = () => {
    setModalOpen(false);
  };

  // Helper to render the test type badge with updated variants
  const renderTestTypeBadge = (testingType: string, projectType?: string) => {
    const type = testingType.toLowerCase();
    
    if (projectType === 'non-digital') {
      return <Badge variant="secondary">Non-digital</Badge>;
    }
    
    if (type === 'baseline') {
      return <Badge variant="baseline">Baseline</Badge>;
    }
    
    const isPrototype = type === 'prototype';
    return (
      <Badge variant={isPrototype ? "prototype" : "system"}>
        {isPrototype ? 'Prototype' : 'System'}
      </Badge>
    );
  };

  return (
    <div className="mt-8">
      <h2 className="text-xl font-semibold mb-4 text-left">Ongoing Surveys</h2>
      
      <div className="rounded-md border">
        <Table>
          <TableHeader className="bg-[#F0F0F0]">
            <TableRow>
              <TableHead className="text-black text-base font-bold">Project</TableHead>
              <TableHead className="text-black text-base font-bold">Chapter</TableHead>
              <TableHead className="text-black text-base font-bold">Test Type</TableHead>
              <TableHead className="text-black text-base font-bold">Start Date</TableHead>
              <TableHead className="text-black text-base font-bold">End Date</TableHead>
              <TableHead className="text-black text-base font-bold">Actions</TableHead>
              <TableHead className="text-black text-base font-bold w-[200px]">Remarks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="bg-white">
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <span className="text-gray-500">Loading ongoing surveys...</span>
                </TableCell>
              </TableRow>
            ) : surveys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <span className="text-gray-500">No ongoing surveys at the moment</span>
                </TableCell>
              </TableRow>
            ) : (
              surveys.map((survey) => (
                <TableRow key={survey.id}>
                  <TableCell className="font-normal text-base">{survey.project_name}</TableCell>
                  <TableCell className="font-normal text-base">{survey.chapter_name}</TableCell>
                  <TableCell className="font-normal text-base">
                    {renderTestTypeBadge(survey.testing_type)}
                  </TableCell>
                  <TableCell className="font-normal text-base">
                    {format(new Date(survey.start_date), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell className="font-normal text-base">
                    {format(new Date(survey.end_date), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-row space-x-4">
                      <button 
                        className="text-blue-600 hover:text-blue-800" 
                        onClick={(e) => {
                          e.preventDefault();
                          handleViewSurvey(survey);
                        }}
                        title="Survey Link"
                      >
                        <Share2 size={20} />
                      </button>
                      <button 
                        className="text-blue-600 hover:text-blue-800" 
                        onClick={(e) => {
                          e.preventDefault();
                          handleViewResults(survey);
                        }}
                        title="View Results"
                      >
                        <BarChart3 size={20} />
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="font-normal text-base w-[200px]">
                    <div className="whitespace-normal break-words">
                      {survey.remarks || "-"}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      {selectedSurvey && (
        <SurveyLinkModal
          isOpen={modalOpen}
          onClose={closeModal}
          projectName={selectedSurvey.project_name}
          surveyLink={getSurveyLink(selectedSurvey.id)}
          testingType={selectedSurvey.testing_type as any}
          surveyId={selectedSurvey.id}
        />
      )}
    </div>
  );
};

export default OngoingSurveys;
