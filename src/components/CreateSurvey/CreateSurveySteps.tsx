// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar as CalendarIcon, ChevronLeft, Plus, X, Edit2, GripVertical, Search } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import CustomButton from "@/components/ui/CustomButton";
import { TestingType } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import SurveyLinkModal from "./SurveyLinkModal";
import { supabase } from "@/integrations/supabase/client";
import { StarRating } from "@/components/ui/StarRating";
import { useAuth } from "@/contexts/AuthContext";

// Define missing types
interface Chapter {
  id: string;
  name: string;
}
interface Project {
  id: string;
  name: string;
  chapter_id: string;
  project_type?: string;
}
interface DateRangeType {
  from: Date;
  to?: Date;
}
interface AdditionalQuestion {
  id: string;
  text: string;
  type: 'likert10' | 'star6' | 'radio6' | 'custom5' | 'custom6' | 'custom7' | 'custom10';
  lowLabel?: string;
  highLabel?: string;
  metrics?: string; // For custom questions - displayed in headers and stored in DB
  scale?: number; // For custom questions - 5, 6, 7, or 10
  metricType?: 'usability' | 'desirability' | 'ops_impact' | 'others'; // For custom questions - determines which card to show in
}
const MAX_REMARKS_LENGTH = 200;
const OPTIONAL_QUESTIONS: AdditionalQuestion[] = [];
const CreateSurveySteps = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    toast
  } = useToast();
  const { isUXSC, isSuperAdmin, supabaseUser } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;

  // User profile data for regular/DSTA users
  const [userChapter, setUserChapter] = useState<string>("");
  const [userProjects, setUserProjects] = useState<string[]>([]);

  // Current step state
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1 states
  const [selectedChapter, setSelectedChapter] = useState<string>("");
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRangeType | undefined>({
    from: new Date(),
    to: new Date(new Date().setDate(new Date().getDate() + 7))
  });
  const [testingType, setTestingType] = useState<TestingType | "non-digital" | "baseline">("prototype");
  const [baselineQuestionSet, setBaselineQuestionSet] = useState<"system" | "non-digital">("system");
  const [additionalRemarks, setAdditionalRemarks] = useState<string>("");

  // Step 2 states
  const [selectedAdditionalQuestions, setSelectedAdditionalQuestions] = useState<AdditionalQuestion[]>([]);
  const [showCustomQuestionForm, setShowCustomQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [customQuestion, setCustomQuestion] = useState({
    metrics: '',
    question: '',
    scale: 6,
    metricType: 'others' as 'usability' | 'desirability' | 'ops_impact' | 'others',
    scaleAnchors: {
      low: '',
      high: ''
    }
  });

  // Modal and submission states
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [surveyLink, setSurveyLink] = useState("");
  const [selectedProjectName, setSelectedProjectName] = useState("");
  const [surveyId, setSurveyId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedChapterName, setSelectedChapterName] = useState("");

  // Data states
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Project[]>([]);
  const [customQuestionTemplates, setCustomQuestionTemplates] = useState<AdditionalQuestion[]>([]);
  const [questionUsageFreq, setQuestionUsageFreq] = useState<{[key: string]: number}>({});

  // Confirmation modal state
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<string | null>(null);

  // Search and filter state for dropdown
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMetricTypes, setSelectedMetricTypes] = useState<string[]>([]);

  // Fetch user profile for regular/DSTA users
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!isRegularOrDsta || !supabaseUser?.id) return;
      const { data } = await supabase
        .from('profiles')
        .select('onboarding_chapter, onboarding_project, email, work_email, display_name')
        .eq('id', supabaseUser.id)
        .maybeSingle();
      if (data) {
        setUserChapter(data.onboarding_chapter || "");
        const onboardingProjects = data.onboarding_project || [];
        
        // Fetch projects from project_team_members via nominal_roll
        // Try matching by email first, then by display name
        let teamMemberProjectIds: string[] = [];
        const userEmails = [data.work_email, data.email, supabaseUser.email].filter(Boolean);
        const displayName = data.display_name;
        
        // Run separate queries instead of .or() — PostgREST's .or() syntax uses
        // commas as separators, so display names containing commas (e.g. "Ong You
        // Jie, Brian") break the filter and silently return zero rows.
        const nominalIdSet = new Set<string>();
        if (userEmails.length > 0) {
          const { data } = await supabase
            .from('nominal_roll')
            .select('id')
            .in('email_address', userEmails);
          (data || []).forEach((n: any) => nominalIdSet.add(n.id));
        }
        if (displayName) {
          const { data } = await supabase
            .from('nominal_roll')
            .select('id')
            .eq('name', displayName);
          (data || []).forEach((n: any) => nominalIdSet.add(n.id));
        }

        if (nominalIdSet.size > 0) {
          const { data: teamData } = await supabase
            .from('project_team_members')
            .select('project_id')
            .in('team_member_id', Array.from(nominalIdSet));
          if (teamData) {
            teamMemberProjectIds = teamData.map(t => t.project_id);
          }
        }
        
        // Combine both sources and deduplicate
        const allProjects = [...new Set([...onboardingProjects, ...teamMemberProjectIds])];
        setUserProjects(allProjects);
      }
    };
    fetchUserProfile();
  }, [isRegularOrDsta, supabaseUser?.id]);

  // Fetch chapters, projects, and custom question templates from the database
  useEffect(() => {
    const fetchData = async () => {
      try {
        const {
          data: chaptersData,
          error: chaptersError
        } = await supabase.from('chapters').select('*').order('name');
        if (chaptersError) throw chaptersError;
        const {
          data: projectsData,
          error: projectsError
        } = await supabase.from('projects').select('*').eq('project_status', 'active').order('name');
        if (projectsError) throw projectsError;
        const {
          data: templatesData,
          error: templatesError
        } = await supabase.from('custom_question_templates').select('*').order('created_at');
        if (templatesError) throw templatesError;
        setChapters((chaptersData || []).filter((ch: any) => !ch.name.toLowerCase().includes('benchmark')));
        setProjects(projectsData || []);

        // Convert templates to AdditionalQuestion format
        const convertedTemplates = templatesData?.map(template => ({
          id: `template_${template.id}`,
          text: template.text,
          type: template.type as 'likert10' | 'star6' | 'radio6' | 'custom5' | 'custom6' | 'custom7' | 'custom10',
          lowLabel: template.low_label,
          highLabel: template.high_label,
          metrics: template.metrics,
          scale: template.scale,
          metricType: template.metric_type as 'usability' | 'desirability' | 'ops_impact' | 'others'
        })) || [];
        setCustomQuestionTemplates(convertedTemplates);

        // Calculate usage frequency for each question
        await calculateUsageFrequency();

        // Handle duplication from location state
        const duplicateData = location.state?.duplicateFrom;
        if (duplicateData) {
          // Set testing type first, then chapter and project
          setTestingType(duplicateData.testingType);
          
          // Use setTimeout to ensure the testing type change doesn't reset these values
          setTimeout(() => {
            setSelectedChapter(duplicateData.chapterId);
            setSelectedProject(duplicateData.projectId);
          }, 0);
          
          // Convert additional questions to the expected format
          const convertedQuestions = duplicateData.additionalQuestions?.map((q: any, index: number) => ({
            id: `duplicated_${Date.now()}_${index}`,
            text: q.text,
            type: q.type,
            lowLabel: q.lowLabel,
            highLabel: q.highLabel,
            metrics: q.metrics,
            scale: q.scale,
            metricType: q.metricType || 'others'
          })) || [];
          
          setSelectedAdditionalQuestions(convertedQuestions);

          // Clear the location state to prevent re-applying on refresh
          window.history.replaceState({}, document.title);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        toast({
          title: "Error",
          description: "Failed to load data.",
          variant: "destructive"
        });
      }
    };
    fetchData();
  }, [toast, location.state]);

  // Calculate how many times each question is used across all surveys
  const calculateUsageFrequency = async () => {
    try {
      const { data: surveys, error } = await supabase
        .from('surveys')
        .select('additional_questions');
      
      if (error) throw error;

      const usageCount: { [key: string]: number } = {};
      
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

  // For regular/DSTA users, auto-select chapter if they only have projects in one chapter
  useEffect(() => {
    if (isRegularOrDsta && userProjects.length > 0 && chapters.length > 0 && projects.length > 0 && !location.state?.duplicateFrom) {
      // Get chapters from user's tagged projects
      const userTaggedProjects = projects.filter(p => userProjects.includes(p.id));
      const uniqueChapterIds = [...new Set(userTaggedProjects.map(p => p.chapter_id))];
      if (uniqueChapterIds.length === 1 && !selectedChapter) {
        setSelectedChapter(uniqueChapterIds[0]);
      }
    }
  }, [isRegularOrDsta, userProjects, chapters, projects]);

  // Filter projects when selected chapter changes
  useEffect(() => {
    if (selectedChapter) {
      let filtered;
      if (testingType === 'non-digital' || (testingType === 'baseline' && baselineQuestionSet === 'non-digital')) {
        filtered = projects.filter(p => p.chapter_id === selectedChapter && p.project_type === 'non-digital');
      } else {
        filtered = projects.filter(p => p.chapter_id === selectedChapter && (p.project_type === 'digital' || !p.project_type));
      }
      // For regular/DSTA users, further filter to only show their tagged projects
      if (isRegularOrDsta && userProjects.length > 0) {
        filtered = filtered.filter(p => userProjects.includes(p.id));
      }
      setFilteredProjects(filtered);
    } else {
      setFilteredProjects([]);
    }
  }, [selectedChapter, projects, testingType, baselineQuestionSet, isRegularOrDsta, userProjects]);

  // Update project name when project changes
  useEffect(() => {
    if (selectedProject) {
      const project = projects.find(p => p.id === selectedProject);
      if (project) {
        setSelectedProjectName(project.name);
      }
    }
  }, [selectedProject, projects]);

  // Update chapter name when chapter changes
  useEffect(() => {
    if (selectedChapter) {
      const chapter = chapters.find(c => c.id === selectedChapter);
      if (chapter) {
        setSelectedChapterName(chapter.name);
      }
    }
  }, [selectedChapter, chapters]);
  
  // Reset chapter and project selections when testing type changes (but not during duplication)
  useEffect(() => {
    if (!location.state?.duplicateFrom) {
      setSelectedChapter("");
      setSelectedProject("");
    }
  }, [testingType]);
  
  // Filter chapters based on testing type and user's tagged projects
  const getFilteredChapters = () => {
    let filtered = chapters;
    
    // For regular/DSTA users, only show chapters that contain their tagged projects
    if (isRegularOrDsta && userProjects.length > 0) {
      const userTaggedProjects = projects.filter(p => userProjects.includes(p.id));
      const userChapterIds = new Set(userTaggedProjects.map(p => p.chapter_id));
      filtered = filtered.filter(c => userChapterIds.has(c.id));
    }
    
    if (testingType === 'non-digital' || (testingType === 'baseline' && baselineQuestionSet === 'non-digital')) {
      // Only show chapters that have at least one non-digital project
      filtered = filtered.filter(chapter => 
        projects.some(project => project.chapter_id === chapter.id && project.project_type === 'non-digital')
      );
    }
    
    return filtered;
  };
  
  const getStandardQuestions = () => {
    // Baseline uses the selected question set
    const effectiveType = testingType === 'baseline' ? baselineQuestionSet : testingType;
    
    if (effectiveType === 'prototype') {
      return [{
        text: 'The product meets my needs.',
        type: 'radio6'
      }, {
        text: 'The product is easy to use.',
        type: 'radio6'
      }, {
      text: "How satisfied are you with the product's look and feel?",
        type: 'radio6'
      }, {
        text: 'Rate your experience with the product/features.',
        type: 'radio6'
      }];
    } else if (effectiveType === 'system') {
      return [{
        text: 'I think that I would like to use this system frequently',
        type: 'radio5'
      }, {
        text: 'I found the system unnecessarily complex',
        type: 'radio5'
      }, {
        text: 'I thought the system was easy to use',
        type: 'radio5'
      }, {
        text: 'I think that I would need the support of a technical person to be able to use this system',
        type: 'radio5'
      }, {
        text: 'I found the various functions in this system were well integrated',
        type: 'radio5'
      }, {
        text: 'I thought there was too much inconsistency in this system',
        type: 'radio5'
      }, {
        text: 'I would imagine that most people would learn to use this system very quickly',
        type: 'radio5'
      }, {
        text: 'I found the system very cumbersome to use',
        type: 'radio5'
      }, {
        text: 'I felt very confident using the system',
        type: 'radio5'
      }, {
        text: 'I needed to learn a lot of things before I could get going with this system',
        type: 'radio5'
      }, {
        text: "How satisfied are you with the product's look and feel?",
        type: 'star6'
      }, {
        text: 'How satisfied are you with the system performance?',
        type: 'star6'
      }, {
      text: 'The product meets my needs.',
        type: 'star6'
      }, {
        text: 'Rate your experience with the product/features.',
        type: 'star6'
      }];
    } else {
      // Non-digital testing uses CSAT as the standard question
      return [{
        text: 'Rate your experience with the product/features.',
        type: 'star6'
      }];
    }
  };
  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChapter || !selectedProject || !dateRange?.from || !dateRange?.to || !additionalRemarks.trim()) {
      toast({
        title: "Missing Information",
        description: "Please complete all required fields before proceeding.",
        variant: "destructive"
      });
      return;
    }
    setCurrentStep(2);
  };
  const addAdditionalQuestion = (questionId: string) => {
    if (questionId === 'custom') {
      setShowCustomQuestionForm(true);
      return;
    }

    // Check if it's a built-in question
    let question = OPTIONAL_QUESTIONS.find(q => q.id === questionId);

    // If not found, check custom templates
    if (!question) {
      question = customQuestionTemplates.find(q => q.id === questionId);
    }
    if (question && !selectedAdditionalQuestions.find(q => q.id === questionId)) {
      // For template questions, create a new instance with unique ID
      const newQuestion = question.id.startsWith('template_') ? {
        ...question,
        id: `custom_${Date.now()}`
      } : question;
      setSelectedAdditionalQuestions(prev => [...prev, newQuestion]);
    }
  };
  const addCustomQuestion = async () => {
    if (!customQuestion.metrics.trim() || 
        !customQuestion.question.trim() || 
        !customQuestion.scaleAnchors.low.trim() || 
        !customQuestion.scaleAnchors.high.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields: metric name, question, and scale anchors.",
        variant: "destructive"
      });
      return;
    }

    // Preserve scroll position
    const currentScrollPosition = window.pageYOffset;
    if (editingQuestionId) {
      // Update existing question
      setSelectedAdditionalQuestions(prev => prev.map(q => q.id === editingQuestionId ? {
        ...q,
        text: customQuestion.question,
        metrics: customQuestion.metrics,
        scale: customQuestion.scale,
        metricType: customQuestion.metricType,
        type: `custom${customQuestion.scale}` as any,
        lowLabel: customQuestion.scaleAnchors.low,
        highLabel: customQuestion.scaleAnchors.high
      } : q));
      setEditingQuestionId(null);
    } else {
      // Add new question - use default scale of 6 unless NPS
      const questionScale = customQuestion.question.toLowerCase().includes('nps') || customQuestion.question.toLowerCase().includes('recommend') ? 10 : 6;
      const newCustomQuestion: AdditionalQuestion = {
        id: `custom_${Date.now()}`,
        text: customQuestion.question,
        type: `custom${questionScale}` as any,
        metrics: customQuestion.metrics,
        scale: questionScale,
        metricType: customQuestion.metricType,
        lowLabel: customQuestion.scaleAnchors.low,
        highLabel: customQuestion.scaleAnchors.high
      };
      setSelectedAdditionalQuestions(prev => [...prev, newCustomQuestion]);

      // Save as template for future use
      try {
        const {
          error
        } = await supabase.from('custom_question_templates').insert({
          text: customQuestion.question,
          type: `custom${questionScale}` as any,
          low_label: customQuestion.scaleAnchors.low,
          high_label: customQuestion.scaleAnchors.high,
          metrics: customQuestion.metrics,
          scale: questionScale,
          metric_type: customQuestion.metricType
        });
        if (error) throw error;

        // Refresh templates
        const {
          data: templatesData
        } = await supabase.from('custom_question_templates').select('*').order('created_at');
        const convertedTemplates = templatesData?.map(template => ({
          id: `template_${template.id}`,
          text: template.text,
          type: template.type as 'likert10' | 'star6' | 'radio6' | 'custom5' | 'custom6' | 'custom7' | 'custom10',
          lowLabel: template.low_label,
          highLabel: template.high_label,
          metrics: template.metrics,
          scale: template.scale,
          metricType: template.metric_type as 'usability' | 'desirability' | 'ops_impact' | 'others'
        })) || [];
        setCustomQuestionTemplates(convertedTemplates);
      } catch (error) {
        console.error("Error saving question template:", error);
        // Continue anyway - the question is still added to current survey
      }
    }
    setCustomQuestion({
      metrics: '',
      question: '',
      scale: 6,
      metricType: 'others' as 'usability' | 'desirability' | 'ops_impact' | 'others',
      scaleAnchors: {
        low: '',
        high: ''
      }
    });
    setShowCustomQuestionForm(false);

    // Restore scroll position after state updates
    setTimeout(() => {
      window.scrollTo(0, currentScrollPosition);
    }, 0);
  };
  const editCustomQuestion = (question: AdditionalQuestion) => {
    // Preserve scroll position
    const currentScrollPosition = window.pageYOffset;
    setCustomQuestion({
      metrics: question.metrics || '',
      question: question.text,
      scale: question.scale || 5,
      metricType: question.metricType || 'others',
      scaleAnchors: {
        low: question.lowLabel || '',
        high: question.highLabel || ''
      }
    });
    setEditingQuestionId(question.id);
    setShowCustomQuestionForm(true);

    // Restore scroll position after state updates
    setTimeout(() => {
      window.scrollTo(0, currentScrollPosition);
    }, 0);
  };
  const cancelCustomQuestion = () => {
    setCustomQuestion({
      metrics: '',
      question: '',
      scale: 6,
      metricType: 'others' as 'usability' | 'desirability' | 'ops_impact' | 'others',
      scaleAnchors: {
        low: '',
        high: ''
      }
    });
    setEditingQuestionId(null);
    setShowCustomQuestionForm(false);
  };
  const handleDragEnd = (result: any) => {
    if (!result.destination) return;
    const items = Array.from(selectedAdditionalQuestions);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setSelectedAdditionalQuestions(items);
  };
  const removeAdditionalQuestion = (questionId: string) => {
    setSelectedAdditionalQuestions(prev => prev.filter(q => q.id !== questionId));
  };
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // Save survey to Supabase with additional questions
      const {
        data,
        error
      } = await supabase.from('surveys').insert({
        project_id: selectedProject,
        project_name: selectedProjectName,
        chapter_id: selectedChapter,
        chapter_name: selectedChapterName,
        testing_type: testingType,
        start_date: dateRange!.from.toISOString(),
        end_date: dateRange!.to!.toISOString(),
        remarks: additionalRemarks,
        additional_questions: selectedAdditionalQuestions
      }).select();
      if (error) throw error;

      // Generate survey link with the new ID
      const newSurveyId = data?.[0]?.id;
      if (newSurveyId) {
        setSurveyId(newSurveyId);
        const baseUrl = window.location.origin;
        // For baseline, pass the effective question set type so the form knows which questions to show
        const surveyType = testingType === 'baseline' ? baselineQuestionSet : testingType;
        const generatedLink = `${baseUrl}/survey?id=${newSurveyId}&type=${surveyType}&name=${encodeURIComponent(selectedProjectName)}`;
        setSurveyLink(generatedLink);
        setShowLinkModal(true);
        toast({
          title: "Survey Created",
          description: "Your survey has been created successfully.",
          duration: 3000
        });
      } else {
        throw new Error("Failed to get survey ID");
      }
    } catch (error) {
      console.error("Error creating survey:", error);
      toast({
        title: "Error",
        description: "There was a problem creating your survey. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  const handleModalClose = () => {
    setShowLinkModal(false);
    navigate('/surveys');
  };
  const confirmRemoveTemplate = (templateId: string) => {
    setTemplateToDelete(templateId);
    setShowDeleteConfirmation(true);
  };
  const removeTemplate = async () => {
    if (!templateToDelete) return;
    try {
      // Extract the actual UUID from the template ID (remove 'template_' prefix)
      const actualId = templateToDelete.replace('template_', '');
      const {
        error
      } = await supabase.from('custom_question_templates').delete().eq('id', actualId);
      if (error) throw error;

      // Update local state
      setCustomQuestionTemplates(prev => prev.filter(template => template.id !== templateToDelete));
      toast({
        title: "Template Removed",
        description: "The question template has been deleted successfully."
      });
    } catch (error) {
      console.error("Error removing template:", error);
      toast({
        title: "Error",
        description: "Failed to remove the template. Please try again.",
        variant: "destructive"
      });
    } finally {
      setShowDeleteConfirmation(false);
      setTemplateToDelete(null);
    }
  };
  const handleRemarksChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value.length <= MAX_REMARKS_LENGTH) {
      setAdditionalRemarks(value);
    }
  };

  // Filter helper functions for search and metric type
  const toggleMetricTypeFilter = (metricType: string) => {
    setSelectedMetricTypes(prev => prev.includes(metricType) ? prev.filter(type => type !== metricType) : [...prev, metricType]);
  };
  const getFilteredQuestions = () => {
    let filtered = [...availableQuestions, ...availableTemplates];

    // Apply search filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(question => question.text.toLowerCase().includes(searchQuery.toLowerCase()) || question.metrics && question.metrics.toLowerCase().includes(searchQuery.toLowerCase()));
    }

    // Apply metric type filter
    if (selectedMetricTypes.length > 0) {
      filtered = filtered.filter(question => question.metricType && selectedMetricTypes.includes(question.metricType));
    }

    // Sort by usage frequency (highest first)
    filtered.sort((a, b) => {
      const aFreq = questionUsageFreq[a.text] || 0;
      const bFreq = questionUsageFreq[b.text] || 0;
      return bFreq - aFreq;
    });

    return filtered;
  };
  const availableQuestions = OPTIONAL_QUESTIONS.filter(q => !selectedAdditionalQuestions.find(selected => selected.id === q.id));
  const availableTemplates = customQuestionTemplates.filter(q => {
    // Check if this template question is already selected (either by original ID or if text matches)
    const isSelected = selectedAdditionalQuestions.find(selected => 
      selected.id === q.id || 
      (selected.text === q.text && selected.metrics === q.metrics)
    );
    return !isSelected;
  });
  const hasAvailableQuestions = true; // Always show add question button when not in custom form mode
  const renderStepIndicator = () => <div className="flex items-center justify-center mb-8">
      <div className="flex items-center space-x-8">
        {/* Step 1 */}
        <div className="flex flex-col items-center">
          <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${currentStep >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
            1
          </div>
          <span className="text-xs text-gray-600 mt-2 whitespace-nowrap">Session Details</span>
        </div>
        
        {/* Connector line */}
        <div className={`h-px w-16 ${currentStep >= 2 ? 'bg-blue-600' : 'bg-gray-200'}`}></div>
        
        {/* Step 2 */}
        <div className="flex flex-col items-center">
          <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${currentStep >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
            2
          </div>
          <span className="text-xs text-gray-600 mt-2 whitespace-nowrap">Questions Setup</span>
        </div>
      </div>
    </div>;
  const renderStep1 = () => <form onSubmit={handleStep1Submit}>
      {/* Testing Type Selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-3 text-left">
          Testing Type
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "prototype" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("prototype")}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-medium mb-1">Prototype Testing</h3>
                <p className="text-sm text-gray-600">
                  For early designs and mock-ups. Uses UMUX-Lite questions for projected SUS.
                </p>
              </div>
            </div>
          </div>
          
          <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "system" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("system")}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-medium mb-1">System Testing</h3>
                <p className="text-sm text-gray-600">
                  For developed prototypes and systems. Uses 10 SUS questions for comprehensive usability metrics.
                </p>
              </div>
            </div>
          </div>
          
          <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "non-digital" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("non-digital")}>
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-medium mb-1">Non-digital Testing</h3>
                <p className="text-sm text-gray-600">
                  For non-digital projects. Uses custom question templates for comprehensive metrics.
                </p>
              </div>
            </div>
          </div>
          
              <div className={`border rounded-lg p-4 cursor-pointer transition-colors ${testingType === "baseline" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} onClick={() => setTestingType("baseline")}>
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-medium mb-1">Baseline Testing</h3>
                    <p className="text-sm text-gray-600">
                      For benchmarking only. Results are not included in any metric calculations.
                    </p>
              </div>
            </div>
          </div>
        </div>
        
        {/* Baseline question set sub-selection */}
        {testingType === "baseline" && (
          <div className="mt-4 pl-4 border-l-2 border-[#1b65f8]">
            <label className="block text-sm font-medium text-gray-700 mb-2 text-left">
              Question Set
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div 
                className={`border rounded-lg p-3 cursor-pointer transition-colors ${baselineQuestionSet === "system" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} 
                onClick={() => { setBaselineQuestionSet("system"); setSelectedChapter(""); setSelectedProject(""); }}
              >
                <h4 className="font-medium text-sm mb-1">System Testing Questions</h4>
                <p className="text-xs text-gray-500">10 SUS questions + Look & Feel, Performance, Meet User Needs, CSAT</p>
              </div>
              <div 
                className={`border rounded-lg p-3 cursor-pointer transition-colors ${baselineQuestionSet === "non-digital" ? "border-[#1b65f8] bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`} 
                onClick={() => { setBaselineQuestionSet("non-digital"); setSelectedChapter(""); setSelectedProject(""); }}
              >
                <h4 className="font-medium text-sm mb-1">Non-digital Questions</h4>
                <p className="text-xs text-gray-500">CSAT question + custom additional questions</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chapter selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Chapter <span className="text-red-500">*</span>
        </label>
        <Select value={selectedChapter} onValueChange={value => {
        setSelectedChapter(value);
        setSelectedProject("");
      }} required>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue placeholder="Select a Chapter" />
          </SelectTrigger>
          <SelectContent>
            {getFilteredChapters().map(chapter => <SelectItem key={chapter.id} value={chapter.id}>{chapter.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Project selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Project <span className="text-red-500">*</span>
        </label>
        <Select value={selectedProject} onValueChange={setSelectedProject} disabled={!selectedChapter} required>
          <SelectTrigger className="w-full border border-gray-400 rounded px-4 py-2">
            <SelectValue placeholder="Select a Project" />
          </SelectTrigger>
          <SelectContent>
            {filteredProjects.map(project => <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {selectedChapter && filteredProjects.length === 0 && <p className="mt-2 text-sm text-amber-600 text-left">
            No active projects in this chapter. Please create a project first.
          </p>}
      </div>

      {/* Date range selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Testing Period <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !dateRange && "text-muted-foreground")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateRange?.from ? dateRange.to ? <>
                      {format(dateRange.from, "LLL dd, y")} - {format(dateRange.to, "LLL dd, y")}
                    </> : format(dateRange.from, "LLL dd, y") : <span>Pick a date range</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarComponent initialFocus mode="range" defaultMonth={dateRange?.from} selected={dateRange} onSelect={setDateRange} numberOfMonths={2} className="p-3 pointer-events-auto" />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Session remarks */}
      <div className="mb-8">
        <label htmlFor="remarks" className="block text-sm font-medium text-gray-700 mb-1 text-left">
          Session Remarks <span className="text-red-500">*</span>
        </label>
        <div className="relative max-w-[500px]">
          <textarea id="remarks" rows={3} placeholder="Add information about the testing session" value={additionalRemarks} onChange={handleRemarksChange} maxLength={MAX_REMARKS_LENGTH} required className="w-full border border-gray-400 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm" />
          <div className="text-xs text-gray-500 text-right mt-1">
            {MAX_REMARKS_LENGTH - additionalRemarks.length} characters left
          </div>
        </div>
      </div>

      {/* Navigation buttons */}
      <div className="flex justify-between">
        <CustomButton variant="outline" type="button" onClick={() => navigate(-1)}>
          Cancel
        </CustomButton>
        <CustomButton variant="primary" type="submit">
          Next: Setup Questions
        </CustomButton>
      </div>
    </form>;
  const renderStep2 = () => <form onSubmit={handleFinalSubmit}>
      <div className="mb-6">
        <Button type="button" variant="ghost" className="flex items-center gap-2 mb-4" onClick={() => setCurrentStep(1)}>
          <ChevronLeft className="w-4 h-4" />
          Back to Session Details
        </Button>
        
        {getStandardQuestions().length > 0 && (
          <>
            <h2 className="text-lg font-semibold mb-4">Standard Questions</h2>
            <div className="space-y-4 mb-6">
              {getStandardQuestions().map((question, index) => <div key={index} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-medium text-sm">Q{index + 1}</span>
                  </div>
                  <p className="text-sm text-gray-700 mb-3">{question.text}</p>
                  <div className="flex items-center gap-2">
                     {question.type === 'radio5' ? <>
                         <div className="flex gap-2">
                           {Array.from({ length: 5 }, (_, i) => (
                             <div key={i} className="w-4 h-4 rounded-full border-2 border-gray-300"></div>
                           ))}
                         </div>
                         <span className="text-xs text-gray-500 ml-2">1  (Strongly disagree) - 5 (Strongly agree)</span>
                      </> : question.type === 'radio6' ? <>
                        <StarRating value="" onChange={() => {}} scale={6} />
                        <span className="text-xs text-gray-500 ml-2">
                          {index < 2 ? "1 (Strongly disagree) - 6 (Strongly agree)" : "1 (Very dissatisfied) - 6 (Very satisfied)"}
                        </span>
                      </> : <>
                        <StarRating value="" onChange={() => {}} scale={6} />
                        <span className="text-xs text-gray-500 ml-2">1 (Very Dissatisfied) - 6 (Very Satisfied)</span>
                      </>}
                  </div>
                </div>)}
            </div>
          </>
        )}

        <h2 className="text-lg font-semibold mb-4">
          {testingType === 'non-digital' ? 'Custom Questions' : 'Additional Questions (Optional)'}
        </h2>
        
        {/* Selected additional questions with drag and drop */}
        {selectedAdditionalQuestions.length > 0 && <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="additional-questions">
              {provided => <div {...provided.droppableProps} ref={provided.innerRef}>
                  {selectedAdditionalQuestions.map((question, index) => <Draggable key={question.id} draggableId={question.id} index={index}>
                      {(provided, snapshot) => <div ref={provided.innerRef} {...provided.draggableProps} className={`p-4 border rounded-lg mb-4 transition-shadow ${snapshot.isDragging ? 'shadow-lg' : ''}`}>
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex items-center gap-2">
                              <div {...provided.dragHandleProps} className="cursor-grab hover:text-blue-600 transition-colors">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              <span className="font-medium text-sm">Q{getStandardQuestions().length + index + 1}</span>
                              {question.metricType && <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${question.metricType === 'usability' ? 'bg-blue-100 text-blue-800' : question.metricType === 'desirability' ? 'bg-green-100 text-green-800' : question.metricType === 'ops_impact' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'}`}>
                                  {question.metricType === 'ops_impact' ? 'Ops Impact' : question.metricType.charAt(0).toUpperCase() + question.metricType.slice(1)}
                                </span>}
                            </div>
                            <div className="flex items-center gap-2">
                              {question.type?.startsWith('custom') && <Button type="button" variant="ghost" size="sm" onClick={() => editCustomQuestion(question)} className="text-blue-500 hover:text-blue-700 p-1 font-normal">
                                  <Edit2 className="w-3 h-3" />
                                </Button>}
                              <Button type="button" variant="ghost" size="sm" onClick={() => removeAdditionalQuestion(question.id)} className="text-red-500 hover:text-red-700 p-1 font-normal">
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                          <p className="text-sm text-gray-700 mb-3">{question.text}</p>
                          <div className="flex items-center gap-2 mb-3">
                            {question.type === 'likert10' ? <>
                                <div className="flex gap-1">
                                  {Array.from({
                        length: 10
                      }, (_, i) => <div key={i} className="w-6 h-6 border rounded text-xs flex items-center justify-center bg-gray-100">
                                      {i + 1}
                                    </div>)}
                                </div>
                                <div className="text-xs text-gray-500 ml-2">
                                  1: {question.lowLabel} - 10: {question.highLabel}
                                </div>
                              </> : question.type === 'radio6' ? <>
                                <div className="flex gap-1">
                                  {Array.from({
                        length: 6
                      }, (_, i) => <div key={i} className="w-8 h-8 border rounded-full text-xs flex items-center justify-center bg-gray-100">
                                      {i + 1}
                                    </div>)}
                                </div>
                                <span className="text-xs text-gray-500 ml-2">1 (Strongly disagree) - 6 (Strongly agree)</span>
                              </> : question.type?.startsWith('custom') ? <>
                                <div className="flex gap-1">
                        <StarRating value="" onChange={() => {}} scale={question.scale || 5} />
                                </div>
                                <span className="text-xs text-gray-500 ml-2">
                                  1 {question.lowLabel ? `(${question.lowLabel})` : ''} - {question.scale} {question.highLabel ? `(${question.highLabel})` : ''}
                                </span>
                                 {question.metrics && <span className="text-xs text-blue-600 ml-2 font-medium">Metrics: {question.metrics}</span>}
                                 {question.metricType && question.metricType !== 'others'}
                              </> : <>
                                <StarRating value="" onChange={() => {}} scale={6} />
                                <span className="text-xs text-gray-500 ml-2">1 - 6 scale</span>
                              </>}
                          </div>
                          
                          {/* Inline edit form for custom questions */}
                          {editingQuestionId === question.id && showCustomQuestionForm && <div className="mt-4 p-4 rounded-lg bg-gray-50">
                              <h4 className="font-medium mb-4 text-sm">Edit Custom Question</h4>
                              
                              <div className="space-y-4">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Metric Name <span className="text-red-500">*</span>
                                  </label>
                                  <input type="text" placeholder="e.g., User Satisfaction, Navigation Ease" value={customQuestion.metrics} maxLength={30} onChange={e => setCustomQuestion(prev => ({
                        ...prev,
                        metrics: e.target.value
                      }))} className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                                  <div className="flex justify-between items-center mt-1">
                                    <p className="text-xs text-gray-500">Displayed in table headers and test session cards</p>
                                    <span className={`text-xs ${customQuestion.metrics.length >= 30 ? 'text-red-500' : 'text-gray-500'}`}>
                                      {30 - customQuestion.metrics.length} characters left
                                    </span>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Question <span className="text-red-500">*</span>
                                  </label>
                                  <textarea placeholder="Enter your custom question here" value={customQuestion.question} onChange={e => setCustomQuestion(prev => ({
                        ...prev,
                        question: e.target.value
                      }))} rows={2} className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                                  <p className="text-xs text-gray-500">This is the actual question your users will see and respond to</p>
                                </div>


                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Scale Anchors <span className="text-red-500">*</span>
                                  </label>
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-medium text-gray-600 w-8">1:</span>
                                      <input type="text" placeholder="e.g., Strongly Disagree" value={customQuestion.scaleAnchors.low} onChange={e => setCustomQuestion(prev => ({
                            ...prev,
                            scaleAnchors: {
                              ...prev.scaleAnchors,
                              low: e.target.value
                            }
                          }))} className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-medium text-gray-600 w-8">{customQuestion.scale}:</span>
                                      <input type="text" placeholder="e.g., Strongly Agree" value={customQuestion.scaleAnchors.high} onChange={e => setCustomQuestion(prev => ({
                            ...prev,
                            scaleAnchors: {
                              ...prev.scaleAnchors,
                              high: e.target.value
                            }
                          }))} className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                                    </div>
                                  </div>
                                </div>

                                 <div>
                                   <label className="block text-sm font-medium text-gray-700 mb-1">
                                     Metric Type <span className="text-red-500">*</span>
                                   </label>
                                   <Select value={customQuestion.metricType} onValueChange={value => setCustomQuestion(prev => ({
                        ...prev,
                        metricType: value as 'usability' | 'desirability' | 'ops_impact' | 'others'
                      }))}>
                                     <SelectTrigger className="w-full">
                                       <SelectValue />
                                     </SelectTrigger>
                                     <SelectContent>
                                       <SelectItem value="ops_impact">Ops Impact</SelectItem>
                                       <SelectItem value="usability">Usability</SelectItem>
                                       <SelectItem value="desirability">Desirability</SelectItem>
                                       <SelectItem value="others">Others</SelectItem>
                                     </SelectContent>
                                   </Select>
                                   <p className="text-xs text-gray-500 mt-1">Determines where the data will be populated in the project metrics page</p>
                                 </div>

                                <div className="flex gap-2 pt-2 justify-end">
                                  <CustomButton type="button" variant="secondary" onClick={cancelCustomQuestion} className="bg-transparent border-0 ">
                                    Cancel
                                  </CustomButton>
                                  <CustomButton type="button" onClick={addCustomQuestion} className="text-blue-600 font-normal border border-blue-600 bg-transparent hover:bg-gray-200 hover:text-blue-800">
                                    Update Question
                                  </CustomButton>
                                </div>
                              </div>
                            </div>}
                        </div>}
                    </Draggable>)}
                  {provided.placeholder}
                </div>}
            </Droppable>
          </DragDropContext>}

        {/* Custom question form - only show if not editing inline */}
        {showCustomQuestionForm && !editingQuestionId && <div className="mb-6 p-4 border border-blue-200 rounded-lg bg-gray-50">
            <h3 className="font-medium mb-4">Create Custom Question</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Metric Name <span className="text-red-500">*</span>
                </label>
                <input type="text" placeholder="e.g., User Satisfaction, Navigation Ease" value={customQuestion.metrics} maxLength={30} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              metrics: e.target.value
            }))} className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                <div className="flex justify-between items-center mt-1">
                  <p className="text-xs text-gray-500">Displayed in table headers and test session cards</p>
                  <span className={`text-xs ${customQuestion.metrics.length >= 30 ? 'text-red-500' : 'text-gray-500'}`}>
                    {30 - customQuestion.metrics.length} characters left
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Question <span className="text-red-500">*</span>
                </label>
                <textarea placeholder="Enter your custom question here" value={customQuestion.question} onChange={e => setCustomQuestion(prev => ({
              ...prev,
              question: e.target.value
            }))} rows={2} className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                <p className="text-xs text-gray-500">This is the actual question your users will see and respond to</p>
              </div>


              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Scale Anchors <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-600 w-8">1:</span>
                    <input type="text" placeholder="e.g., Strongly Disagree" value={customQuestion.scaleAnchors.low} onChange={e => setCustomQuestion(prev => ({
                  ...prev,
                  scaleAnchors: {
                    ...prev.scaleAnchors,
                    low: e.target.value
                  }
                }))} className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-600 w-8">6:</span>
                    <input type="text" placeholder="e.g., Strongly Agree" value={customQuestion.scaleAnchors.high} onChange={e => setCustomQuestion(prev => ({
                  ...prev,
                  scaleAnchors: {
                    ...prev.scaleAnchors,
                    high: e.target.value
                  }
                }))} className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Metric Type <span className="text-red-500">*</span>
                </label>
                <Select value={customQuestion.metricType} onValueChange={value => setCustomQuestion(prev => ({
              ...prev,
              metricType: value as 'usability' | 'desirability' | 'ops_impact' | 'others'
            }))}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ops_impact">Ops Impact</SelectItem>
                    <SelectItem value="usability">Usability</SelectItem>
                    <SelectItem value="desirability">Desirability</SelectItem>
                    <SelectItem value="others">Others</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500 mt-1">Determines where the data will be populated in the project metrics page</p>
              </div>

              <div className="flex gap-2 pt-2 justify-end">
                <CustomButton type="button" variant="secondary" onClick={cancelCustomQuestion} className="bg-transparent border-0 ">
                  Cancel
                </CustomButton>
                <CustomButton type="button" onClick={addCustomQuestion} className="text-blue-600 font-normal border border-blue-600 bg-transparent hover:bg-gray-200 hover:text-blue-800">
                  Add Question
                </CustomButton>
              </div>
            </div>
          </div>}

        {/* Add question dropdown */}
        {hasAvailableQuestions && !showCustomQuestionForm && <div className="mb-6">
            <Popover>
              <PopoverTrigger asChild>
                <Button className="w-full text-blue-600 bg-white font-normal text-sm hover:bg-gray-200 border-blue-600 hover:text-blue-600 h-9 px-3 justify-start" variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Question
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 bg-white border border-gray-200 shadow-lg z-50" align="start" style={{
            width: 'var(--radix-popover-trigger-width)'
          }}>
                <div className="p-3 border-b border-gray-200">
                  {/* Search Input */}
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 text-gray-400 transform -translate-y-1/2" />
                    <Input placeholder="Search questions..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 text-sm" />
                  </div>
                  
                  {/* Filter Badges and Create Button Row */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm text-gray-600 mr-2">Filter by:</span>
                      {['usability', 'desirability', 'ops_impact', 'others'].map(metricType => {
                    const isSelected = selectedMetricTypes.includes(metricType);
                    const label = metricType === 'ops_impact' ? 'Ops Impact' : metricType.charAt(0).toUpperCase() + metricType.slice(1);
                    const baseClass = metricType === 'usability' ? 'border-blue-200 text-blue-700' : metricType === 'desirability' ? 'border-green-200 text-green-700' : metricType === 'ops_impact' ? 'border-purple-200 text-purple-700' : 'border-gray-200 text-gray-700';
                    const selectedClass = metricType === 'usability' ? 'bg-blue-100 border-blue-300' : metricType === 'desirability' ? 'bg-green-100 border-green-300' : metricType === 'ops_impact' ? 'bg-purple-100 border-purple-300' : 'bg-gray-100 border-gray-300';
                    return <Badge key={metricType} variant="outline" className={`cursor-pointer text-xs px-2 py-1 border ${baseClass} ${isSelected ? selectedClass : 'bg-white hover:bg-gray-50'}`} onClick={() => toggleMetricTypeFilter(metricType)}>
                            {label}
                          </Badge>;
                  })}
                    </div>
                    
                    {/* Create New Question Button */}
                    <Button onClick={() => addAdditionalQuestion('custom')} variant="outline" size="sm" className="text-blue-600 ml-2 px-3 py-1 h-7 border-none text-sm font-normal bg-transparent">
                      <Plus className="h-3 w-3 mr-1" />
                      Create New Question
                    </Button>
                  </div>
                </div>
                
                <div className="max-h-80 overflow-y-auto">
                  <div className="p-2">
                    {getFilteredQuestions().map(question => {
                  const getMetricBadge = (metricType: string | undefined) => {
                    if (!metricType) return null;
                    const badgeClass = metricType === 'usability' ? 'bg-blue-100 text-blue-800' : metricType === 'desirability' ? 'bg-green-100 text-green-800' : metricType === 'ops_impact' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800';
                    const label = metricType === 'ops_impact' ? 'Ops Impact' : metricType.charAt(0).toUpperCase() + metricType.slice(1);
                    return <span className={`px-2 py-1 text-xs rounded-full mr-2 ${badgeClass}`}>{label}</span>;
                  };

                  // Check if this is a template (has remove button) or predefined question
                  const isTemplate = availableTemplates.some(template => template.id === question.id);
                  const usageCount = questionUsageFreq[question.text] || 0;
                  
                  if (isTemplate) {
                    return <div key={question.id} className="flex items-center justify-between px-3 py-2 hover:bg-gray-100">
                              <button onClick={() => addAdditionalQuestion(question.id)} className="flex-1 text-left text-sm truncate mr-2 flex items-center">
                                {getMetricBadge(question.metricType)}
                                <span>
                                  <span className="font-medium">{question.metrics}: </span>
                                  {question.text}
                                </span>
                              </button>
                              <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-medium text-gray-600 bg-gray-100 rounded-full ml-2">
                                {usageCount}
                              </span>
                            </div>;
                  } else {
                    return <div key={question.id} className="flex items-center justify-between px-3 py-2 hover:bg-gray-100">
                            <button onClick={() => addAdditionalQuestion(question.id)} className="flex-1 text-left text-sm truncate mr-2 flex items-center">
                              {getMetricBadge(question.metricType)}
                              <span>
                                {question.metrics && <span className="font-medium">{question.metrics}: </span>}
                                {question.text}
                              </span>
                            </button>
                            <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-medium text-gray-600 bg-gray-100 rounded-full ml-2">
                              {usageCount}
                            </span>
                          </div>;
                  }
                })}
                    {getFilteredQuestions().length === 0 && <div className="px-3 py-4 text-center text-gray-500 text-sm">
                        No questions found matching your search and filters.
                      </div>}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>}

        {/* Navigation buttons */}
        <div className="flex justify-between">
          <CustomButton variant="outline" type="button" onClick={() => setCurrentStep(1)}>
            Back
          </CustomButton>
          <CustomButton variant="primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating..." : "Create Session"}
          </CustomButton>
        </div>
      </div>
    </form>;
  return <>
    <div className="container max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8 text-left">
        <h1 className="text-2xl mb-1 font-semibold">Create Test Session</h1>
        <p className="text-gray-600">Set up a new session for user testing</p>
      </div>

      {renderStepIndicator()}

      <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
        {currentStep === 1 ? renderStep1() : renderStep2()}
      </div>
    </div>

    {/* QR Code Modal */}
    <SurveyLinkModal isOpen={showLinkModal} onClose={handleModalClose} projectName={selectedProjectName} surveyLink={surveyLink} testingType={testingType} surveyId={surveyId} />
    
    {/* Simple confirmation dialog */}
    {showDeleteConfirmation && <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
          <h3 className="font-semibold mb-4 text-base">Remove Template</h3>
          <p className="text-gray-600 mb-6 text-sm">
            Are you sure you want to remove this question template? This action cannot be undone.
          </p>
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={() => {
            setShowDeleteConfirmation(false);
            setTemplateToDelete(null);
          }}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={removeTemplate} className="bg-red-600 hover:bg-red-700 text-white">
              Remove
            </Button>
          </div>
        </div>
      </div>}
  </>;
};
export default CreateSurveySteps;