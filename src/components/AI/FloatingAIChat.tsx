// @ts-nocheck

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, X, Send, Loader2, Bot, User, BarChart2, TrendingUp, Plus, RotateCcw, ChevronLeft, Maximize2, Minimize2, Copy, Check, Calendar, Trash2, BookOpen, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DotLottie } from '@lottiefiles/dotlottie-web';
import LoaderOne from '@/components/ui/loader-one';

import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { QRCodeSVG } from 'qrcode.react';
import { useNavigate } from 'react-router-dom';

interface FollowUpAction {
  label: string;
  prompt?: string;
  action?: string;
  articleId?: string;
}

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  surveyLink?: string;
  projectLink?: {id: string;name: string;};
  suggestedProjects?: {id: string;name: string;}[];
  
  followUpActions?: FollowUpAction[];
}

type ScopeLevel = 'type' | 'chapter' | 'portfolio' | 'programme' | 'project';

interface ScopeOption {
  id: string;
  name: string;
}

interface AdditionalQuestion {
  id: string;
  text: string;
  type: string;
  lowLabel?: string;
  highLabel?: string;
  metrics?: string;
  scale?: number;
  metricType?: string;
}

type CreateStep = 'testing_type' | 'baseline_question_set' | 'chapter' | 'project' | 'dates' | 'remarks' | 'additional_questions' | 'preview' | 'confirm';

interface CreateSessionData {
  testingType: string;
  baselineQuestionSet?: 'system' | 'non-digital';
  chapterId: string;
  chapterName: string;
  projectId: string;
  projectName: string;
  startDate: string;
  endDate: string;
  remarks: string;
  additionalQuestions: AdditionalQuestion[];
}

const SUGGESTIONS = [
{ icon: BookOpen, label: 'Getting Started', prompt: 'How to use DASH and get started?' },
{ icon: BarChart2, label: 'Analyse UX metrics', action: 'analyse' },
{ icon: TrendingUp, label: 'Suggest UX improvements', action: 'ux_improve' },
{ icon: Plus, label: 'Create test session', action: 'create_session' }];


function parseSuggestions(raw: string): {content: string;suggestions: FollowUpAction[];} {
  const marker = '---SUGGESTIONS---';
  const endMarker = '---END---';
  const markerIdx = raw.indexOf(marker);
  if (markerIdx === -1) return { content: raw.trim(), suggestions: [] };

  const content = raw.substring(0, markerIdx).trim();
  const endIdx = raw.indexOf(endMarker, markerIdx);
  const suggestionsBlock = raw.substring(markerIdx + marker.length, endIdx === -1 ? undefined : endIdx).trim();
  const suggestions: FollowUpAction[] = suggestionsBlock.
  split('\n').
  map((line) => line.replace(/^-\s*/, '').trim()).
  filter((line) => line.length > 0).
  map((raw) => {
    // Parse ||tag|| from the suggestion line — handle various pipe-like characters
    const normalized = raw.replace(/[｜\u2016\uFF5C]/g, '|');
    const tagMatch = normalized.match(/\|\|(.+?)\|\|/);
    let label = normalized.replace(/\|\|.+?\|\|/g, '').trim();
    // Also strip any leftover [article_id:...] or (article:...) patterns
    label = label.replace(/\[article_id:[^\]]*\]/g, '').replace(/\(article:[^)]*\)/g, '').trim();
    // Remove trailing punctuation artifacts
    label = label.replace(/\s*[|]+\s*$/, '').trim();
    
    if (tagMatch) {
      const tag = tagMatch[1].trim();
      if (tag === 'create-session') {
        return { label: label || 'Create a test session', action: 'create-session' };
      }
      if (tag.startsWith('article:')) {
        const articleId = tag.replace('article:', '').trim();
        return { label: label || 'View article', articleId };
      }
    }
    // Fallback: check for article UUID pattern in the raw text even without || tags
    const articleFallback = normalized.match(/article[:\s]*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (articleFallback) {
      const fallbackLabel = label.replace(/article[:\s]*[0-9a-f-]{36}/gi, '').replace(/[|[\]()]/g, '').trim();
      return { label: fallbackLabel || 'View article', articleId: articleFallback[1] };
    }
    return { label, prompt: label };
  });

  return { content, suggestions };
}

const SCOPE_TYPES = [
{ id: 'chapter', name: 'Chapter' },
{ id: 'portfolio', name: 'Portfolio' },
{ id: 'programme', name: 'Programme' },
{ id: 'project', name: 'Project' }];


const TESTING_TYPES = [
{ id: 'prototype', name: 'Prototype Testing' },
{ id: 'system', name: 'System Testing' },
{ id: 'baseline', name: 'Baseline Testing' },
{ id: 'non-digital', name: 'Non-Digital Testing' }];


const STEPS_ORDER: CreateStep[] = ['testing_type', 'baseline_question_set', 'chapter', 'project', 'dates', 'remarks', 'additional_questions', 'preview'];
const TOTAL_STEPS = STEPS_ORDER.length;

const getStandardQuestions = (testingType: string, baselineQuestionSet?: string) => {
  const effectiveType = testingType === 'baseline' ? (baselineQuestionSet || 'system') : testingType;

  if (effectiveType === 'prototype') {
    return [
    { text: 'The product meets my needs.', scale: '1–6' },
    { text: 'The product is easy to use.', scale: '1–6' },
    { text: "How satisfied are you with the product's look and feel?", scale: '1–6' },
    { text: 'Rate your experience with the product/features.', scale: '1–6' }];
  } else if (effectiveType === 'system') {
    return [
    { text: 'I think that I would like to use this system frequently', scale: '1–5 (SUS)' },
    { text: 'I found the system unnecessarily complex', scale: '1–5 (SUS)' },
    { text: 'I thought the system was easy to use', scale: '1–5 (SUS)' },
    { text: 'I think that I would need the support of a technical person to be able to use this system', scale: '1–5 (SUS)' },
    { text: 'I found the various functions in this system were well integrated', scale: '1–5 (SUS)' },
    { text: 'I thought there was too much inconsistency in this system', scale: '1–5 (SUS)' },
    { text: 'I would imagine that most people would learn to use this system very quickly', scale: '1–5 (SUS)' },
    { text: 'I found the system very cumbersome to use', scale: '1–5 (SUS)' },
    { text: 'I felt very confident using the system', scale: '1–5 (SUS)' },
    { text: 'I needed to learn a lot of things before I could get going with this system', scale: '1–5 (SUS)' },
    { text: "How satisfied are you with the product's look and feel?", scale: '1–6' },
    { text: 'How satisfied are you with the system performance?', scale: '1–6' },
    { text: 'The product meets my needs.', scale: '1–6' },
    { text: 'Rate your experience with the product/features.', scale: '1–6' }];
  } else if (effectiveType === 'non-digital') {
    return [
    { text: 'Rate your experience with the product/features.', scale: '1–6' }];
  }
  return [];
};

