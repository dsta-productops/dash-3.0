// @ts-nocheck

import React, { useState } from "react";
import { MoreVertical, Share2, BarChart3, Trash2, Edit, Copy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import SortIcon from "@/components/ui/SortIcon";
import PaginationControl from "@/components/ui/PaginationControl";
import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import EditSurveyModal from "./EditSurveyModal";
import EditRemarksModal from "./EditRemarksModal";
interface Survey {
  id: string;
  project_id: string;
  project_name: string;
  chapter_id: string;
  chapter_name: string;
  portfolio_id?: string;
  portfolio_name?: string;
  start_date: string;
  end_date: string;
  testing_type: string;
  remarks?: string;
  response_count?: number;
  created_at?: string;
  project_type?: string;
}
type SortField = 'testing_type' | 'start_date' | 'end_date';
type SortOrder = 'asc' | 'desc';
interface SurveysTableProps {
  surveys: Survey[];
  isLoading: boolean;
  isPastSurveys: boolean;
  onViewSurvey: (survey: Survey) => void;
  onViewResults: (survey: Survey) => void;
  onSurveyUpdated?: () => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  itemsPerPage: number;
  onItemsPerPageChange: (value: number) => void;
  totalItems: number;
  sortField: SortField | null;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
}
const SurveysTable: React.FC<SurveysTableProps> = ({
  surveys,
  isLoading,
  isPastSurveys,
  onViewSurvey,
  onViewResults,
  onSurveyUpdated,
  currentPage,
  totalPages,
  onPageChange,
  itemsPerPage,
  onItemsPerPageChange,
  totalItems,
  sortField,
  sortOrder,
  onSort
}) => {
  const navigate = useNavigate();
  const {
    toast
  } = useToast();
  const [deletingSurveyId, setDeletingSurveyId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [surveyToDelete, setSurveyToDelete] = useState<Survey | null>(null);
  const [editSurveyModalOpen, setEditSurveyModalOpen] = useState(false);
  const [editRemarksModalOpen, setEditRemarksModalOpen] = useState(false);
  const [surveyToEdit, setSurveyToEdit] = useState<Survey | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Helper to render the test type badge
  const renderTestTypeBadge = (testingType: string, projectType?: string) => {
    const type = testingType.toLowerCase();
    
    if (projectType === 'non-digital') {
      return <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs font-medium">
          Non-digital
        </Badge>;
    }

    if (type === 'baseline') {
      return <Badge variant="baseline" className="rounded-full px-3 py-1 text-xs font-medium">
          Baseline
        </Badge>;
    }
    
    const isPrototype = type === 'prototype';
    return <Badge variant={isPrototype ? "prototype" : "system"} className="rounded-full px-3 py-1 text-xs font-medium">
        {isPrototype ? 'Prototype' : 'System'}
      </Badge>;
  };
  const handleProjectClick = (projectId: string) => {
    navigate(`/project/${projectId}`);
  };
  const handleChapterClick = (chapterId: string) => {
    navigate(`/chapter/${chapterId}`);
  };
  const handlePortfolioClick = (portfolioId: string) => {
    navigate(`/portfolio/${portfolioId}`);
  };

  // Check if a survey was manually uploaded
  // A more reliable method: manually uploaded surveys typically have start_date significantly different from created_at
  // or were uploaded with historical data (start_date before created_at)
  const isManuallyUploaded = (survey: Survey): boolean => {
    if (!survey.created_at) {
      // If no created_at timestamp, check if start_date is in the past (more than 1 day ago)
      const daysSinceStart = (Date.now() - new Date(survey.start_date).getTime()) / (1000 * 60 * 60 * 24);
      return daysSinceStart > 1;
    }
    
    const createdAt = new Date(survey.created_at);
    const startDate = new Date(survey.start_date);
    
    // If start date is before creation date, it's definitely manually uploaded
    if (startDate < createdAt) return true;
    
    // If start date is more than 2 hours after creation, likely manually uploaded
    const diffInHours = (startDate.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    return diffInHours > 2;
  };

  const handleDuplicateQuestions = async (survey: Survey) => {
    try {
      // Fetch the survey's additional questions
      const { data: surveyData, error } = await supabase
        .from('surveys')
        .select('additional_questions, testing_type')
        .eq('id', survey.id)
        .single();

      if (error) throw error;

      // Navigate to create survey with pre-filled data
      navigate('/create-survey', {
        state: {
          duplicateFrom: {
            projectId: survey.project_id,
            chapterId: survey.chapter_id,
            testingType: surveyData.testing_type,
            additionalQuestions: surveyData.additional_questions || []
          }
        }
      });
    } catch (error) {
      console.error('Error fetching survey questions:', error);
      toast({
        title: 'Error',
        description: 'Failed to duplicate survey questions. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const handleDeleteSurvey = async (surveyId: string) => {
    setDeletingSurveyId(surveyId);
    try {
      // Delete survey responses first (due to foreign key constraints)
      const {
        error: responsesError
      } = await supabase.from('survey_responses').delete().eq('survey_id', surveyId);
      if (responsesError) {
        throw responsesError;
      }

      // Delete survey metrics
      const {
        error: metricsError
      } = await supabase.from('survey_metrics').delete().eq('survey_id', surveyId);
      if (metricsError) {
        throw metricsError;
      }

      // Delete the survey itself
      const {
        error: surveyError
      } = await supabase.from('surveys').delete().eq('id', surveyId);
      if (surveyError) {
        throw surveyError;
      }
      toast({
        title: 'Success',
        description: 'Survey deleted successfully.'
      });
      if (onSurveyUpdated) {
        onSurveyUpdated();
      }
    } catch (error) {
      console.error('Error deleting survey:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete survey. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setDeletingSurveyId(null);
    }
  };
  return <div className="rounded-lg">
      <div className="rounded-md border">
        <Table>
          <TableHeader className="bg-[#F0F0F0]">
            <TableRow>
              <TableHead className="text-black text-base font-bold bg-gray-200 font-semibold w-[200px]">Project</TableHead>
              <TableHead className="text-black text-base font-bold bg-gray-200 font-semibold w-[150px]">Portfolio</TableHead>
              <TableHead onClick={() => onSort('testing_type')} className="text-black text-base font-bold cursor-pointer bg-gray-200 w-[120px] whitespace-nowrap">
                <div className=" font-semibold flex items-center bg-gray-200">
                  Test Type
                  <SortIcon active={sortField === 'testing_type'} />
                </div>
              </TableHead>
              <TableHead onClick={() => onSort('start_date')} className="text-black text-base font-bold cursor-pointer bg-gray-200 w-[120px] whitespace-nowrap">
                <div className="flex items-center bg-gray-200 py-[8px] font-semibold">
                  Start Date
                  <SortIcon active={sortField === 'start_date'} />
                </div>
              </TableHead>
              <TableHead onClick={() => onSort('end_date')} className="text-black text-base font-bold cursor-pointer bg-gray-200 w-[120px] whitespace-nowrap">
                <div className="flex items-center font-semibold">
                  End Date
                  <SortIcon active={sortField === 'end_date'} />
                </div>
              </TableHead>
              <TableHead className="text-black text-base font-bold w-[60px] bg-gray-200 font-semibold">Users</TableHead>
              <TableHead className="text-black text-base font-bold bg-gray-200 font-semibold">Remarks</TableHead>
              <TableHead className="text-black text-base font-bold bg-gray-200 font-semibold w-[50px]">
            </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="bg-white">
            {surveys.length === 0 ? <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  {isLoading ? <span className="text-gray-500">Loading surveys...</span> : <span className="text-gray-500">
                      {isPastSurveys ? "No past surveys found" : "No ongoing surveys at the moment"}
                    </span>}
                </TableCell>
              </TableRow> : surveys.map(survey => <TableRow key={survey.id}>
                  <TableCell className="font-normal text-base text-left">
                    <button onClick={() => handleProjectClick(survey.project_id)} className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer transition-colors text-left">
                      {survey.project_name}
                    </button>
                  </TableCell>
                  <TableCell className="font-normal text-base text-left">
                    {survey.portfolio_name && survey.portfolio_id ? <button onClick={() => handlePortfolioClick(survey.portfolio_id)} className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer transition-colors text-left">
                        {survey.portfolio_name}
                      </button> : <button onClick={() => handleChapterClick(survey.chapter_id)} className="text-blue-600 hover:text-blue-800 hover:underline cursor-pointer transition-colors text-left">
                        {survey.chapter_name}
                      </button>}
                  </TableCell>
                  <TableCell className="font-normal text-base text-left">
                    {renderTestTypeBadge(survey.testing_type, survey.project_type)}
                  </TableCell>
                  <TableCell className="font-normal text-base text-left">
                    {format(new Date(survey.start_date), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell className="font-normal text-base text-left">
                    {format(new Date(survey.end_date), 'dd MMM yyyy')}
                  </TableCell>
                  <TableCell className="font-normal text-base text-left">
                    {survey.response_count}
                  </TableCell>
                  <TableCell className="font-normal text-base text-left max-w-[300px]">
                    <div className="whitespace-normal break-words text-sm">
                      {survey.remarks || "-"}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <DropdownMenu open={openDropdownId === survey.id} onOpenChange={open => setOpenDropdownId(open ? survey.id : null)}>
                      <DropdownMenuTrigger asChild>
                        <button className="text-black hover:bg-gray-200 hover:rounded-full p-1.5 transition-all" title="Actions">
                          <MoreVertical size={20} className="text-black" />
                        </button>
                      </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-auto min-w-48 max-w-64">
                         {!isPastSurveys && <DropdownMenuItem onClick={e => {
                    e.preventDefault();
                    onViewResults(survey);
                  }} className="flex items-center gap-2">
                            <BarChart3 className="h-4 w-4" />
                            View survey results
                          </DropdownMenuItem>}
                          {!isPastSurveys && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     setSurveyToEdit(survey);
                     setEditSurveyModalOpen(true);
                   }} className="flex items-center gap-2">
                              <Edit className="h-4 w-4" />
                              Edit session info
                            </DropdownMenuItem>}
                          {!isPastSurveys && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     handleDuplicateQuestions(survey);
                   }} className="flex items-center gap-2">
                             <Copy className="h-4 w-4" />
                             Duplicate survey questions
                          </DropdownMenuItem>}
                          {!isPastSurveys && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     onViewSurvey(survey);
                   }} className="flex items-center gap-2">
                              <Share2 className="h-4 w-4" />
                              Share survey
                            </DropdownMenuItem>}
                          {!isPastSurveys && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     setSurveyToDelete(survey);
                     setDeleteDialogOpen(true);
                   }} className="flex items-center gap-2 text-red-600 focus:text-red-600" disabled={deletingSurveyId === survey.id}>
                             <Trash2 className="h-4 w-4" />
                             Delete survey
                           </DropdownMenuItem>}
                          {isPastSurveys && <DropdownMenuItem onClick={e => {
                    e.preventDefault();
                    onViewResults(survey);
                  }} className="flex items-center gap-2">
                           <BarChart3 className="h-4 w-4" />
                           View survey results
                         </DropdownMenuItem>}
                         {isPastSurveys && !isManuallyUploaded(survey) && <DropdownMenuItem onClick={e => {
                    e.preventDefault();
                    setSurveyToEdit(survey);
                    setEditSurveyModalOpen(true);
                  }} className="flex items-center gap-2">
                             <Edit className="h-4 w-4" />
                             Edit session info
                           </DropdownMenuItem>}
                          {isPastSurveys && isManuallyUploaded(survey) && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     setSurveyToEdit(survey);
                     setEditRemarksModalOpen(true);
                   }} className="flex items-center gap-2">
                              <Edit className="h-4 w-4" />
                              Edit remarks
                            </DropdownMenuItem>}
                         {isPastSurveys && <DropdownMenuItem onClick={e => {
                    e.preventDefault();
                    handleDuplicateQuestions(survey);
                  }} className="flex items-center gap-2">
                           <Copy className="h-4 w-4" />
                           Duplicate survey questions
                         </DropdownMenuItem>}
                         {isPastSurveys && <DropdownMenuItem onClick={e => {
                     e.preventDefault();
                     setSurveyToDelete(survey);
                     setDeleteDialogOpen(true);
                   }} className="flex items-center gap-2 text-red-600 focus:text-red-600" disabled={deletingSurveyId === survey.id}>
                              <Trash2 className="h-4 w-4" />
                              Delete survey results
                            </DropdownMenuItem>}
                       </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>)}
          </TableBody>
        </Table>
      </div>
      
      {totalPages > 1 && <PaginationControl currentPage={currentPage} totalPages={totalPages} onPageChange={onPageChange} itemsPerPage={itemsPerPage} onItemsPerPageChange={onItemsPerPageChange} totalItems={totalItems} />}
      
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Survey</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this survey for "{surveyToDelete?.project_name}"? 
              This action cannot be undone and will remove all associated responses and metrics.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
            setDeleteDialogOpen(false);
            setSurveyToDelete(null);
          }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => {
            if (surveyToDelete) {
              handleDeleteSurvey(surveyToDelete.id);
            }
            setDeleteDialogOpen(false);
            setSurveyToDelete(null);
          }} className="bg-red-600 hover:bg-red-700" disabled={deletingSurveyId !== null}>
              {deletingSurveyId ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <EditSurveyModal 
        isOpen={editSurveyModalOpen} 
        onClose={() => {
          setEditSurveyModalOpen(false);
          setSurveyToEdit(null);
        }} 
        survey={surveyToEdit} 
        onSurveyUpdated={onSurveyUpdated}
        isManuallyUploaded={surveyToEdit ? isManuallyUploaded(surveyToEdit) : false}
      />

      <EditRemarksModal isOpen={editRemarksModalOpen} onClose={() => {
      setEditRemarksModalOpen(false);
      setSurveyToEdit(null);
    }} survey={surveyToEdit} onSurveyUpdated={() => {
      setOpenDropdownId(null);
      onSurveyUpdated?.();
    }} />
    </div>;
};
export default SurveysTable;