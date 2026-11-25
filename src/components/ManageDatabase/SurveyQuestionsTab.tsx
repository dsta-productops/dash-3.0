// @ts-nocheck
import React, { useState, useEffect } from "react";
import { MoreVertical, Plus, Edit, Trash2 } from "lucide-react";
import SortIcon from "@/components/ui/SortIcon";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
interface QuestionTemplate {
  id: string;
  text: string;
  type: string;
  low_label: string | null;
  high_label: string | null;
  metrics: string;
  scale: number | null;
  metric_type: string;
  created_at: string;
  updated_at: string | null;
}
interface CustomQuestion {
  metrics: string;
  question: string;
  scale: number;
  metricType: 'usability' | 'desirability' | 'ops_impact' | 'others';
  scaleAnchors: {
    low: string;
    high: string;
  };
}
interface SurveyQuestionsTabProps {
  defaultMetricType?: string;
  onAddRef?: React.MutableRefObject<(() => void) | null>;
}

const SurveyQuestionsTab: React.FC<SurveyQuestionsTabProps> = ({ defaultMetricType, onAddRef }) => {
  const {
    toast
  } = useToast();
  const [questions, setQuestions] = useState<QuestionTemplate[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<QuestionTemplate[]>([]);
  const [questionUsageFreq, setQuestionUsageFreq] = useState<{
    [key: string]: number;
  }>({});
  const [metricTypeFilter, setMetricTypeFilter] = useState<string>(defaultMetricType || 'all');
  const [sortByUsage, setSortByUsage] = useState<'asc' | 'desc' | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);

  // Expose the add action to parent via ref
  useEffect(() => {
    if (onAddRef) {
      onAddRef.current = () => setShowAddModal(true);
    }
  }, [onAddRef]);
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionTemplate | null>(null);
  const [customQuestion, setCustomQuestion] = useState<CustomQuestion>({
    metrics: '',
    question: '',
    scale: 6,
    metricType: 'others',
    scaleAnchors: {
      low: '',
      high: ''
    }
  });

  // Fetch questions from database and calculate usage frequency
  const fetchQuestions = async () => {
    try {
      setLoading(true);
      const {
        data,
        error
      } = await supabase.from('custom_question_templates').select('*').order('created_at', {
        ascending: false
      });
      if (error) throw error;
      setQuestions(data || []);
      setFilteredQuestions(data || []);

      // Calculate usage frequency for each question
      await calculateUsageFrequency();
    } catch (error) {
      console.error('Error fetching questions:', error);
      toast({
        title: "Error",
        description: "Failed to load questions.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Calculate how many times each question is used across all surveys
  const calculateUsageFrequency = async () => {
    try {
      const {
        data: surveys,
        error
      } = await supabase.from('surveys').select('additional_questions');
      if (error) throw error;
      const usageCount: {
        [key: string]: number;
      } = {};
      surveys?.forEach(survey => {
        const additionalQuestions = survey.additional_questions || [];
        additionalQuestions.forEach((question: any) => {
          // Count based on question text to match template questions
          const questionText = question.text;
          if (questionText) {
            usageCount[questionText] = (usageCount[questionText] || 0) + 1;
          }
        });
      });
      setQuestionUsageFreq(usageCount);
    } catch (error) {
      console.error('Error calculating usage frequency:', error);
    }
  };
  useEffect(() => {
    fetchQuestions();
  }, []);

  // Filter and sort questions based on metric type and usage frequency
  useEffect(() => {
    let filtered = metricTypeFilter === 'all' ? [...questions] : questions.filter(q => q.metric_type === metricTypeFilter);

    // Apply usage frequency sorting if active
    if (sortByUsage) {
      filtered.sort((a, b) => {
        const aUsage = questionUsageFreq[a.text] || 0;
        const bUsage = questionUsageFreq[b.text] || 0;
        return sortByUsage === 'asc' ? aUsage - bUsage : bUsage - aUsage;
      });
    }
    setFilteredQuestions(filtered);
  }, [questions, metricTypeFilter, sortByUsage, questionUsageFreq]);

  // Handle usage frequency sorting
  const handleUsageSort = () => {
    if (sortByUsage === null) {
      setSortByUsage('desc'); // First click: highest to lowest
    } else if (sortByUsage === 'desc') {
      setSortByUsage('asc'); // Second click: lowest to highest
    } else {
      setSortByUsage(null); // Third click: reset to original order
    }
  };
  const resetForm = () => {
    setCustomQuestion({
      metrics: '',
      question: '',
      scale: 6,
      metricType: 'others',
      scaleAnchors: {
        low: '',
        high: ''
      }
    });
  };
  const handleAddQuestion = async () => {
    if (!customQuestion.metrics.trim() || !customQuestion.question.trim() || !customQuestion.scaleAnchors.low.trim() || !customQuestion.scaleAnchors.high.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields: metric name, question, and scale anchors.",
        variant: "destructive"
      });
      return;
    }
    try {
      const {
        error
      } = await supabase.from('custom_question_templates').insert({
        text: customQuestion.question,
        type: `custom${customQuestion.scale}`,
        low_label: customQuestion.scaleAnchors.low || null,
        high_label: customQuestion.scaleAnchors.high || null,
        metrics: customQuestion.metrics,
        scale: customQuestion.scale,
        metric_type: customQuestion.metricType
      });
      if (error) throw error;
      toast({
        title: "Success",
        description: "Question added successfully."
      });
      resetForm();
      setShowAddModal(false);
      fetchQuestions();
    } catch (error) {
      console.error('Error adding question:', error);
      toast({
        title: "Error",
        description: "Failed to add question.",
        variant: "destructive"
      });
    }
  };
  const handleEditQuestion = async () => {
    if (!selectedQuestion || !customQuestion.metrics.trim() || !customQuestion.question.trim() || !customQuestion.scaleAnchors.low.trim() || !customQuestion.scaleAnchors.high.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields: metric name, question, and scale anchors.",
        variant: "destructive"
      });
      return;
    }
    try {
      const {
        error
      } = await supabase.from('custom_question_templates').update({
        text: customQuestion.question,
        type: `custom${customQuestion.scale}`,
        low_label: customQuestion.scaleAnchors.low || null,
        high_label: customQuestion.scaleAnchors.high || null,
        metrics: customQuestion.metrics,
        scale: customQuestion.scale,
        metric_type: customQuestion.metricType,
        updated_at: new Date().toISOString()
      }).eq('id', selectedQuestion.id);
      if (error) throw error;
      toast({
        title: "Success",
        description: "Question updated successfully."
      });
      resetForm();
      setShowEditModal(false);
      setSelectedQuestion(null);
      fetchQuestions();
    } catch (error) {
      console.error('Error updating question:', error);
      toast({
        title: "Error",
        description: "Failed to update question.",
        variant: "destructive"
      });
    }
  };
  const handleDeleteQuestion = async () => {
    if (!selectedQuestion) return;
    try {
      const {
        error
      } = await supabase.from('custom_question_templates').delete().eq('id', selectedQuestion.id);
      if (error) throw error;
      toast({
        title: "Success",
        description: "Question deleted successfully."
      });
      setShowDeleteAlert(false);
      setSelectedQuestion(null);
      fetchQuestions();
    } catch (error) {
      console.error('Error deleting question:', error);
      toast({
        title: "Error",
        description: "Failed to delete question.",
        variant: "destructive"
      });
    }
  };
  const openEditModal = (question: QuestionTemplate) => {
    setSelectedQuestion(question);
    setCustomQuestion({
      metrics: question.metrics,
      question: question.text,
      scale: question.scale || 6,
      metricType: question.metric_type as 'usability' | 'desirability' | 'ops_impact' | 'others',
      scaleAnchors: {
        low: question.low_label || '',
        high: question.high_label || ''
      }
    });
    setShowEditModal(true);
  };
  const openDeleteAlert = (question: QuestionTemplate) => {
    setSelectedQuestion(question);
    setShowDeleteAlert(true);
  };
  const formatScaleAnchors = (lowLabel: string | null, highLabel: string | null) => {
    if (!lowLabel && !highLabel) return "No anchors";
    if (lowLabel && highLabel) return `${lowLabel} - ${highLabel}`;
    if (lowLabel) return `Low: ${lowLabel}`;
    if (highLabel) return `High: ${highLabel}`;
    return "No anchors";
  };
  const formatMetricType = (type: string) => {
    switch (type) {
      case 'usability':
        return 'Usability';
      case 'desirability':
        return 'Desirability';
      case 'ops_impact':
        return 'Ops Impact';
      case 'others':
        return 'Others';
      default:
        return type;
    }
  };
  return <div className="space-y-6">
      {!defaultMetricType && (
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div>
              <Label htmlFor="metricFilter" className=" text-gray-700">Filter by Metric Type</Label>
              <Select value={metricTypeFilter} onValueChange={setMetricTypeFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="usability">Usability</SelectItem>
                  <SelectItem value="desirability">Desirability</SelectItem>
                  <SelectItem value="ops_impact">Ops Impact</SelectItem>
                  <SelectItem value="others">Others</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 text-blue-600 bg-transparent hover:bg-gray-200 hover:text-blue-800">
            <Plus className="h-4" />
            Add Question
          </Button>
        </div>
      )}

      <div className="bg-white rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-semibold bg-gray-200">Metric Name</TableHead>
              <TableHead className="font-semibold bg-gray-200">Question</TableHead>
              <TableHead className="font-semibold bg-gray-200">Scale Anchors</TableHead>
              <TableHead className="font-semibold bg-gray-200">Metric Type</TableHead>
              <TableHead className="w-[100px] font-semibold bg-gray-200">
                <button onClick={handleUsageSort} className="flex items-center hover:text-gray-600">
                  Usage Freq.
                  <SortIcon active={sortByUsage !== null} />
                </button>
              </TableHead>
              <TableHead className="w-[100px] font-semibold bg-gray-200">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  Loading survey questions...
                </TableCell>
              </TableRow> : filteredQuestions.length === 0 ? <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  <div className="text-gray-500">
                    {questions.length === 0 ? <>
                        <p>No custom questions found.</p>
                        <p className="text-sm">Click "Add Question" to create your first custom question.</p>
                      </> : <>
                        <p>No questions found for the selected filter.</p>
                        <p className="text-sm">Try selecting a different metric type.</p>
                      </>}
                  </div>
                </TableCell>
              </TableRow> : filteredQuestions.map(question => <TableRow key={question.id}>
                  <TableCell className="font-medium text-sm">{question.metrics}</TableCell>
                  <TableCell className="max-w-md text-sm">
                    <div className="whitespace-normal break-words" title={question.text}>
                      {question.text}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm whitespace-normal">{formatScaleAnchors(question.low_label, question.high_label)}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${question.metric_type === 'usability' ? 'bg-blue-100 text-blue-800' : question.metric_type === 'desirability' ? 'bg-green-100 text-green-800' : question.metric_type === 'ops_impact' ? 'bg-purple-100 text-purple-800' : question.metric_type === 'others' ? 'bg-gray-100 text-gray-800' : 'bg-blue-100 text-blue-800'}`}>
                      {formatMetricType(question.metric_type)}
                    </span>
                  </TableCell>
                  <TableCell className="text-left">
                    <span className="inline-flex items-center justify-center w-8 h-8 text-sm font-medium text-gray-900 bg-none rounded-full">
                      {questionUsageFreq[question.text] || 0}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEditModal(question)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openDeleteAlert(question)} className="text-red-600">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>)}
          </TableBody>
        </Table>
      </div>

      {/* Add Question Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Custom Question</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="metrics" className="text-sm font-medium text-gray-700 ">Metric Name <span className="text-red-500">*</span></Label>
              <Input id="metrics" placeholder="e.g., User Satisfaction, Navigation Ease" value={customQuestion.metrics} maxLength={30} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              metrics: e.target.value
            }))} />
              <div className="flex justify-between items-center mt-1">
                <p className="text-xs text-gray-500">Displayed in table headers and test session cards</p>
                <span className={`text-xs ${customQuestion.metrics.length >= 30 ? 'text-red-500' : 'text-gray-500'}`}>
                  {30 - customQuestion.metrics.length} characters left
                </span>
              </div>
            </div>

            <div>
              <Label htmlFor="question" className="text-sm font-medium text-gray-700 ">Question Text <span className="text-red-500">*</span></Label>
              <Textarea id="question" placeholder="Enter your question text here..." value={customQuestion.question} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              question: e.target.value
            }))} rows={3} className="" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="scale" className="text-sm font-medium text-gray-700 ">Scale</Label>
                <Select value={customQuestion.scale.toString()} onValueChange={value => setCustomQuestion(prev => ({
                ...prev,
                scale: parseInt(value)
              }))} disabled>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5-point scale</SelectItem>
                    <SelectItem value="6">6-point scale</SelectItem>
                    <SelectItem value="7">7-point scale</SelectItem>
                    <SelectItem value="10">10-point scale</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="metricType" className="text-sm font-medium text-gray-700 ">Metric Type <span className="text-red-500">*</span></Label>
                <Select value={customQuestion.metricType} onValueChange={value => setCustomQuestion(prev => ({
                ...prev,
                metricType: value as any
              }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select metric type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usability">Usability</SelectItem>
                    <SelectItem value="desirability">Desirability</SelectItem>
                    <SelectItem value="ops_impact">Ops Impact</SelectItem>
                    <SelectItem value="others">Others</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="lowAnchor" className="text-sm font-medium text-gray-700 ">Low Scale Anchor <span className="text-red-500">*</span></Label>
                <Input id="lowAnchor" placeholder="e.g., Strongly disagree" value={customQuestion.scaleAnchors.low} onChange={e => setCustomQuestion(prev => ({
                ...prev,
                scaleAnchors: {
                  ...prev.scaleAnchors,
                  low: e.target.value
                }
              }))} />
              </div>

              <div>
                <Label htmlFor="highAnchor" className="text-sm font-medium text-gray-700 ">High Scale Anchor <span className="text-red-500">*</span></Label>
                <Input id="highAnchor" placeholder="e.g., Strongly agree" value={customQuestion.scaleAnchors.high} onChange={e => setCustomQuestion(prev => ({
                ...prev,
                scaleAnchors: {
                  ...prev.scaleAnchors,
                  high: e.target.value
                }
              }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
            resetForm();
            setShowAddModal(false);
          }}>
              Cancel
            </Button>
            <Button onClick={handleAddQuestion}>
              Add Question
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Question Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Custom Question</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-metrics">Metric Name <span className="text-red-500">*</span></Label>
              <Input id="edit-metrics" placeholder="e.g., User Satisfaction, Navigation Ease" value={customQuestion.metrics} maxLength={30} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              metrics: e.target.value
            }))} />
              <div className="flex justify-between items-center mt-1">
                <p className="text-xs text-gray-500">Displayed in table headers and test session cards</p>
                <span className={`text-xs ${customQuestion.metrics.length >= 30 ? 'text-red-500' : 'text-gray-500'}`}>
                  {30 - customQuestion.metrics.length} characters left
                </span>
              </div>
            </div>

            <div>
              <Label htmlFor="edit-question">Question Text <span className="text-red-500">*</span></Label>
              <Textarea id="edit-question" placeholder="Enter your question text here..." value={customQuestion.question} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              question: e.target.value
            }))} rows={3} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-scale">Scale</Label>
                <Select value={customQuestion.scale.toString()} onValueChange={value => setCustomQuestion(prev => ({
                ...prev,
                scale: parseInt(value)
              }))} disabled>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5-point scale</SelectItem>
                    <SelectItem value="6">6-point scale</SelectItem>
                    <SelectItem value="7">7-point scale</SelectItem>
                    <SelectItem value="10">10-point scale</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="edit-metricType">Metric Type <span className="text-red-500">*</span></Label>
                <Select value={customQuestion.metricType} onValueChange={value => setCustomQuestion(prev => ({
                ...prev,
                metricType: value as any
              }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usability">Usability</SelectItem>
                    <SelectItem value="desirability">Desirability</SelectItem>
                    <SelectItem value="ops_impact">Ops Impact</SelectItem>
                    <SelectItem value="others">Others</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-lowAnchor">Low Scale Anchor <span className="text-red-500">*</span></Label>
                <Input id="edit-lowAnchor" placeholder="e.g., Strongly disagree" value={customQuestion.scaleAnchors.low} onChange={e => setCustomQuestion(prev => ({
                ...prev,
                scaleAnchors: {
                  ...prev.scaleAnchors,
                  low: e.target.value
                }
              }))} />
              </div>

              <div>
                <Label htmlFor="edit-highAnchor">High Scale Anchor <span className="text-red-500">*</span></Label>
                <Input id="edit-highAnchor" placeholder="e.g., Strongly agree" value={customQuestion.scaleAnchors.high} onChange={e => setCustomQuestion(prev => ({
                ...prev,
                scaleAnchors: {
                  ...prev.scaleAnchors,
                  high: e.target.value
                }
              }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
            resetForm();
            setShowEditModal(false);
            setSelectedQuestion(null);
          }}>
              Cancel
            </Button>
            <Button onClick={handleEditQuestion}>
              Update Question
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert */}
      <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the question template
              "{selectedQuestion?.metrics}" and remove it from the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
            setShowDeleteAlert(false);
            setSelectedQuestion(null);
          }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteQuestion} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>;
};
export default SurveyQuestionsTab;