// Simple Levenshtein distance check for fuzzy matching
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= a.length; i++) {matrix[i] = [i];}
  for (let j = 0; j <= b.length; j++) {matrix[0][j] = j;}
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return matrix[a.length][b.length];
}

// Fuzzy match scoring: higher = more similar (0 = no match)
function fuzzyScore(input: string, target: string): number {
  const inputLower = input.toLowerCase().trim();
  const targetLower = target.toLowerCase().trim();
  const inputStripped = inputLower.replace(/[^a-z0-9]/g, '');
  const targetStripped = targetLower.replace(/[^a-z0-9]/g, '');
  let best = 0;

  // Exact match
  if (targetLower === inputLower) return 100;
  // Substring match
  if (targetLower.includes(inputLower)) best = Math.max(best, 80);
  if (inputLower.includes(targetLower)) best = Math.max(best, 70);
  // Stripped substring
  if (targetStripped.includes(inputStripped)) best = Math.max(best, 75);
  if (inputStripped.includes(targetStripped)) best = Math.max(best, 65);

  // Character overlap ratio: what % of input chars appear in target (in order)
  let matchedChars = 0;
  let searchFrom = 0;
  for (const ch of inputStripped) {
    const idx = targetStripped.indexOf(ch, searchFrom);
    if (idx !== -1) {matchedChars++;searchFrom = idx + 1;}
  }
  const charOverlapRatio = inputStripped.length > 0 ? matchedChars / inputStripped.length : 0;
  if (charOverlapRatio >= 0.6) best = Math.max(best, Math.round(charOverlapRatio * 60));

  // Initials match
  const targetTokens = targetLower.split(/[\s\-_\.]+/).filter(Boolean);
  const targetInitials = targetTokens.map((t) => t[0]).join('');
  if (targetInitials.includes(inputStripped) || inputStripped.includes(targetInitials)) best = Math.max(best, 55);
  const initialsLev = levenshteinDistance(inputStripped, targetInitials);
  if (initialsLev <= 2) best = Math.max(best, 50 - initialsLev * 10);

  // Levenshtein on stripped
  const strippedLev = levenshteinDistance(inputStripped, targetStripped);
  const maxLen = Math.max(inputStripped.length, targetStripped.length);
  if (maxLen > 0) {
    const similarity = 1 - strippedLev / maxLen;
    if (similarity >= 0.4) best = Math.max(best, Math.round(similarity * 50));
  }

  // Word/token overlap
  const inputTokens = inputLower.split(/[\s\-_\.]+/).filter(Boolean);
  const matchingTokens = inputTokens.filter((t) => targetTokens.some((tt) => tt.includes(t) || t.includes(tt)));
  if (matchingTokens.length >= 1) {
    const tokenRatio = matchingTokens.length / inputTokens.length;
    best = Math.max(best, Math.round(tokenRatio * 45));
  }

  return best;
}

// Fade-in AI message component
const FadeInMarkdown = ({ content }: {content: string;}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}>
      
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children, ...props }) =>
          <div className="overflow-x-auto -mx-2.5 px-2.5 my-2">
              <table className="text-xs border-collapse whitespace-nowrap" {...props}>{children}</table>
            </div>

        }}>
        
        {content}
      </ReactMarkdown>
    </motion.div>);

};

const FloatingAIChat = () => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [scopeFlow, setScopeFlow] = useState<ScopeLevel | null>(null);
  const [scopeOptions, setScopeOptions] = useState<ScopeOption[]>([]);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create session wizard state
  const [createStep, setCreateStep] = useState<CreateStep | null>(null);
  const [createData, setCreateData] = useState<Partial<CreateSessionData>>({});
  const [createOptions, setCreateOptions] = useState<ScopeOption[]>([]);
  const [createLoading, setCreateLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Additional questions state
  const [questionTemplates, setQuestionTemplates] = useState<AdditionalQuestion[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<AdditionalQuestion[]>([]);
  const [uxImproveMode, setUxImproveMode] = useState(false);
  const [latestAiMsgId, setLatestAiMsgId] = useState<string | null>(null);

  const { toast } = useToast();
  const navigate = useNavigate();

  // Track the last user message ID for scrolling
  const lastUserMessageId = useRef<string | null>(null);
  const lastUserMessageCount = useRef(0);
  const wasLoading = useRef(false);

  // Scroll to bottom when chat is reopened
  useEffect(() => {
    if (isOpen && messages.length > 0 && scrollContainerRef.current) {
      setTimeout(() => {
        scrollContainerRef.current?.scrollTo({ top: scrollContainerRef.current.scrollHeight });
      }, 50);
    }
  }, [isOpen]);

  // Auto-scroll to bottom when user sends a new message
  useEffect(() => {
    const userMessages = messages.filter((m) => m.sender === 'user');
    if (userMessages.length > lastUserMessageCount.current) {
      lastUserMessageCount.current = userMessages.length;
      lastUserMessageId.current = userMessages[userMessages.length - 1]?.id || null;
      if (scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        setTimeout(() => {
          container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
        }, 100);
      }
    }
  }, [messages]);

  // After AI finishes responding, scroll up to the user's latest question with a gap
  useEffect(() => {
    if (wasLoading.current && !isLoading && lastUserMessageId.current) {
      setTimeout(() => {
        const el = document.getElementById(`msg-${lastUserMessageId.current}`);
        if (el && scrollContainerRef.current) {
          const container = scrollContainerRef.current;
          const elTop = el.offsetTop - container.offsetTop;
          // Leave a 12px gap from the top of the scroll area
          container.scrollTo({ top: elTop - 12, behavior: 'smooth' });
        }
      }, 300);
    }
    wasLoading.current = isLoading;
  }, [isLoading]);

  const handleCopy = async (content: string, messageId: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({ title: 'Failed to copy', variant: 'destructive' });
    }
  };

  const resetChat = () => {
    setMessages([]);
    setScopeFlow(null);
    setScopeOptions([]);
    setCreateStep(null);
    setCreateData({});
    setCreateOptions([]);
    setSelectedQuestions([]);
    setQuestionTemplates([]);
    setUxImproveMode(false);
    setLatestAiMsgId(null);
  };

  // ── Analyse UX flow ──
  const fetchScopeOptions = async (level: ScopeLevel) => {
    setScopeLoading(true);
    try {
      let data: ScopeOption[] = [];
      if (level === 'chapter') {
        const { data: chapters } = await supabase.from('chapters').select('id, name').order('name');
        data = (chapters || []).map((c) => ({ id: c.id, name: c.name }));
      } else if (level === 'portfolio') {
        const { data: portfolios } = await supabase.from('portfolios').select('id, name').order('name');
        data = (portfolios || []).map((p) => ({ id: p.id, name: p.name }));
      } else if (level === 'programme') {
        const { data: programmes } = await supabase.from('programmes').select('id, name').order('name');
        data = (programmes || []).map((p) => ({ id: p.id, name: p.name }));
      } else if (level === 'project') {
        const { data: projects } = await supabase.from('projects').select('id, name').eq('is_archived', false).order('name');
        data = (projects || []).map((p) => ({ id: p.id, name: p.name }));
      }
      setScopeOptions(data);
    } catch (err) {
      console.error('Error fetching scope options:', err);
    } finally {
      setScopeLoading(false);
    }
  };

  const handleAnalyseClick = () => {setScopeFlow('type');};

  const handleUXImproveClick = () => {
    setMessages([]);
    setIsLoading(true);
    setTimeout(() => {
      const aiId = Date.now().toString();
      setLatestAiMsgId(aiId);
      setTimeout(() => setLatestAiMsgId((prev) => prev === aiId ? null : prev), 8000);
      const aiMsg: Message = {
        id: aiId,
        content: 'Which project would you like me to suggest UX improvements for? Please type the project name.',
        sender: 'ai',
        timestamp: new Date()
      };
      setMessages([aiMsg]);
      setUxImproveMode(true);
      setIsLoading(false);
    }, 800);
  };

  const handleScopeTypeSelect = (type: string) => {
    setScopeFlow(type as ScopeLevel);
    fetchScopeOptions(type as ScopeLevel);
  };

  const handleScopeSelect = (option: ScopeOption, level: string) => {
    setScopeFlow(null);
    setScopeOptions([]);
    const prompt = `Analyse the UX metrics for the ${level} "${option.name}". Include SUS scores, CSAT Index, number of test sessions, and any notable trends or concerns. Present the data in a table if possible.`;
    sendMessage(prompt, { type: level, name: option.name });
  };

  // ── Create Session flow ──
  const handleCreateSessionClick = () => {
    setCreateStep('testing_type');
    setCreateData({});
    setCreateOptions([]);
    setSelectedQuestions([]);
  };

  const handleTestingTypeSelect = async (type: {id: string;name: string;}) => {
    setCreateData((prev) => ({ ...prev, testingType: type.id }));
    // Baseline needs a sub-step to choose question set
    if (type.id === 'baseline') {
      setCreateStep('baseline_question_set');
      return;
    }
    await fetchChaptersForType(type.id);
  };

  const handleBaselineQuestionSetSelect = async (questionSet: 'system' | 'non-digital') => {
    setCreateData((prev) => ({ ...prev, baselineQuestionSet: questionSet }));
    await fetchChaptersForType('baseline', questionSet);
  };

  const fetchChaptersForType = async (typeId: string, baselineQSet?: string) => {
    setCreateStep('chapter');
    setCreateLoading(true);
    try {
      const { data: chapters } = await supabase.from('chapters').select('id, name').order('name');
      const isNonDigital = typeId === 'non-digital' || (typeId === 'baseline' && baselineQSet === 'non-digital');
      if (isNonDigital) {
        const { data: projects } = await supabase.from('projects').select('id, chapter_id').eq('project_type', 'non-digital');
        const chapterIds = new Set((projects || []).map((p) => p.chapter_id));
        setCreateOptions((chapters || []).filter((c) => chapterIds.has(c.id)).map((c) => ({ id: c.id, name: c.name })));
      } else {
        setCreateOptions((chapters || []).map((c) => ({ id: c.id, name: c.name })));
      }
    } catch (err) {
      console.error('Error fetching chapters:', err);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleCreateChapterSelect = async (option: ScopeOption) => {
    setCreateData((prev) => ({ ...prev, chapterId: option.id, chapterName: option.name }));
    setCreateStep('project');
    setCreateLoading(true);
    try {
      let query = supabase.from('projects').select('id, name').eq('chapter_id', option.id).eq('is_archived', false).order('name');
      const isNonDigital = createData.testingType === 'non-digital' || (createData.testingType === 'baseline' && createData.baselineQuestionSet === 'non-digital');
      if (isNonDigital) {
        query = query.eq('project_type', 'non-digital');
      } else {
        query = query.or('project_type.eq.digital,project_type.is.null');
      }
      const { data: projects } = await query;
      setCreateOptions((projects || []).map((p) => ({ id: p.id, name: p.name })));
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleCreateProjectSelect = (option: ScopeOption) => {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);
    setCreateData((prev) => ({
      ...prev,
      projectId: option.id,
      projectName: option.name,
      startDate: today.toISOString().slice(0, 10),
      endDate: nextWeek.toISOString().slice(0, 10)
    }));
    setCreateStep('dates');
  };

  const handleDatesConfirm = () => {
    if (!createData.startDate || !createData.endDate) {
      toast({ title: 'Please fill in both dates.', variant: 'destructive' });
      return;
    }
    setCreateStep('remarks');
  };

  const handleRemarksConfirm = async () => {
    if (!createData.remarks?.trim()) {
      toast({ title: 'Please enter remarks.', variant: 'destructive' });
      return;
    }
    // Fetch question templates for additional questions step
    setCreateLoading(true);
    try {
      const { data: templates } = await supabase.from('custom_question_templates').select('*').order('created_at');
      const converted: AdditionalQuestion[] = (templates || []).map((t) => ({
        id: `template_${t.id}`,
        text: t.text,
        type: t.type,
        lowLabel: t.low_label || undefined,
        highLabel: t.high_label || undefined,
        metrics: t.metrics,
        scale: t.scale || undefined,
        metricType: t.metric_type
      }));
      setQuestionTemplates(converted);
    } catch (err) {
      console.error('Error fetching templates:', err);
    } finally {
      setCreateLoading(false);
    }
    setCreateStep('additional_questions');
  };

  const toggleQuestion = (q: AdditionalQuestion) => {
    setSelectedQuestions((prev) => {
      const exists = prev.find((sq) => sq.id === q.id);
      if (exists) return prev.filter((sq) => sq.id !== q.id);
      return [...prev, { ...q, id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }];
    });
  };

  const removeSelectedQuestion = (id: string) => {
    setSelectedQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleAdditionalQuestionsConfirm = () => {
    setCreateData((prev) => ({ ...prev, additionalQuestions: selectedQuestions }));
    setCreateStep('preview');
  };

  const handleCreateSubmit = async () => {
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.from('surveys').insert({
        chapter_id: createData.chapterId,
        chapter_name: createData.chapterName,
        project_id: createData.projectId,
        project_name: createData.projectName,
        start_date: createData.startDate,
        end_date: createData.endDate,
        testing_type: createData.testingType,
        remarks: createData.remarks,
        additional_questions: createData.additionalQuestions || []
      }).select();

      if (error) throw error;

      const surveyId = data?.[0]?.id;
      const testType = createData.testingType;
      const projName = createData.projectName;
      // For baseline, pass the effective question set type so the form knows which questions to show
      const surveyType = testType === 'baseline' ? createData.baselineQuestionSet : testType;
      const surveyLink = `${window.location.origin}/survey?id=${surveyId}&type=${surveyType}&name=${encodeURIComponent(projName)}`;

      const addlCount = (createData.additionalQuestions || []).length;

      setCreateStep(null);
      setCreateData({});
      setCreateOptions([]);
      setSelectedQuestions([]);
      setQuestionTemplates([]);

      setMessages((prev) => [...prev, {
        id: Date.now().toString(),
        content: `✅ **Test session created successfully!**\n\n- **Project:** ${projName}\n- **Chapter:** ${createData.chapterName}\n- **Type:** ${testType}\n- **Period:** ${createData.startDate} to ${createData.endDate}\n- **Remarks:** ${createData.remarks}\n- **Additional questions:** ${addlCount}`,
        sender: 'ai',
        timestamp: new Date(),
        surveyLink: surveyLink
      }]);

      toast({ title: 'Test session created!' });
    } catch (error) {
      console.error('Error creating survey:', error);
      toast({ title: 'Error', description: 'Failed to create test session.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCreateStepBack = (): (() => void) | null => {
    switch (createStep) {
      case 'testing_type':return () => {setCreateStep(null);setCreateData({});};
      case 'baseline_question_set':return () => setCreateStep('testing_type');
      case 'chapter':return () => {
        if (createData.testingType === 'baseline') {
          setCreateStep('baseline_question_set');
        } else {
          setCreateStep('testing_type');
        }
      };
      case 'project':return () => {setCreateStep('chapter');fetchChaptersForType(createData.testingType!, createData.baselineQuestionSet);};
      case 'dates':return () => {setCreateStep('project');handleCreateChapterSelect({ id: createData.chapterId!, name: createData.chapterName! });};
      case 'remarks':return () => setCreateStep('dates');
      case 'additional_questions':return () => setCreateStep('remarks');
      case 'preview':return () => setCreateStep('additional_questions');
      default:return null;
    }
  };

  // ── Send message ──
  const sendMessage = async (text?: string, scope?: {type: string;name: string;}) => {
    const msg = text || inputMessage.trim();
    if (!msg || isLoading) return;

    // Detect intent to create a test session (but NOT "how to" / informational queries)
    const isInformationalQuery = /\b(how\s+(to|do|does|can|is)|what\s+(is|are|does)|explain|tell\s+me\s+about|guide|help|learn|understand)\b/i.test(msg);
    const createSessionPattern = /\b(create|start|new|set\s*up|make)\b.*\b(test\s*session|survey|test)\b/i;
    if (!isInformationalQuery && createSessionPattern.test(msg)) {
      const userMessage: Message = { id: Date.now().toString(), content: msg, sender: 'user', timestamp: new Date() };
      setMessages((prev) => [...prev, userMessage]);
      setInputMessage('');
      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), content: "Sure! Let's create a test session. Please select the testing type to get started.", sender: 'ai', timestamp: new Date() }]);
      handleCreateSessionClick();
      return;
    }

    const userMessage: Message = { id: Date.now().toString(), content: msg, sender: 'user', timestamp: new Date() };
    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    const body: any = {};
    let resolvedProjectId: string | null = null;
    let resolvedProjectName: string | null = null;
    if (uxImproveMode) {
      // Try exact (case-insensitive) match first
      const { data: exactProjects } = await supabase.from('projects').select('id, name').ilike('name', msg.trim()).limit(1);
      if (exactProjects && exactProjects.length > 0) {
        resolvedProjectId = exactProjects[0].id;
        resolvedProjectName = exactProjects[0].name;
        body.message = `Based on the UX testing data for the project "${resolvedProjectName}", provide specific, actionable UX improvement suggestions. Focus on areas where metrics indicate room for improvement (e.g. low SUS scores, low CSAT Index, poor look and feel or usability ratings). Structure your response with clear recommendations, prioritised by impact. Do NOT provide a general overview of the project — only suggest concrete UX improvements.`;
        body.scope_type = 'project';
        body.scope_name = resolvedProjectName;
      } else {
        // No exact match — find similar project names
        const { data: allProjects } = await supabase.from('projects').select('id, name').eq('is_archived', false).order('name');
        const inputLower = msg.trim().toLowerCase();
        const scored = (allProjects || []).
        map((p) => ({ ...p, score: fuzzyScore(inputLower, p.name) })).
        filter((p) => p.score >= 20).
        sort((a, b) => b.score - a.score).
        slice(0, 5);
        const similar = scored;

        let aiReply = `I couldn't find a project matching **"${msg.trim()}"**. Could there be a spelling error?\n\nPlease try retyping the project name.`;
        if (similar.length > 0) {
          aiReply += `\n\nDid you mean one of these?`;
        }
        const replyId = (Date.now() + 1).toString();
        setLatestAiMsgId(replyId);
        setTimeout(() => setLatestAiMsgId((prev) => prev === replyId ? null : prev), 8000);
        const replyMsg: Message = { id: replyId, content: aiReply, sender: 'ai', timestamp: new Date() };
        if (similar.length > 0) {
          replyMsg.suggestedProjects = similar.map((p) => ({ id: p.id, name: p.name }));
        }
        setMessages((prev) => [...prev, replyMsg]);
        setUxImproveMode(true);
        setIsLoading(false);
        return;
      }
      setUxImproveMode(false);
    } else {
      body.message = msg;
      if (scope) {body.scope_type = scope.type;body.scope_name = scope.name;}
    }


    try {
      const { data, error } = await supabase.functions.invoke('ai-chat-enhanced', { body });
      if (error) {
        if (error.message?.includes('429')) {toast({ title: 'Rate Limited', description: 'Please wait a moment and try again.', variant: 'destructive' });return;}
        if (error.message?.includes('402')) {toast({ title: 'Credits Exhausted', description: 'AI credits have been used up.', variant: 'destructive' });return;}
        throw error;
      }
      const newId = (Date.now() + 1).toString();
      setLatestAiMsgId(newId);
      // Clear animation flag after animation duration (7s for word-by-word)
      setTimeout(() => setLatestAiMsgId((prev) => prev === newId ? null : prev), 8000);
      const parsed = parseSuggestions(data.response);
      const newMsg: Message = { id: newId, content: parsed.content, sender: 'ai', timestamp: new Date() };
      if (resolvedProjectId && resolvedProjectName) {
        newMsg.projectLink = { id: resolvedProjectId, name: resolvedProjectName };
      }
      newMsg.followUpActions = parsed.suggestions;
      setMessages((prev) => [...prev, newMsg]);
    } catch (error) {
      console.error('Error sending message:', error);
      toast({ title: 'Error', description: 'Failed to send message. Please try again.', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {e.preventDefault();sendMessage();}
  };

  const isInWizard = scopeFlow || createStep;

  // ── Render scope selector (Analyse UX) ──
  const renderScopeSelector = () => {
    if (scopeFlow === 'type') {
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <button onClick={() => setScopeFlow(null)} className="p-1 hover:bg-gray-100 rounded"><ChevronLeft className="h-4 w-4 text-gray-500" /></button>
            <p className="text-sm text-gray-600 font-medium">Select a scope to analyse:</p>
          </div>
          <div className="grid gap-2">
            {SCOPE_TYPES.map((type) =>
            <button key={type.id} onClick={() => handleScopeTypeSelect(type.id)} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left">
                <BarChart2 className="h-4 w-4 text-blue-600 shrink-0" />
                <span className="text-sm text-gray-700">{type.name}</span>
              </button>
            )}
          </div>
        </div>);

    }
    const levelLabel = scopeFlow;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setScopeFlow('type')} className="p-1 hover:bg-gray-100 rounded"><ChevronLeft className="h-4 w-4 text-gray-500" /></button>
          <p className="text-sm text-gray-600 font-medium">Select a {levelLabel}:</p>
        </div>
        {scopeLoading ?
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-blue-600" /></div> :
        scopeOptions.length === 0 ?
        <p className="text-sm text-gray-400 text-center py-4">No {levelLabel}s found.</p> :

        <div className="grid gap-1.5">
            {scopeOptions.map((option) =>
          <button key={option.id} onClick={() => handleScopeSelect(option, levelLabel)} className="p-2.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left text-sm text-gray-700 truncate">
                {option.name}
              </button>
          )}
          </div>
        }
      </div>);

  };

  // ── Render create session wizard ──
  const renderCreateWizard = () => {
    const backFn = getCreateStepBack();
    const stepLabels: Record<CreateStep, string> = {
      testing_type: 'Select testing type',
      baseline_question_set: 'Select question set',
      chapter: 'Select chapter',
      project: 'Select project',
      dates: 'Set dates',
      remarks: 'Add remarks',
      additional_questions: 'Additional questions',
      preview: 'Review & confirm',
      confirm: 'Confirm'
    };

    // For non-baseline, skip the baseline_question_set step in progress display
    const isBaseline = createData.testingType === 'baseline';
    const visibleSteps = isBaseline ? STEPS_ORDER : STEPS_ORDER.filter(s => s !== 'baseline_question_set');
    const stepNumber = visibleSteps.indexOf(createStep!) + 1;
    const totalVisible = visibleSteps.length;

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 mb-1">
          {backFn &&
          <button onClick={backFn} className="p-1 hover:bg-gray-100 rounded"><ChevronLeft className="h-4 w-4 text-gray-500" /></button>
          }
          <div className="flex-1">
            <p className="text-sm text-gray-600 font-medium">{stepLabels[createStep!]}</p>
            <p className="text-[10px] text-gray-400">Step {stepNumber} of {totalVisible}</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="flex gap-1">
          {visibleSteps.map((_, i) =>
          <div key={i} className={`h-1 flex-1 rounded-full ${i < stepNumber ? 'bg-blue-500' : 'bg-gray-200'}`} />
          )}
        </div>

        {createStep === 'testing_type' &&
        <div className="grid gap-2 mt-2">
            {TESTING_TYPES.map((type) =>
          <button key={type.id} onClick={() => handleTestingTypeSelect(type)} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left">
                <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
                <span className="text-sm text-gray-700">{type.name}</span>
              </button>
          )}
          </div>
        }

        {createStep === 'baseline_question_set' &&
        <div className="grid gap-2 mt-2">
            <button onClick={() => handleBaselineQuestionSetSelect('system')} className={`flex flex-col gap-1 p-3 rounded-lg border transition-colors text-left ${createData.baselineQuestionSet === 'system' ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'}`}>
              <span className="text-sm font-medium text-gray-700">System Testing Questions</span>
              <span className="text-xs text-gray-500">SUS + CSAT questions for digital products</span>
            </button>
            <button onClick={() => handleBaselineQuestionSetSelect('non-digital')} className={`flex flex-col gap-1 p-3 rounded-lg border transition-colors text-left ${createData.baselineQuestionSet === 'non-digital' ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'}`}>
              <span className="text-sm font-medium text-gray-700">Non-Digital Questions</span>
              <span className="text-xs text-gray-500">CSAT question for non-digital products</span>
            </button>
          </div>
        }

        {createStep === 'chapter' && (
        createLoading ?
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-blue-600" /></div> :
        createOptions.length === 0 ?
        <p className="text-sm text-gray-400 text-center py-4">No chapters found.</p> :

        <div className="grid gap-1.5 mt-2">
              {createOptions.map((opt) =>
          <button key={opt.id} onClick={() => handleCreateChapterSelect(opt)} className="p-2.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left text-sm text-gray-700 truncate">{opt.name}</button>
          )}
            </div>)

        }

        {createStep === 'project' && (
        createLoading ?
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-blue-600" /></div> :
        createOptions.length === 0 ?
        <p className="text-sm text-gray-400 text-center py-4">No projects found for this chapter.</p> :

        <div className="grid gap-1.5 mt-2">
              {createOptions.map((opt) =>
          <button key={opt.id} onClick={() => handleCreateProjectSelect(opt)} className="p-2.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left text-sm text-gray-700 truncate">{opt.name}</button>
          )}
            </div>)

        }

        {createStep === 'dates' &&
        <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Start date</label>
              <Input type="date" value={createData.startDate || ''} onChange={(e) => setCreateData((prev) => ({ ...prev, startDate: e.target.value }))} className="text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">End date</label>
              <Input type="date" value={createData.endDate || ''} onChange={(e) => setCreateData((prev) => ({ ...prev, endDate: e.target.value }))} className="text-sm" />
            </div>
            <Button onClick={handleDatesConfirm} className="w-full" size="sm">Continue</Button>
          </div>
        }

        {createStep === 'remarks' &&
        <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Remarks / session description</label>
              <textarea
              value={createData.remarks || ''}
              onChange={(e) => setCreateData((prev) => ({ ...prev, remarks: e.target.value }))}
              placeholder="E.g. Round 1 prototype testing with 5 users..."
              maxLength={200}
              className="w-full text-sm border border-gray-200 rounded-lg p-2.5 resize-none h-20 focus:outline-none focus:ring-2 focus:ring-blue-300" />
            
              <p className="text-[10px] text-gray-400 text-right">{(createData.remarks || '').length}/200</p>
            </div>
            <Button onClick={handleRemarksConfirm} className="w-full" size="sm">Continue</Button>
          </div>
        }

        {createStep === 'additional_questions' &&
        <div className="space-y-3 mt-2">
            {/* Selected questions */}
            {selectedQuestions.length > 0 &&
          <div className="space-y-1.5">
                <p className="text-xs text-gray-500 font-medium">Selected ({selectedQuestions.length})</p>
                {selectedQuestions.map((q) =>
            <div key={q.id} className="flex items-start gap-2 p-2 bg-blue-50 border border-blue-200 rounded-lg text-xs">
                    <span className="flex-1 text-gray-700">{q.text}</span>
                    <button onClick={() => removeSelectedQuestion(q.id)} className="shrink-0 p-0.5 hover:bg-blue-100 rounded">
                      <X className="h-3 w-3 text-gray-400" />
                    </button>
                  </div>
            )}
              </div>
          }

            {/* Available templates */}
            {createLoading ?
          <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-blue-600" /></div> :
          questionTemplates.length === 0 ?
          <p className="text-xs text-gray-400 text-center py-2">No question templates available. You can skip this step.</p> :

          <div className="space-y-1.5">
                <p className="text-xs text-gray-500 font-medium">Available templates</p>
                {questionTemplates.map((q) => {
              const isSelected = selectedQuestions.some((sq) => sq.text === q.text);
              return (
                <button
                  key={q.id}
                  onClick={() => !isSelected && toggleQuestion(q)}
                  disabled={isSelected}
                  className={`w-full text-left p-2 rounded-lg border text-xs transition-colors ${
                  isSelected ?
                  'border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed' :
                  'border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-gray-700'}`
                  }>
                  
                      <span className="block">{q.text}</span>
                      {q.metrics && <span className="text-[10px] text-gray-400 mt-0.5 block">{q.metrics} · Scale {q.scale || 6}</span>}
                    </button>);

            })}
              </div>
          }

            <Button onClick={handleAdditionalQuestionsConfirm} className="w-full" size="sm">
              {selectedQuestions.length > 0 ? `Continue with ${selectedQuestions.length} question${selectedQuestions.length > 1 ? 's' : ''}` : 'Skip & continue'}
            </Button>
          </div>
        }

        {createStep === 'preview' &&
        <div className="space-y-3 mt-2">
            {/* Session details */}
            <div className="bg-gray-50 rounded-lg p-3 space-y-2 text-sm">
              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Session details</p>
              <div className="flex justify-between"><span className="text-gray-500">Testing type</span><span className="text-gray-800 font-medium capitalize">{createData.testingType}</span></div>
              {createData.testingType === 'baseline' && <div className="flex justify-between"><span className="text-gray-500">Question set</span><span className="text-gray-800 font-medium capitalize">{createData.baselineQuestionSet === 'non-digital' ? 'Non-Digital' : 'System Testing'}</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">Chapter</span><span className="text-gray-800 font-medium">{createData.chapterName}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Project</span><span className="text-gray-800 font-medium">{createData.projectName}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Start date</span><span className="text-gray-800 font-medium">{createData.startDate}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">End date</span><span className="text-gray-800 font-medium">{createData.endDate}</span></div>
              <div><span className="text-gray-500">Remarks</span><p className="text-gray-800 text-xs mt-0.5">{createData.remarks}</p></div>
            </div>

            {/* Standard questions */}
            {createData.testingType !== 'non-digital' &&
          <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Standard questions</p>
                <div className="space-y-1">
                  {getStandardQuestions(createData.testingType!, createData.baselineQuestionSet).map((q, i) =>
              <div key={i} className="flex items-start gap-2 text-xs">
                      <span className="text-gray-400 shrink-0 w-4 text-right">{i + 1}.</span>
                      <span className="flex-1 text-gray-700">{q.text}</span>
                      <span className="text-[10px] text-gray-400 shrink-0">{q.scale}</span>
                    </div>
              )}
                </div>
              </div>
          }

            {/* Additional questions */}
            {selectedQuestions.length > 0 &&
          <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Additional questions ({selectedQuestions.length})</p>
                <div className="space-y-1">
                  {selectedQuestions.map((q, i) =>
              <div key={q.id} className="flex items-start gap-2 text-xs">
                      <span className="text-gray-400 shrink-0 w-4 text-right">{i + 1}.</span>
                      <div className="flex-1">
                        <span className="text-gray-700">{q.text}</span>
                        {q.metrics && <span className="text-[10px] text-gray-400 block">{q.metrics}</span>}
                      </div>
                      <span className="text-[10px] text-gray-400 shrink-0">Scale {q.scale || 6}</span>
                    </div>
              )}
                </div>
              </div>
          }

            <Button onClick={handleCreateSubmit} className="w-full" size="sm" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Create test session
            </Button>
          </div>
        }
      </div>);

  };

  return (
    <>
      {isOpen &&
      <div data-tour="ai-chat-window" className={`fixed z-50 shadow-2xl rounded-xl overflow-hidden border border-gray-200 bg-white transition-all duration-300 ${
      isExpanded ? 'inset-4' : 'bottom-20 right-4 left-4 sm:left-auto sm:right-6 sm:w-[380px] h-[520px] max-w-[calc(100vw-2rem)]'}`
      }>
          <div className="flex items-center justify-between px-4 py-3 text-white" style={{ background: 'linear-gradient(to right, #1B65F8, #00DCFF)' }}>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              <span className="font-semibold text-sm">DASH AI</span>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={resetChat} className="p-1 hover:bg-white/20 rounded transition-colors" title="New chat"><RotateCcw className="h-4 w-4" /></button>
              <button onClick={() => setIsExpanded(!isExpanded)} className="p-1 hover:bg-white/20 rounded transition-colors" title={isExpanded ? 'Minimise' : 'Expand'}>
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button onClick={() => {setIsOpen(false);setIsExpanded(false);}} className="p-1 hover:bg-white/20 rounded transition-colors" title="Close"><X className="h-4 w-4" /></button>
            </div>
          </div>

            <div className="flex flex-col h-[calc(100%-52px)] min-w-0 w-full overflow-hidden">
              <div ref={scrollContainerRef} className="flex-1 p-4 min-w-0 w-full overflow-y-auto overflow-x-auto">
              {scopeFlow ?
            renderScopeSelector() :
            createStep ?
            renderCreateWizard() :
            messages.length === 0 ?
            <div className="flex flex-col items-center justify-center h-full">
                   <div className="relative w-44 h-44">
                     {/* Scanning line effect */}
                     <div className="absolute inset-0 overflow-hidden rounded-full z-10 pointer-events-none animate-[techRevealClip_0.8s_ease-out_forwards]">
                       <div className="absolute w-full h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-[scanLine_0.8s_ease-out_forwards] opacity-80" />
                     </div>
                     {/* Circuit ring */}
                     <div className="absolute inset-[-4px] rounded-full border border-blue-400/0 animate-[circuitRing_0.6s_ease-out_0.2s_forwards]" />
                     {/* Lottie animation with reveal */}
                     <canvas
                  ref={(canvas) => {
                    if (canvas && !canvas.dataset.lottieInit) {
                      canvas.dataset.lottieInit = 'true';
                      new DotLottie({
                        autoplay: true,
                        loop: true,
                        canvas,
                        src: 'https://lottie.host/74fda10f-6dce-4cc5-bf6d-0879f8fa9b2f/wLa24LdLEg.lottie'
                      });
                    }
                  }}
                  className="w-44 h-44 opacity-0"
                  style={{
                    filter: 'drop-shadow(0 0 8px rgba(59,130,246,0.3))',
                    animation: 'techFadeIn 0.5s ease-out 0.4s forwards, floatAfterReveal 3s ease-in-out 0.9s infinite'
                  }} />
                
                     <style>{`
                       @keyframes techFadeIn {
                         0% { opacity: 0; transform: scale(0.85); filter: blur(4px) brightness(1.5); }
                         60% { opacity: 1; transform: scale(1.03); filter: blur(0px) brightness(1.2); }
                         100% { opacity: 0.9; transform: scale(1); filter: blur(0px) brightness(1); }
                       }
                       @keyframes floatAfterReveal {
                         0%, 100% { transform: translateY(0); }
                         50% { transform: translateY(-6px); }
                       }
                       @keyframes scanLine {
                         0% { top: 0%; }
                         100% { top: 100%; }
                       }
                       @keyframes techRevealClip {
                         0% { clip-path: inset(0 0 100% 0); }
                         100% { clip-path: inset(0 0 0% 0); }
                       }
                       @keyframes circuitRing {
                         0% { border-color: rgba(96,165,250,0); transform: scale(0.8); }
                         50% { border-color: rgba(96,165,250,0.5); transform: scale(1.05); }
                         100% { border-color: rgba(96,165,250,0); transform: scale(1); }
                       }
                     `}</style>
                   </div>
                   <p className="text-sm text-gray-400 text-center px-4 -mt-6 opacity-0 animate-[techFadeIn_0.4s_ease-out_0.7s_forwards]">Hello, I'm DASH AI!<br />Try a suggestion below or ask me anything.</p>
                </div> :

            <div className="space-y-3 w-full min-w-0">
                  {messages.map((message) =>
              <div key={message.id} id={`msg-${message.id}`} className={`flex items-start gap-2 min-w-0 ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {message.sender === 'ai' && <Bot className="h-5 w-5 mt-1 text-blue-600 shrink-0" />}
                      <div className={`min-w-0 p-2.5 rounded-lg text-sm text-left ${message.sender === 'user' ? 'max-w-[80%] bg-gray-100 text-gray-900' : 'max-w-[calc(100%-2rem)] bg-gray-100 text-gray-900'}`}>
                        <div className="prose prose-sm max-w-none [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>p]:mb-2 [&>p:last-child]:mb-0 [&>ul]:mb-2 [&>ol]:mb-2 [&>h1]:mt-3 [&>h1]:mb-1.5 [&>h2]:mt-3 [&>h2]:mb-1.5 [&>h3]:mt-2 [&>h3]:mb-1 [&>h4]:mt-2 [&>h4]:mb-1 [&_li]:mb-1 [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-gray-300 [&_td]:px-2 [&_td]:py-1 [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_code]:break-all">
                          {message.sender === 'ai' && message.id === latestAiMsgId ?
                    <FadeInMarkdown content={message.content.trim()} /> :

                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ children, ...props }) =>
                        <div className="overflow-x-auto -mx-2.5 px-2.5 my-2">
                                    <table className="text-xs border-collapse whitespace-nowrap" {...props}>{children}</table>
                                  </div>

                      }}>
                      
                              {message.content.trim()}
                            </ReactMarkdown>
                    }
                        </div>
                        {message.surveyLink &&
                  <div className="mt-2 flex flex-col items-center gap-2 border-t border-gray-200 pt-2">
                            <div className="bg-white p-1 rounded border border-gray-200">
                              <QRCodeSVG value={message.surveyLink} size={120} level="H" includeMargin={true} bgColor="#FFFFFF" fgColor="#000000" />
                            </div>
                            <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs"
                      onClick={() => {
                        navigator.clipboard.writeText(message.surveyLink!);
                        toast({ title: 'Link copied', description: 'Survey link copied to clipboard' });
                      }}>
                      
                              <Copy className="h-3 w-3 mr-1" />
                              Copy survey link
                            </Button>
                          </div>
                  }
                        {message.sender === 'ai' &&
                  <button onClick={() => handleCopy(message.content, message.id)} className="mt-1.5 flex items-center gap-1 text-[10px] text-gray-400 hover:text-gray-600 transition-colors" title="Copy to clipboard">
                            {copiedId === message.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          </button>
                  }
                        {message.sender === 'ai' && !isLoading && (message.projectLink || message.suggestedProjects && message.suggestedProjects.length > 0 || message.followUpActions && message.followUpActions.length > 0) &&
                  <div className="mt-2 border-t border-gray-200 pt-2 flex flex-wrap gap-1.5 justify-start text-left">
                            {message.projectLink &&
                    <button
                      onClick={() => {
                        navigate(`/project/${message.projectLink!.id}`);
                        setIsOpen(false);
                        setTimeout(() => {
                          const main = document.querySelector('main');
                          if (main) main.scrollTo({ top: 0, behavior: 'instant' });
                          else window.scrollTo({ top: 0, behavior: 'instant' });
                        }, 300);
                      }}
                      className="ai-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-xs text-gray-600 text-left">
                      
                                <BarChart2 className="h-3 w-3" />
                                View {message.projectLink.name} metrics
                              </button>
                    }
                            {message.suggestedProjects && message.suggestedProjects.map((p) =>
                    <button
                      key={p.id}
                      onClick={() => {
                        setInputMessage(p.name);
                        setTimeout(() => sendMessage(p.name), 100);
                      }}
                      className="ai-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-xs text-gray-600 text-left">
                      
                                {p.name}
                              </button>
                    )}
                            {message.followUpActions && message.followUpActions.map((action, idx) => {
                      const isCreateSession = action.action === 'create-session' || /\b(create|start|set\s*up)\b.*\b(test\s*session|survey|test)\b/i.test(action.label);
                      const isArticleLink = !!action.articleId;
                      return <button
                      key={`f-${idx}`}
                      onClick={() => {
                        if (isCreateSession) {
                          handleCreateSessionClick();
                        } else if (isArticleLink) {
                          setIsOpen(false);
                          // Add timestamp param to force React Router to re-render even on same route
                          navigate(`/help-centre?article=${action.articleId}&_t=${Date.now()}`, { replace: false });
                          setTimeout(() => {
                            const main = document.querySelector('main');
                            if (main) main.scrollTo({ top: 0, behavior: 'instant' });
                            else window.scrollTo({ top: 0, behavior: 'instant' });
                          }, 300);
                        } else if (action.prompt) {
                          sendMessage(action.prompt);
                        }
                      }}
                      className="ai-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-xs text-gray-600 text-left">
                      
                                {isCreateSession && <Plus className="h-3 w-3" />}
                                {isArticleLink && <BookOpen className="h-3 w-3" />}
                                {action.label}
                              </button>;
                    })}
                          </div>
                  }
                      </div>
                      {message.sender === 'user' && <User className="h-5 w-5 mt-1 text-gray-400 shrink-0" />}
                    </div>
              )}
                  {isLoading &&
              <div className="flex items-center gap-2">
                      <Bot className="h-5 w-5 text-blue-600" />
                      <LoaderOne />
                    </div>
              }
                </div>
            }
            </div>

            <div className="px-3 pt-2 pb-2 border-t min-w-0 overflow-hidden">
              {!isInWizard && messages.length === 0 &&
            <div className="flex flex-wrap gap-1.5 mb-2 justify-start">
                  {SUGGESTIONS.map((s, i) =>
              <button
                key={`s-${i}`}
                onClick={() => {
                  if (s.action === 'analyse') handleAnalyseClick();else
                  if (s.action === 'create_session') handleCreateSessionClick();else
                  if (s.action === 'ux_improve') handleUXImproveClick();else
                  sendMessage(s.prompt);
                }}
                disabled={isLoading}
                className="ai-pill flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-xs text-gray-600 whitespace-nowrap shrink-0 disabled:opacity-50">
                
                      <s.icon className="h-3 w-3 text-blue-600" />
                      {s.label}
                    </button>
              )}
                </div>
            }
              <div className="flex gap-2">
                <Input value={inputMessage} onChange={(e) => setInputMessage(e.target.value)} onKeyDown={handleKeyPress} placeholder="Ask me anything..." disabled={isLoading || !!createStep} className="flex-1 text-sm" />
                <Button onClick={() => sendMessage()} disabled={isLoading || !inputMessage.trim() || !!createStep} size="icon" className="shrink-0">
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-[10px] text-gray-400 text-center mt-1.5">AI may make mistakes. Please verify all important information.</p>
            </div>
          </div>
        </div>
      }

      <button
        data-tour="ai-chat"
        onClick={() => setIsOpen(!isOpen)}
        className="ai-fab fixed bottom-6 right-6 z-40 w-12 h-12 text-white rounded-full shadow-lg transition-all duration-300 flex items-center justify-center"
        style={{ background: 'linear-gradient(to right, #1B65F8, #00DCFF)' }}
        title="DASH AI">
        
        {isOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
      </button>
    </>);

};

export default FloatingAIChat;