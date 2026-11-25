// @ts-nocheck

import React, { useEffect, useState, useMemo } from 'react';
import { getSupportModalityTooltip } from '@/lib/utils/supportModality';
import { useSidebar } from '@/components/ui/sidebar';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import TooltipHelper from '@/components/ui/TooltipHelper';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { BookmarkTabs as Tabs, BookmarkTabsContent as TabsContent, BookmarkTabsList as TabsList, BookmarkTabsTrigger as TabsTrigger } from '@/components/ui/tabs-like-bookmark';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, Clock, CheckCircle2, ArrowUpDown, Mail, Send, Loader2, HelpCircle, MoreVertical, X, Check } from 'lucide-react';
import PulseDonutChart from '@/components/PulseCheck/PulseDonutChart';
import RemarkDropdown from '@/components/PulseCheck/RemarkDropdown';
import { format, differenceInDays, addMonths } from 'date-fns';
import { Link } from 'react-router-dom';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { fiscalYears } from '@/lib/data';
import WatchlistKebab from '@/components/Watchlist/WatchlistKebab';
import BookmarkToggle from '@/components/Watchlist/BookmarkToggle';

interface Project {
  id: string;
  name: string;
  chapter_id: string;
  support_modality: string[] | null;
  programme_name: string | null;
  lastTestedPrototype?: string;
  lastTestedSystem?: string;
}
interface TestingRequirement {
  projectId: string;
  projectName: string;
  chapterId: string;
  programmeName: string | null;
  supportModality: string[];
  testType: 'prototype' | 'system';
  lastTested: string | null;
  status: 'overdue' | 'upcoming' | 'compliant' | 'na' | 'never_tested';
  daysOverdue?: number;
  daysUntilDue?: number;
  nextDueDate?: string;
  holdReason?: string | null;
  holdDate?: string | null;
  susScore?: number | null;
  csatScore?: number | null;
  responseCount?: number | null;
  projectCreatedAt?: string | null;
  surveyId?: string | null;
}

// Compliance thresholds
const SUS_THRESHOLD = 68;
const CSAT_THRESHOLD = 75;

const isMetricCompliant = (req: TestingRequirement): boolean => {
  const hasSus = req.susScore !== null && req.susScore !== undefined;
  const hasCsat = req.csatScore !== null && req.csatScore !== undefined;

  // If no metrics at all (e.g. zero responses), not compliant
  if (!hasSus && !hasCsat) return false;

  // If only SUS exists (no CSAT data), check SUS only
  if (hasSus && !hasCsat) return req.susScore! >= SUS_THRESHOLD;

  // If both exist, both must pass
  if (hasSus && req.susScore! < SUS_THRESHOLD) return false;
  if (hasCsat && req.csatScore! < CSAT_THRESHOLD) return false;
  return true;
};
interface Chapter {
  id: string;
  name: string;
}

const PulseCheck: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { state: sidebarState, isMobile } = useSidebar();
  const [requirements, setRequirements] = useState<TestingRequirement[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [selectedModality, setSelectedModality] = useState<string>('all');
  const [selectedTestType, setSelectedTestType] = useState<string>('all');

  // FY / Quarter filter
  const getCurrentFiscalYear = () => {
    const now = new Date();
    const fy = now.getMonth() < 3 ? now.getFullYear() : now.getFullYear() + 1;
    return fiscalYears.find(f => f.id === `fy${fy}`)?.id || fiscalYears[0]?.id || '';
  };


  // Unified sort configs for each table
  const [healthySort, setHealthySort] = useState<{ col: string; dir: 'asc' | 'desc' }>({ col: 'nextDue', dir: 'asc' });
  const [neverTestedSort, setNeverTestedSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const [overdueSort, setOverdueSort] = useState<{ col: string; dir: 'asc' | 'desc' }>({ col: 'daysOverdue', dir: 'desc' });
  const [belowTargetSort, setBelowTargetSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const [projectViewSort, setProjectViewSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const [dueSoonSort, setDueSoonSort] = useState<{ col: string; dir: 'asc' | 'desc' }>({ col: 'daysUntilDue', dir: 'asc' });
  const [activeTab, setActiveTab] = useState<string>('action_required');

  // Pagination states for each table (10 rows at a time)
  const ROWS_PER_BATCH = 10;
  const [healthyVisible, setHealthyVisible] = useState(ROWS_PER_BATCH);
  const [neverTestedVisible, setNeverTestedVisible] = useState(ROWS_PER_BATCH);
  const [overdueVisible, setOverdueVisible] = useState(ROWS_PER_BATCH);
  const [belowTargetVisible, setBelowTargetVisible] = useState(ROWS_PER_BATCH);
  const [projectViewVisible, setProjectViewVisible] = useState(ROWS_PER_BATCH);
  const [dueSoonVisible, setDueSoonVisible] = useState(ROWS_PER_BATCH);

  // Send reminder states
  const [selectedProjects, setSelectedProjects] = useState<Set<string>>(new Set());
  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [projectTeamMembers, setProjectTeamMembers] = useState<Record<string, {id: string;name: string;email: string | null;}[]>>({});
  const [excludedTeamMembers, setExcludedTeamMembers] = useState<Set<string>>(new Set());
  const [loadingTeamMembers, setLoadingTeamMembers] = useState(false);

  // UXSC update states
  const [sendingUpdate, setSendingUpdate] = useState(false);

  // Action Required view mode
  const [actionViewMode, setActionViewMode] = useState<'category' | 'project'>('category');

  const { supabaseUser, isUXSC, isSuperAdmin, isMC } = useAuth();
  const [currentUserDisplayName, setCurrentUserDisplayName] = useState<string>('Unknown');

  // Fetch display_name from profiles table
  useEffect(() => {
    const fetchDisplayName = async () => {
      if (!supabaseUser?.id) return;
      const { data } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', supabaseUser.id)
        .maybeSingle();
      if (data?.display_name) {
        setCurrentUserDisplayName(data.display_name);
      } else {
        setCurrentUserDisplayName(supabaseUser?.email?.split('@')[0] || 'Unknown');
      }
    };
    fetchDisplayName();
  }, [supabaseUser?.id]);

  // Scroll detection for sticky header
  useEffect(() => {
    const scrollContainer = document.querySelector('main');
    if (!scrollContainer) return;
    const handleScroll = () => setIsScrolled(scrollContainer.scrollTop > 0);
    handleScroll();
    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Hold reason states - keyed by "projectId-testType"
  const [holdDataByTestType, setHoldDataByTestType] = useState<Record<string, {holdReason: string | null;holdDate: string | null;holdBy: string | null;}>>({});
  const [editingHoldKey, setEditingHoldKey] = useState<string | null>(null);
  const [holdReasonInput, setHoldReasonInput] = useState('');
  const [savingHoldReason, setSavingHoldReason] = useState(false);

  // Below target remarks states - keyed by "projectId-testType"
  const [belowTargetRemarks, setBelowTargetRemarks] = useState<Record<string, { remark: string; by: string | null }>>({});
  const [belowRemarkModalOpen, setBelowRemarkModalOpen] = useState(false);
  const [belowRemarkModalKey, setBelowRemarkModalKey] = useState<{ projectId: string; testType: 'prototype' | 'system'; projectName: string; surveyId?: string | null } | null>(null);
  const [belowRemarkInput, setBelowRemarkInput] = useState('');
  const [savingBelowRemark, setSavingBelowRemark] = useState(false);

  // Generic sort helpers
  const toggleSort = (
    setter: React.Dispatch<React.SetStateAction<{ col: string; dir: 'asc' | 'desc' } | null>>,
    current: { col: string; dir: 'asc' | 'desc' } | null,
    column: string
  ) => {
    if (current?.col === column) {
      setter({ col: column, dir: current.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      setter({ col: column, dir: 'asc' });
    }
  };

  const getSortValue = (req: TestingRequirement, col: string): string | number => {
    switch (col) {
      case 'project': return req.projectName.toLowerCase();
      case 'programme': return (req.programmeName || '').toLowerCase();
      case 'testType': return req.testType;
      case 'modality': return getSupportModalityNumber(req.supportModality[0] || '');
      case 'lastTested': return req.lastTested ? new Date(req.lastTested).getTime() : 0;
      case 'users': return req.responseCount || 0;
      case 'sus': return req.susScore || 0;
      case 'csat': return req.csatScore || 0;
      case 'nextDue': return req.nextDueDate ? new Date(req.nextDueDate).getTime() : 0;
      case 'daysOverdue': return req.daysOverdue || 0;
      case 'daysUntilDue': return req.daysUntilDue ?? 999;
      case 'status': 
        if (req.status === 'never_tested') return req.projectCreatedAt ? new Date(req.projectCreatedAt).getTime() : 0;
        return req.daysOverdue || req.daysUntilDue || 0;
      case 'confidence': return req.responseCount || 0;
      default: return 0;
    }
  };

  const sortReqs = (data: TestingRequirement[], config: { col: string; dir: 'asc' | 'desc' } | null): TestingRequirement[] => {
    if (!config) return data;
    return [...data].sort((a, b) => {
      const valA = getSortValue(a, config.col);
      const valB = getSortValue(b, config.col);
      if (typeof valA === 'string' && typeof valB === 'string') {
        return config.dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return config.dir === 'asc' ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
  };

  const SortableHead = ({ label, column, sortConfig, onSort, className = '', children = null }: {
    label: string;
    column: string;
    sortConfig: { col: string; dir: 'asc' | 'desc' } | null;
    onSort: (col: string) => void;
    className?: string;
    children?: React.ReactNode;
  }) => (
    <TableHead className={`bg-gray-200 font-semibold ${className}`}>
      <div className="flex items-center gap-1">
        {label}
        <ArrowUpDown
          className={`h-3 w-3 cursor-pointer hover:text-primary ${sortConfig?.col === column ? 'text-primary' : 'text-gray-400'}`}
          onClick={() => onSort(column)}
        />
        {children}
      </div>
    </TableHead>
  );

  // Helper to parse hold data from JSON or legacy string format
  const parseHoldData = (holdReason: string | null, holdDate: string | null): Record<string, {reason: string | null;date: string | null;}> => {
    if (!holdReason) return {};

    try {
      // Try parsing as JSON (new format)
      const parsed = JSON.parse(holdReason);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed;
      }
    } catch {
      // Legacy format - treat as prototype hold (backward compatibility)
      return {
        prototype: { reason: holdReason, date: holdDate },
        system: { reason: holdReason, date: holdDate }
      };
    }
    return {};
  };

  // Save hold reason for a specific project and test type
  const saveHoldReason = async (projectId: string, testType: 'prototype' | 'system', reason: string, surveyId?: string | null) => {
    setSavingHoldReason(true);
    try {
      const now = new Date().toISOString();
      const storageKey = surveyId ? `${testType}-${surveyId}` : testType;
      const stateKey = surveyId ? `${projectId}-${testType}-${surveyId}` : `${projectId}-${testType}`;

      // Get current hold data for this project from database
      const { data: projectData, error: fetchError } = await supabase.
      from('projects').
      select('pulse_hold_reason, pulse_hold_date').
      eq('id', projectId).
      single();

      if (fetchError) throw fetchError;

      // Parse existing data
      let holdData = parseHoldData(projectData?.pulse_hold_reason, projectData?.pulse_hold_date);

      // Update the specific key
      if (reason.trim()) {
        holdData[storageKey] = { reason: reason.trim(), date: now, by: currentUserDisplayName };
      } else {
        delete holdData[storageKey];
      }

      // Serialize and save via SECURITY DEFINER RPC so non-privileged users can update too
      const hasAnyHold = Object.keys(holdData).length > 0;
      const { error } = await supabase.rpc('update_pulse_hold_remarks', {
        _project_id: projectId,
        _hold_reason: hasAnyHold ? JSON.stringify(holdData) : null,
        _hold_date: hasAnyHold ? now : null,
      });

      if (error) throw error;

      // Update local state
      setHoldDataByTestType((prev) => ({
        ...prev,
        [stateKey]: {
          holdReason: reason.trim() || null,
          holdDate: reason.trim() ? now : null,
          holdBy: reason.trim() ? currentUserDisplayName : null
        }
      }));
      setEditingHoldKey(null);
      setHoldReasonInput('');
      toast.success(reason.trim() ? 'Remark saved' : 'Remark cleared');
    } catch (error) {
      console.error('Error saving hold reason:', error);
      toast.error('Failed to save hold reason');
    } finally {
      setSavingHoldReason(false);
    }
  };

  // Clear hold reason for a specific project and test type
  const clearHoldReason = async (projectId: string, testType: 'prototype' | 'system', surveyId?: string | null) => {
    await saveHoldReason(projectId, testType, '', surveyId);
  };

  // Start editing hold reason
  const startEditingHold = (projectId: string, testType: 'prototype' | 'system', currentReason: string | null) => {
    setEditingHoldKey(`${projectId}-${testType}`);
    setHoldReasonInput(currentReason || '');
  };

  // Cancel editing
  const cancelEditingHold = () => {
    setEditingHoldKey(null);
    setHoldReasonInput('');
  };

  // Save below target remark for a specific project, test type, and optionally survey
  const saveBelowTargetRemark = async (projectId: string, testType: 'prototype' | 'system', remark: string, surveyId?: string | null) => {
    setSavingBelowRemark(true);
    try {
      const remarkStorageKey = surveyId ? `${testType}-${surveyId}` : testType;
      const stateKey = surveyId ? `${projectId}-${testType}-${surveyId}` : `${projectId}-${testType}`;

      // Get current remarks data
      const { data: projectData, error: fetchError } = await supabase
        .from('projects')
        .select('pulse_below_target_remarks')
        .eq('id', projectId)
        .single();

      if (fetchError) throw fetchError;

      let remarksData: Record<string, any> = {};
      try {
        if (projectData?.pulse_below_target_remarks) {
          remarksData = JSON.parse(projectData.pulse_below_target_remarks);
        }
      } catch { /* ignore parse errors */ }

      if (remark.trim()) {
        remarksData[remarkStorageKey] = { remark: remark.trim(), by: currentUserDisplayName };
      } else {
        delete remarksData[remarkStorageKey];
      }

      const hasAny = Object.keys(remarksData).length > 0;
      const { error } = await supabase.rpc('update_pulse_below_target_remarks', {
        _project_id: projectId,
        _remarks: hasAny ? JSON.stringify(remarksData) : null,
      });

      if (error) throw error;

      setBelowTargetRemarks(prev => ({ ...prev, [stateKey]: remark.trim() ? { remark: remark.trim(), by: currentUserDisplayName } : { remark: '', by: null } }));
      closeBelowRemarkModal();
      toast.success(remark.trim() ? 'Remark saved' : 'Remark cleared');
    } catch (error) {
      console.error('Error saving below target remark:', error);
      toast.error('Failed to save remarks');
    } finally {
      setSavingBelowRemark(false);
    }
  };

  const openBelowRemarkModal = (projectId: string, testType: 'prototype' | 'system', projectName: string, currentRemark: string | null, surveyId?: string | null) => {
    setBelowRemarkModalKey({ projectId, testType, projectName, surveyId });
    setBelowRemarkInput(currentRemark || '');
    setBelowRemarkModalOpen(true);
  };

  const closeBelowRemarkModal = () => {
    setBelowRemarkModalOpen(false);
    setBelowRemarkModalKey(null);
    setBelowRemarkInput('');
  };

  // Get hold data for a specific project and test type
  const getHoldData = (projectId: string, testType: 'prototype' | 'system', surveyId?: string | null) => {
    // Try survey-specific key first, then fall back to legacy key
    if (surveyId) {
      const surveyKey = `${projectId}-${testType}-${surveyId}`;
      if (holdDataByTestType[surveyKey]) return holdDataByTestType[surveyKey];
    }
    const legacyKey = `${projectId}-${testType}`;
    return holdDataByTestType[legacyKey] || { holdReason: null, holdDate: null, holdBy: null };
  };

  // Calculate days on hold
  const getDaysOnHold = (holdDate: string | null): number => {
    if (!holdDate) return 0;
    return differenceInDays(new Date(), new Date(holdDate));
  };

  const toggleProjectSelection = (projectKey: string) => {
    setSelectedProjects((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(projectKey)) {
        newSet.delete(projectKey);
      } else {
        newSet.add(projectKey);
      }
      return newSet;
    });
  };

  // Select all overdue, upcoming, and never tested projects
  const selectAllActionable = () => {
    const actionableKeys = [...overdueRequirements, ...upcomingRequirements, ...neverTestedRequirementsForReminders].
    map((req) => `${req.projectId}-${req.testType}`);
    setSelectedProjects(new Set(actionableKeys));
  };

  // Clear all selections
  const clearSelection = () => {
    setSelectedProjects(new Set());
  };

  // Get selected requirements data
  const getSelectedRequirementsData = () => {
    const allActionable = [...overdueRequirements, ...upcomingRequirements, ...neverTestedRequirementsForReminders];
    return allActionable.filter((req) => selectedProjects.has(`${req.projectId}-${req.testType}`));
  };

  // Fetch team members when dialog opens
  const fetchTeamMembersForProjects = async () => {
    const selectedData = getSelectedRequirementsData();
    const projectIds = [...new Set(selectedData.map((req) => req.projectId))];

    if (projectIds.length === 0) return;

    setLoadingTeamMembers(true);
    try {
      // Fetch project_team_members
      const { data: teamMemberLinks, error: linksError } = await supabase.
      from('project_team_members').
      select('project_id, team_member_id').
      in('project_id', projectIds);

      if (linksError) throw linksError;

      if (!teamMemberLinks || teamMemberLinks.length === 0) {
        setProjectTeamMembers({});
        return;
      }

      // Get unique team member IDs
      const memberIds = [...new Set(teamMemberLinks.map((tm) => tm.team_member_id))];

      // Fetch member details from nominal_roll
      const { data: members, error: membersError } = await supabase.
      from('nominal_roll').
      select('id, name, email_address').
      in('id', memberIds).
      eq('is_archived', false);

      if (membersError) throw membersError;

      // Build project -> team members mapping
      const memberMap = new Map(members?.map((m) => [m.id, m]) || []);
      const projectMembers: Record<string, {id: string;name: string;email: string | null;}[]> = {};

      teamMemberLinks.forEach((link) => {
        const member = memberMap.get(link.team_member_id);
        if (member) {
          if (!projectMembers[link.project_id]) {
            projectMembers[link.project_id] = [];
          }
          projectMembers[link.project_id].push({
            id: member.id,
            name: member.name,
            email: member.email_address
          });
        }
      });

      setProjectTeamMembers(projectMembers);
      setExcludedTeamMembers(new Set()); // Reset exclusions when dialog opens
    } catch (error) {
      console.error('Error fetching team members:', error);
      toast.error('Failed to load team members');
    } finally {
      setLoadingTeamMembers(false);
    }
  };

  // Toggle team member exclusion (project-specific)
  const toggleTeamMember = (projectId: string, memberId: string) => {
    const key = `${projectId}:${memberId}`;
    setExcludedTeamMembers((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  // Check if a team member is excluded for a specific project
  const isTeamMemberExcluded = (projectId: string, memberId: string) => {
    return excludedTeamMembers.has(`${projectId}:${memberId}`);
  };

  // Get excluded member IDs for a specific project
  const getExcludedMemberIdsForProject = (projectId: string) => {
    return Array.from(excludedTeamMembers).
    filter((key) => key.startsWith(`${projectId}:`)).
    map((key) => key.split(':')[1]);
  };

  // Handle dialog open
  const handleReminderDialogOpen = (open: boolean) => {
    setReminderDialogOpen(open);
    if (open) {
      fetchTeamMembersForProjects();
    }
  };

  // Send reminder emails
  const sendReminders = async () => {
    const selectedData = getSelectedRequirementsData();
    if (selectedData.length === 0) {
      toast.error("Please select at least one project to send reminders");
      return;
    }

    setSendingReminders(true);
    try {
      const projects = selectedData.map((req) => ({
        projectId: req.projectId,
        projectName: req.projectName,
        testType: req.testType,
        status: req.status,
        daysOverdue: req.daysOverdue,
        daysUntilDue: req.daysUntilDue,
        nextDueDate: req.nextDueDate,
        excludedMemberIds: getExcludedMemberIdsForProject(req.projectId)
      }));

      const { data, error } = await supabase.functions.invoke('send-pulse-reminder', {
        body: { projects }
      });

      if (error) throw error;

      const totalEmails = data?.results?.reduce((acc: number, r: any) => acc + (r.emails?.length || 0), 0) || 0;
      const totalFailures = data?.results?.reduce((acc: number, r: any) => acc + (r.failures?.length || 0), 0) || 0;
      const firstFailure = data?.results?.find((r: any) => (r.failures?.length || 0) > 0)?.failures?.[0];

      if (totalEmails > 0) {
        toast.success(`Successfully sent ${totalEmails} reminder email(s)`);
      } else if (totalFailures > 0) {
        const msg = firstFailure?.error || "Email sending failed";
        // Resend in testing mode commonly returns a 403 with a clear message; surface it.
        toast.error(`No emails sent: ${msg}`);
      } else {
        toast.warning("No emails were sent. Please ensure team members have email addresses assigned.");
      }

      setReminderDialogOpen(false);
      setSelectedProjects(new Set());
      setExcludedTeamMembers(new Set());
    } catch (error) {
      console.error('Error sending reminders:', error);
      toast.error("Failed to send reminders. Please try again.");
    } finally {
      setSendingReminders(false);
    }
  };

  // Send pulse check update to UXSC members
  const sendPulseUpdate = async () => {
    setSendingUpdate(true);
    try {
      // Get all requirements (not just filtered) to send a complete update
      const allRequirements = requirements.map((req) => {
        const holdData = getHoldData(req.projectId, req.testType, req.surveyId);
        return {
          projectId: req.projectId,
          projectName: req.projectName,
          chapterId: req.chapterId,
          testType: req.testType,
          status: req.status,
          daysOverdue: req.daysOverdue,
          daysUntilDue: req.daysUntilDue,
          nextDueDate: req.nextDueDate,
          lastTested: req.lastTested,
          holdReason: holdData?.holdReason || null
        };
      });

      const { data, error } = await supabase.functions.invoke('send-pulse-update', {
        body: { requirements: allRequirements }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success(data.message || 'Pulse check update sent successfully');
      } else if (data?.failures?.length > 0) {
        toast.warning(`Some emails failed: ${data.failures[0]?.error}`);
      } else {
        toast.warning(data?.message || 'No UXSC members found to send updates to');
      }
    } catch (error) {
      console.error('Error sending pulse update:', error);
      toast.error('Failed to send pulse check update');
    } finally {
      setSendingUpdate(false);
    }
  };

  // Helper function to map support modality to number
  const getSupportModalityNumber = (modality: string): number => {
    if (modality.includes('Strategic')) return 1;
    if (modality.includes('High')) return 2;
    if (modality.includes('Medium')) return 3;
    if (modality.includes('Low') && !modality.includes('Very')) return 4;
    if (modality.includes('Very Low')) return 5;
    return 3;
  };

  // Helper function to get full modality description with formatted tooltip
  const getSupportModalityDescription = (number: number) => {
    return getSupportModalityTooltip(number);
  };
  const getTestingFrequency = (modality: string, testType: 'prototype' | 'system'): number | null => {
    // Returns months between tests, or null if NA
    const frequencies: Record<string, {
      prototype: number | null;
      system: number | null;
    }> = {
      'Strategic (Design Innovation)': {
        prototype: null,
        system: null
      },
      'High (Dedicated UX Support)': {
        prototype: 2,
        system: 12
      },
      'Medium (Design Management)': {
        prototype: 2,
        system: 12
      },
      'Low (User Interface QA)': {
        prototype: 6,
        system: 12
      },
      'Very Low (Ad-hoc Support)': {
        prototype: null,
        system: 12
      }
    };
    return frequencies[modality]?.[testType] ?? null;
  };
  const calculateTestingStatus = (lastTested: string | null, modalities: string[], testType: 'prototype' | 'system'): {
    status: 'overdue' | 'upcoming' | 'compliant' | 'na' | 'never_tested';
    daysOverdue?: number;
    daysUntilDue?: number;
    nextDueDate?: string;
  } => {
    // Get the strictest (shortest) frequency from all modalities
    const frequencies = modalities.map((m) => getTestingFrequency(m, testType)).filter((f) => f !== null) as number[];
    if (frequencies.length === 0) {
      return {
        status: 'na'
      };
    }
    const strictestFrequency = Math.min(...frequencies);
    if (!lastTested) {
      return {
        status: 'never_tested'
      }; // Never tested - separate category
    }
    const lastTestedDate = new Date(lastTested);
    const now = new Date();
    const nextDueDate = addMonths(lastTestedDate, strictestFrequency);
    const daysUntilDue = differenceInDays(nextDueDate, now);
    if (daysUntilDue < 0) {
      return {
        status: 'overdue',
        daysOverdue: Math.abs(daysUntilDue),
        nextDueDate: format(nextDueDate, 'dd MMM yyyy')
      };
    } else if (daysUntilDue <= 30) {
      return {
        status: 'upcoming',
        daysUntilDue,
        nextDueDate: format(nextDueDate, 'dd MMM yyyy')
      };
    } else {
      return {
        status: 'compliant',
        nextDueDate: format(nextDueDate, 'dd MMM yyyy')
      };
    }
  };
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch all chapters
        const {
          data: chaptersData,
          error: chaptersError
        } = await supabase.from('chapters').select('id, name').order('name');
        if (chaptersError) throw chaptersError;
        setChapters((chaptersData || []).filter((ch: any) => !ch.name.toLowerCase().includes('benchmark')));

        // Fetch all projects with their support modalities and hold data
        const {
          data: projects,
          error: projectsError
        } = await supabase.from('projects').select('id, name, chapter_id, support_modality, programme_name, pulse_hold_reason, pulse_hold_date, pulse_below_target_remarks, created_at').eq('project_status', 'active').not('chapter_id', 'in', '(benchmarks,productstrategy)');
        if (projectsError) throw projectsError;

        // Build hold data map per test type
        const holdDataMap: Record<string, {holdReason: string | null;holdDate: string | null;holdBy: string | null;}> = {};
        projects?.forEach((project) => {
          const holdData = parseHoldData(project.pulse_hold_reason, project.pulse_hold_date);

          // Create entries for all keys (supports both legacy and survey-specific)
          Object.entries(holdData).forEach(([storageKey, data]) => {
            let stateKey: string;
            if (storageKey === 'prototype' || storageKey === 'system') {
              // Legacy format: just testType
              stateKey = `${project.id}-${storageKey}`;
            } else if (storageKey.includes('-')) {
              // New format: testType-surveyId
              const dashIdx = storageKey.indexOf('-');
              const testType = storageKey.substring(0, dashIdx);
              const surveyId = storageKey.substring(dashIdx + 1);
              stateKey = `${project.id}-${testType}-${surveyId}`;
            } else {
              stateKey = `${project.id}-${storageKey}`;
            }
            holdDataMap[stateKey] = {
              holdReason: (data as any).reason || null,
              holdDate: (data as any).date || null,
              holdBy: (data as any).by || null
            };
          });
        });
        setHoldDataByTestType(holdDataMap);

        // Build below target remarks map
        const remarksMap: Record<string, { remark: string; by: string | null }> = {};
        projects?.forEach((project) => {
          if (project.pulse_below_target_remarks) {
            try {
              const parsed = JSON.parse(project.pulse_below_target_remarks);
              if (typeof parsed === 'object' && parsed !== null) {
                Object.entries(parsed).forEach(([storageKey, remark]) => {
                  // New format keys: "testType-surveyId" or legacy "testType"
                  let stateKey: string;
                  if (storageKey.includes('-')) {
                    // New format: testType-surveyId -> projectId-testType-surveyId
                    const dashIdx = storageKey.indexOf('-');
                    const testType = storageKey.substring(0, dashIdx);
                    const surveyId = storageKey.substring(dashIdx + 1);
                    stateKey = `${project.id}-${testType}-${surveyId}`;
                  } else {
                    // Legacy format: just testType -> projectId-testType
                    stateKey = `${project.id}-${storageKey}`;
                  }
                  if (typeof remark === 'string' && remark.trim()) {
                    remarksMap[stateKey] = { remark, by: null };
                  } else if (typeof remark === 'object' && remark !== null && (remark as any).remark) {
                    remarksMap[stateKey] = { remark: (remark as any).remark, by: (remark as any).by || null };
                  }
                });
              }
            } catch { /* ignore */ }
          }
        });
        setBelowTargetRemarks(remarksMap);


        // Fetch all surveys to determine last tested dates
        let surveysQuery = supabase.from('surveys').select('id, project_id, testing_type, start_date').in('testing_type', ['prototype', 'system']).order('start_date', { ascending: false });
        const { data: surveys, error: surveysError } = await surveysQuery;
        if (surveysError) throw surveysError;

        // Fetch survey metrics for SUS and CSAT Index
        const {
          data: surveyMetrics,
          error: metricsError
        } = await supabase.from('survey_metrics').select('survey_id, testing_type, "SUS", "Projected SUS", csat, response_count');
        if (metricsError) throw metricsError;

        // Build a map of survey_id to metrics
        const metricsMap = new Map<string, {sus: number | null;projectedSus: number | null;csat: number | null;responseCount: number | null;}>();
        surveyMetrics?.forEach((metric) => {
          metricsMap.set(metric.survey_id, {
            sus: metric['SUS'] ?? null,
            projectedSus: metric['Projected SUS'] ?? null,
            csat: metric.csat ?? null,
            responseCount: metric.response_count ?? null
          });
        });

        // Calculate last tested dates and metrics for each project by test type
        // Track latest date separately (for timing compliance) and latest survey with responses (for metrics)
        const projectTestData: Record<string, {
          prototype?: {date: string;surveyId: string;};
          system?: {date: string;surveyId: string;};
        }> = {};

        // Collect ALL surveys with responses per project-testType (for multi-session display)
        const projectAllSurveys: Record<string, {
          prototype: {date: string; surveyId: string;}[];
          system: {date: string; surveyId: string;}[];
        }> = {};

        // First pass: find latest date per test type (regardless of responses)
        const projectLatestDate: Record<string, {prototype?: string;system?: string;}> = {};
        surveys?.forEach((survey) => {
          if (!projectLatestDate[survey.project_id]) {
            projectLatestDate[survey.project_id] = {};
          }
          if (survey.testing_type === 'prototype' && !projectLatestDate[survey.project_id].prototype) {
            projectLatestDate[survey.project_id].prototype = survey.start_date;
          }
          if (survey.testing_type === 'system' && !projectLatestDate[survey.project_id].system) {
            projectLatestDate[survey.project_id].system = survey.start_date;
          }
        });

        // Second pass: find latest survey WITH responses for metrics + collect all surveys with responses
        surveys?.forEach((survey) => {
          if (!projectTestData[survey.project_id]) {
            projectTestData[survey.project_id] = {};
          }
          if (!projectAllSurveys[survey.project_id]) {
            projectAllSurveys[survey.project_id] = { prototype: [], system: [] };
          }
          const metrics = metricsMap.get(survey.id);
          const hasResponses = metrics && metrics.responseCount && metrics.responseCount > 0;

          if (survey.testing_type === 'prototype' && hasResponses) {
            projectAllSurveys[survey.project_id].prototype.push({
              date: survey.start_date,
              surveyId: survey.id
            });
            if (!projectTestData[survey.project_id].prototype) {
              projectTestData[survey.project_id].prototype = {
                date: projectLatestDate[survey.project_id]?.prototype || survey.start_date,
                surveyId: survey.id
              };
            }
          }
          if (survey.testing_type === 'system' && hasResponses) {
            projectAllSurveys[survey.project_id].system.push({
              date: survey.start_date,
              surveyId: survey.id
            });
            if (!projectTestData[survey.project_id].system) {
              projectTestData[survey.project_id].system = {
                date: projectLatestDate[survey.project_id]?.system || survey.start_date,
                surveyId: survey.id
              };
            }
          }
        });

        // Helper: get the modality window in months for a project's test type
        const getModalityWindowMonths = (modalities: string[], testType: 'prototype' | 'system'): number | null => {
          const frequencies = modalities.map((m) => getTestingFrequency(m, testType)).filter((f) => f !== null) as number[];
          if (frequencies.length === 0) return null;
          return Math.min(...frequencies);
        };

        // Build requirements list
        const allRequirements: TestingRequirement[] = [];
        projects?.forEach((project) => {
          if (!project.support_modality || project.support_modality.length === 0) {
            return; // Skip projects without support modality
          }
          const testData = projectTestData[project.id] || {};
          const allSurveys = projectAllSurveys[project.id] || { prototype: [], system: [] };

          // Process each test type
          (['prototype', 'system'] as const).forEach((testType) => {
            const latestData = testData[testType];
            const status = calculateTestingStatus(latestData?.date || null, project.support_modality!, testType);
            if (status.status === 'na') return;

            const surveysForType = allSurveys[testType];
            const windowMonths = getModalityWindowMonths(project.support_modality!, testType);

            // For compliant/upcoming projects with sessions, show all sessions within the modality window
            if ((status.status === 'compliant' || status.status === 'upcoming') && surveysForType.length > 0 && windowMonths !== null) {
              const windowStart = addMonths(new Date(), -windowMonths);
              const sessionsInWindow = surveysForType.filter((s) => new Date(s.date) >= windowStart);

              // Always include at least the latest session
              const sessionsToShow = sessionsInWindow.length > 0 ? sessionsInWindow : [surveysForType[0]];

              sessionsToShow.forEach((session) => {
                const sessionMetrics = metricsMap.get(session.surveyId);
                allRequirements.push({
                  projectId: project.id,
                  projectName: project.name,
                  chapterId: project.chapter_id,
                  programmeName: project.programme_name || null,
                  supportModality: project.support_modality!,
                  testType,
                  lastTested: session.date,
                  status: status.status,
                  daysOverdue: status.daysOverdue,
                  daysUntilDue: status.daysUntilDue,
                  nextDueDate: status.nextDueDate,
                  susScore: testType === 'prototype' ? (sessionMetrics?.projectedSus ?? null) : (sessionMetrics?.sus ?? null),
                  csatScore: sessionMetrics?.csat ?? null,
                  responseCount: sessionMetrics?.responseCount ?? null,
                  projectCreatedAt: project.created_at || null,
                  surveyId: session.surveyId
                });
              });
            } else {
              // Single session or non-compliant status: show only the latest
              const latestMetrics = latestData?.surveyId ? metricsMap.get(latestData.surveyId) : null;
              allRequirements.push({
                projectId: project.id,
                projectName: project.name,
                chapterId: project.chapter_id,
                programmeName: project.programme_name || null,
                supportModality: project.support_modality!,
                testType,
                lastTested: latestData?.date || null,
                status: status.status,
                daysOverdue: status.daysOverdue,
                daysUntilDue: status.daysUntilDue,
                nextDueDate: status.nextDueDate,
                susScore: testType === 'prototype' ? (latestMetrics?.projectedSus ?? null) : (latestMetrics?.sus ?? null),
                csatScore: latestMetrics?.csat ?? null,
                responseCount: latestMetrics?.responseCount ?? null,
                projectCreatedAt: project.created_at || null,
                surveyId: latestData?.surveyId || null
              });
            }
          });
        });
        setRequirements(allRequirements);
      } catch (error) {
        console.error('Error fetching pulse check data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Apply filters to requirements - no consolidation, show each test type separately
  const filteredRequirements = useMemo(() => {
    return requirements.filter((req) => {
      // Filter by chapter
      if (selectedChapter !== 'all' && req.chapterId !== selectedChapter) {
        return false;
      }

      // Filter by support modality
      if (selectedModality !== 'all') {
        const hasModality = req.supportModality.some((modality) => {
          const num = getSupportModalityNumber(modality);
          return num.toString() === selectedModality;
        });
        if (!hasModality) return false;
      }

      // Filter by test type
      if (selectedTestType !== 'all' && req.testType !== selectedTestType) {
        return false;
      }

      return true;
    });
  }, [requirements, selectedChapter, selectedModality, selectedTestType]);
  const overdueRequirements = useMemo(() => {
    const filtered = filteredRequirements.filter((r) => r.status === 'overdue');
    return sortReqs(filtered, overdueSort);
  }, [filteredRequirements, overdueSort]);
  const upcomingRequirements = useMemo(() => {
    const filtered = filteredRequirements.filter((r) => r.status === 'upcoming' && isMetricCompliant(r));
    return sortReqs(filtered, dueSoonSort);
  }, [filteredRequirements, dueSoonSort]);
  const compliantRequirements = useMemo(() => {
    const filtered = filteredRequirements.filter((r) => {
      if (r.status !== 'compliant') return false;
      return isMetricCompliant(r);
    });
    return sortReqs(filtered, healthySort);
  }, [filteredRequirements, healthySort]);

  // Non-compliant: timing-compliant but failing metric thresholds
  const nonCompliantRequirements = useMemo(() => {
    const filtered = filteredRequirements.filter((r) => (r.status === 'compliant' || r.status === 'upcoming') && !isMetricCompliant(r));
    return sortReqs(filtered, belowTargetSort);
  }, [filteredRequirements, belowTargetSort]);

  // Never tested requirements - includes test type per entry
  const neverTestedRequirements = useMemo(() => {
    const filtered = filteredRequirements.filter((r) => r.status === 'never_tested');
    return sortReqs(filtered, neverTestedSort);
  }, [filteredRequirements, neverTestedSort]);

  // Keep original never tested for sending reminders (includes both test types)
  const neverTestedRequirementsForReminders = useMemo(() => {
    return filteredRequirements.filter((r) => r.status === 'never_tested');
  }, [filteredRequirements]);

  const formatDaysToReadable = (totalDays: number): string => {
    if (totalDays >= 365) return `${Math.round(totalDays / 365)}yr`;
    if (totalDays >= 30) return `${Math.round(totalDays / 30)}mo`;
    if (totalDays >= 7) return `${Math.round(totalDays / 7)}wk`;
    return `${totalDays}d`;
  };

  const formatDurationSinceCreated = (createdAt: string | null | undefined): string => {
    if (!createdAt) return '';
    const now = new Date();
    const created = new Date(createdAt);
    const days = differenceInDays(now, created);
    return formatDaysToReadable(days);
  };

  const StatusBadge: React.FC<{
    status: string;
    projectCreatedAt?: string | null;
  }> = ({
    status,
    projectCreatedAt
  }) => {
    switch (status) {
      case 'overdue':
        return <Badge variant="destructive" className="inline-flex items-center w-fit">
            Overdue
          </Badge>;
      case 'upcoming':
        return <Badge variant="outline" className="flex items-center gap-1 border-orange-500 text-white bg-orange-500">
            Due Soon
          </Badge>;
      case 'compliant':
        return <Badge variant="outline" className="flex items-center gap-1 border-green-500 text-white bg-green-600">
            Compliant
          </Badge>;
      case 'non_compliant':
        return <Badge variant="outline" className="inline-flex items-center gap-1 border-amber-600 text-white bg-amber-600 whitespace-nowrap w-fit">
            Below Target
          </Badge>;
      case 'never_tested': {
        const duration = formatDurationSinceCreated(projectCreatedAt);
        return <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="inline-flex items-center gap-1 border-purple-500 text-white bg-purple-500 w-fit whitespace-nowrap">
              Never Tested
            </Badge>
             {duration && <span className="text-xs text-muted-foreground whitespace-nowrap text-purple-500">({duration})</span>}
          </div>;
      }
      default:
        return <Badge variant="secondary">N/A</Badge>;
    }
  };
  const RequirementsTable: React.FC<{
    data: TestingRequirement[];
    title: string;
  }> = ({
    data,
    title
  }) => {
    if (data.length === 0) {
      return <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-center py-8">No projects in this category</p>
          </CardContent>
        </Card>;
    }
    return <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[18%]">Project</TableHead>
                <TableHead className="w-[12%]">Programme</TableHead>
                <TableHead className="w-[10%]">Test Type</TableHead>
                <TableHead className="w-[15%]">Support Modality</TableHead>
                <TableHead className="w-[15%]">Last Tested</TableHead>
                <TableHead className="w-[15%]">Next Due</TableHead>
                <TableHead className="w-[23%]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((req, index) => <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                  <TableCell className="w-[20%]">
                    <div className="flex items-center gap-1">
                      <BookmarkToggle projectId={req.projectId} />
                      <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                        {req.projectName}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="capitalize w-[12%]">{req.programmeName || '-'}</TableCell>
                  <TableCell className="capitalize w-[10%]">{req.testType}</TableCell>
                          <TableCell className="w-[15%]">
                            <div className="flex gap-1">
                              {req.supportModality.map((modality, idx) => {
                    const modalityNumber = getSupportModalityNumber(modality);
                    const modalityInfo = getSupportModalityDescription(modalityNumber);
                    return (
                      <TooltipHelper
                        key={idx}
                        content={modalityInfo}>
                                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                      {modalityNumber}
                                    </div>
                                  </TooltipHelper>);

                  })}
                            </div>
                          </TableCell>
                  <TableCell className="w-[15%]">
                    {req.lastTested ? format(new Date(req.lastTested), 'dd MMM yyyy') : 'Never'}
                  </TableCell>
                  <TableCell className="w-[15%]">{req.nextDueDate || '-'}</TableCell>
                  <TableCell className="w-[23%]">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={req.status} projectCreatedAt={req.projectCreatedAt} />
                      {req.status === 'overdue' && req.daysOverdue && <span className="text-sm text-red-600">({formatDaysToReadable(req.daysOverdue)})</span>}
                      {req.status === 'upcoming' && req.daysUntilDue !== undefined && <span className="text-sm text-orange-600">({formatDaysToReadable(req.daysUntilDue)})</span>}
                    </div>
                  </TableCell>
                </TableRow>)}
            </TableBody>
          </Table>
        </CardContent>
      </Card>;
  };
  const pulseHeaderLeft = isMobile ? 0 : (sidebarState === "collapsed" ? "3rem" : "16rem");

  if (loading) {
    return <div>
      <div
        className={`fixed top-12 z-30 bg-gray-50 transition-all duration-200`}
        style={{ left: pulseHeaderLeft, right: 0 }}
      >
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl mb-1 font-sans font-semibold">Pulse Check</h1>
            <p className="text-muted-foreground">An overview of project health and testing status at a glance</p>
          </div>
        </div>
      </div>
      <div className="h-[320px] sm:h-[240px] md:h-[200px] lg:h-[104px]" />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="text-center py-12">Loading...</div>
      </div>
    </div>;
  }
  return <div>
      {/* Sticky Header */}
      <div
        className={`fixed top-12 z-30 bg-gray-50 transition-all duration-200 ${isScrolled ? 'shadow-md border-b border-border' : ''}`}
        style={{ left: pulseHeaderLeft, right: 0 }}
      >
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl mb-1 font-sans font-semibold">Pulse Check</h1>
            <p className="text-muted-foreground">
              An overview of project health and testing status at a glance
            </p>
          </div>
          <div className="flex items-end gap-3 mt-1 flex-wrap">
            <div className="w-48">
              <label className="text-sm mb-1 block text-gray-400 font-medium">Chapter</label>
              <Select value={selectedChapter} onValueChange={setSelectedChapter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Chapters" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Chapters</SelectItem>
                  {chapters.map((chapter) =>
                    <SelectItem key={chapter.id} value={chapter.id}>
                      {chapter.name}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <label className="text-sm font-medium mb-1 block text-gray-400">Support Modality</label>
              <Select value={selectedModality} onValueChange={setSelectedModality}>
                <SelectTrigger>
                  <SelectValue placeholder="All Modalities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Modalities</SelectItem>
                  <SelectItem value="1">1 - Strategic (Design Innovation)</SelectItem>
                  <SelectItem value="2">2 - High (Dedicated UX Support)</SelectItem>
                  <SelectItem value="3">3 - Medium (Design Management)</SelectItem>
                  <SelectItem value="4">4 - Low (User Interface QA)</SelectItem>
                  <SelectItem value="5">5 - Very Low (Ad-hoc Support)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <label className="text-sm font-medium mb-1 block text-gray-400">Test Type</label>
              <Select value={selectedTestType} onValueChange={setSelectedTestType}>
                <SelectTrigger>
                  <SelectValue placeholder="All Test Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Test Types</SelectItem>
                  <SelectItem value="prototype">Prototype Testing</SelectItem>
                  <SelectItem value="system">System Testing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Spacer for fixed header */}
      <div className="h-[320px] sm:h-[240px] md:h-[200px] lg:h-[104px]" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl py-8">

      {/* Donut Chart Overview */}
      <PulseDonutChart
      healthy={compliantRequirements.map((r) => ({
        projectId: r.projectId,
        projectName: r.projectName,
        testType: r.testType,
        susScore: r.susScore,
        csatScore: r.csatScore,
        status: r.status
      }))}
      actionRequired={[
      ...neverTestedRequirements.map((r) => ({
        projectId: r.projectId, projectName: r.projectName, testType: r.testType,
        susScore: r.susScore, csatScore: r.csatScore,
        status: 'Never Tested'
      })),
      ...nonCompliantRequirements.map((r) => ({
        projectId: r.projectId, projectName: r.projectName, testType: r.testType,
        susScore: r.susScore, csatScore: r.csatScore,
        status: 'Below Target'
      })),
      ...overdueRequirements.map((r) => ({
        projectId: r.projectId, projectName: r.projectName, testType: r.testType,
        susScore: r.susScore, csatScore: r.csatScore,
        status: 'Overdue'
      }))]
      }
      dueSoon={upcomingRequirements.map((r) => ({
        projectId: r.projectId,
        projectName: r.projectName,
        testType: r.testType,
        susScore: r.susScore,
        csatScore: r.csatScore,
        status: r.status,
        nextDueDate: r.nextDueDate
      }))}
      actionSubCategories={[
      { name: 'Never Tested', count: neverTestedRequirements.length },
      { name: 'Below Target', count: nonCompliantRequirements.length },
      { name: 'Overdue', count: overdueRequirements.length }].
      filter((s) => s.count > 0)}
      onCategorySelect={(category) => {
        if (category === 'Healthy') setActiveTab('healthy');else
        if (category === 'Attention Required') setActiveTab('action_required');else
        if (category === 'Due Soon') setActiveTab('due_soon');
      }} />
    

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full bg-transparent">
        <TabsList className="mb-0 justify-start">
          <TabsTrigger value="healthy" className="flex items-center gap-2">
            Healthy
            <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-green-100 text-green-700 text-xs font-semibold">
              {compliantRequirements.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="action_required" className="flex items-center gap-2">
            Attention Required
            <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
              {neverTestedRequirements.length + nonCompliantRequirements.length + overdueRequirements.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="due_soon" className="flex items-center gap-2">
            Due Soon
            <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold">
              {upcomingRequirements.length}
            </span>
          </TabsTrigger>
        </TabsList>

        <div className="h-px bg-white"></div>

      {/* Reminder buttons are now inside individual tabs */}

      {/* Healthy Tab */}
        <TabsContent value="healthy" className="px-4 pb-4 py-[16px]">
              {compliantRequirements.length === 0 ? <div>
                  <p className="text-muted-foreground text-center py-8">No projects in this category</p>
                </div> : <div>
                   <Table>
                    <TableHeader>
                      <TableRow>
                        <SortableHead label="Project" column="project" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[14%]" />
                        <SortableHead label="Programme" column="programme" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[10%]" />
                        <SortableHead label="Support Modality" column="modality" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[8%]" />
                        <SortableHead label="Last Tested" column="lastTested" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[13%]" />
                        <SortableHead label="No. of Users" column="users" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[7%]" />
                        <SortableHead label="Test Type" column="testType" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[9%]" />
                        <SortableHead label="SUS" column="sus" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[8%]" />
                        <SortableHead label="CSAT" column="csat" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[8%]" />
                        <SortableHead label="Next Due" column="nextDue" sortConfig={healthySort} onSort={(col) => toggleSort(setHealthySort, healthySort, col)} className="w-[14%]" />
                        <TableHead className="w-[11%] bg-gray-200 font-semibold">
                          <div className="flex items-center gap-1">
                            Confidence Level
                            <TooltipHelper content={"Based on test user count:\n• Very High: ≥20 users\n• Acceptable: ≥5 users\n• Low: <5 users"} />
                            <ArrowUpDown
                              className={`h-3 w-3 cursor-pointer hover:text-primary ${healthySort?.col === 'confidence' ? 'text-primary' : 'text-gray-400'}`}
                              onClick={() => toggleSort(setHealthySort, healthySort, 'confidence')}
                            />
                          </div>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                       {compliantRequirements.slice(0, healthyVisible).map((req, index) => <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                          <TableCell className="w-[16%]">
                            <div className="flex items-center gap-1">
                              <BookmarkToggle projectId={req.projectId} />
                              <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                                {req.projectName}
                              </Link>
                            </div>
                          </TableCell>
                          <TableCell className="w-[10%] text-sm">{req.programmeName || '-'}</TableCell>
                          <TableCell className="w-[8%]">
                            <div className="flex gap-1">
                              {req.supportModality.map((modality, idx) => {
                      const modalityNumber = getSupportModalityNumber(modality);
                      const modalityInfo = getSupportModalityDescription(modalityNumber);
                      return (
                        <TooltipHelper
                          key={idx}
                          content={modalityInfo}>
                                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                      {modalityNumber}
                                    </div>
                                  </TooltipHelper>);

                    })}
                            </div>
                          </TableCell>
                          <TableCell className="w-[10%] text-sm">
                            {req.lastTested ? format(new Date(req.lastTested), 'dd MMM yyyy') : 'Never'}
                          </TableCell>
                          <TableCell className="w-[7%] text-sm">
                            {req.responseCount !== null && req.responseCount !== undefined ? req.responseCount : '-'}
                          </TableCell>
                          <TableCell className="capitalize w-[9%] text-sm">{req.testType}</TableCell>
                          <TableCell className="w-[8%]">
                            <TooltipHelper content={req.testType === 'prototype' ? 'Projected SUS' : 'SUS'}>
                              <span className="cursor-help text-sm">
                                {req.susScore !== null ? req.susScore.toFixed(1) : '-'}
                              </span>
                            </TooltipHelper>
                          </TableCell>
                          <TableCell className="w-[8%] text-sm">
                            {req.csatScore !== null ? `${req.csatScore.toFixed(1)}%` : '-'}
                          </TableCell>
                          <TableCell className="w-[11%] text-sm">{req.nextDueDate || '-'}</TableCell>
                          <TableCell className="w-[11%]">
                            <div className="flex items-center gap-2">
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-0">
                                {(() => {
                        const users = req.responseCount ?? 0;
                        if (users >= 20) return 'Very High';
                        if (users >= 5) return 'Acceptable';
                        return 'Low';
                      })()}
                              </Badge>
                            </div>
                          </TableCell>
                        </TableRow>)}
                    </TableBody>
                  </Table>
                  {healthyVisible < compliantRequirements.length && (
                    <div className="flex justify-center pt-3">
                      <button onClick={() => setHealthyVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                        View More ({compliantRequirements.length - healthyVisible} remaining)
                      </button>
                    </div>
                  )}
                </div>}
        </TabsContent>

        {/* Action Required Tab */}
        <TabsContent value="action_required" className="px-4 pb-4 py-[16px]">
              <div className="flex items-center justify-between mb-4">
                <Select value={actionViewMode} onValueChange={(v: 'category' | 'project') => setActionViewMode(v)}>
                  <SelectTrigger className="w-[180px] text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="category">Based on category</SelectItem>
                    <SelectItem value="project">Based on project</SelectItem>
                  </SelectContent>
                </Select>
                {!isMC && (
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={selectAllActionable}
            disabled={overdueRequirements.length === 0 && upcomingRequirements.length === 0 && neverTestedRequirements.length === 0}>
                    Select All
                  </Button>
                  {selectedProjects.size > 0 &&
            <Button variant="ghost" size="sm" onClick={clearSelection}>
                      Clear Selection ({selectedProjects.size})
                    </Button>
            }
                  <Dialog open={reminderDialogOpen} onOpenChange={handleReminderDialogOpen}>
                    <DialogTrigger asChild>
                      <Button disabled={selectedProjects.size === 0} className="gap-2" size="sm">
                        <Mail className="h-4 w-4" />
                        Send Reminders ({selectedProjects.size})
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Send Testing Reminders</DialogTitle>
                        <DialogDescription>
                          Select which team members should receive email reminders.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="py-4">
                        {loadingTeamMembers ?
                  <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-muted-foreground">Loading team members...</span>
                          </div> :

                  <div className="space-y-4 max-h-96 overflow-y-auto">
                            {getSelectedRequirementsData().map((req) => {
                      const members = projectTeamMembers[req.projectId] || [];
                      return (
                        <div key={`${req.projectId}-${req.testType}`} className="space-y-2 pb-3 border-b last:border-0">
                                  <div className="flex items-center gap-2">
                                    <Badge
                              variant={req.status === 'overdue' ? 'destructive' : 'outline'}
                              className={
                              req.status === 'upcoming' ? 'border-orange-500 bg-orange-500 text-white' :
                              req.status === 'never_tested' ? 'border-purple-500 bg-purple-500 text-white' : ''
                              }>
                                      {req.status === 'overdue' ? 'Overdue' : req.status === 'never_tested' ? 'Never Tested' : 'Due Soon'}
                                    </Badge>
                                    <span className="font-medium">{req.projectName}</span>
                                    <span className="text-muted-foreground text-sm">({req.testType})</span>
                                  </div>
                                  {members.length > 0 ?
                          <div className="ml-4 space-y-2">
                                      {members.map((member) =>
                            <div key={`${req.projectId}-${member.id}`} className="flex items-center gap-2">
                                          <Checkbox
                                id={`member-${req.projectId}-${member.id}`}
                                checked={!isTeamMemberExcluded(req.projectId, member.id)}
                                onCheckedChange={() => toggleTeamMember(req.projectId, member.id)} />
                                          <label
                                htmlFor={`member-${req.projectId}-${member.id}`}
                                className="text-sm flex-1 cursor-pointer">
                                            {member.name}
                                            {member.email ?
                                <span className="text-muted-foreground ml-1">({member.email})</span> :
                                <span className="text-destructive ml-1">(no email)</span>
                                }
                                          </label>
                                        </div>
                            )}
                                    </div> :
                          <p className="text-sm text-muted-foreground ml-4 italic">No team members assigned</p>
                          }
                                </div>);

                    })}
                          </div>
                  }
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => handleReminderDialogOpen(false)}>Cancel</Button>
                        <Button onClick={sendReminders} disabled={sendingReminders || loadingTeamMembers} className="gap-2">
                          {sendingReminders ?
                    <><Loader2 className="h-4 w-4 animate-spin" />Sending...</> :
                    <><Send className="h-4 w-4" />Send Reminders</>
                    }
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                )}
              </div>
              <div className="space-y-8">

                {actionViewMode === 'category' ?
          <>
                {/* Never Tested Sub-section */}
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2 mb-3">
                    <HelpCircle className="h-5 w-5 text-purple-600" />
                    Never Tested
                    <Badge variant="secondary" className="ml-1">{neverTestedRequirements.length}</Badge>
                  </h3>
                  {neverTestedRequirements.length === 0 ?
              <p className="text-muted-foreground text-center py-4">No projects in this category</p> :

              <>
              <Table>
                      <TableHeader>
                        <TableRow>
                          {!isMC && (
                          <TableHead className="w-[4%] bg-gray-200 font-semibold">
                            <Checkbox
                        checked={neverTestedRequirements.length > 0 && neverTestedRequirements.every((req) => selectedProjects.has(`${req.projectId}-prototype`) || selectedProjects.has(`${req.projectId}-system`))}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            const newSelected = new Set(selectedProjects);
                            neverTestedRequirementsForReminders.forEach((req) => newSelected.add(`${req.projectId}-${req.testType}`));
                            setSelectedProjects(newSelected);
                          } else {
                            const newSelected = new Set(selectedProjects);
                            neverTestedRequirementsForReminders.forEach((req) => newSelected.delete(`${req.projectId}-${req.testType}`));
                            setSelectedProjects(newSelected);
                          }
                        }} />
                      
                          </TableHead>
                          )}
                          <SortableHead label="Project" column="project" sortConfig={neverTestedSort} onSort={(col) => toggleSort(setNeverTestedSort, neverTestedSort, col)} className="w-[18%]" />
                          <SortableHead label="Programme" column="programme" sortConfig={neverTestedSort} onSort={(col) => toggleSort(setNeverTestedSort, neverTestedSort, col)} className="w-[12%]" />
                          <SortableHead label="Test Type" column="testType" sortConfig={neverTestedSort} onSort={(col) => toggleSort(setNeverTestedSort, neverTestedSort, col)} className="w-[10%]" />
                          <SortableHead label="Support Modality" column="modality" sortConfig={neverTestedSort} onSort={(col) => toggleSort(setNeverTestedSort, neverTestedSort, col)} className="w-[10%]" />
                          <SortableHead label="Status" column="status" sortConfig={neverTestedSort} onSort={(col) => toggleSort(setNeverTestedSort, neverTestedSort, col)} className="w-[12%]" />
                          {!isMC && (<TableHead className="w-[240px] min-w-[240px] max-w-[240px] bg-gray-200 font-semibold">Remarks</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {neverTestedRequirements.slice(0, neverTestedVisible).map((req, index) => {
                    const holdKey = req.surveyId ? `${req.projectId}-${req.testType}-${req.surveyId}` : `${req.projectId}-${req.testType}`;
                    const holdData = getHoldData(req.projectId, req.testType, req.surveyId);
                    const isOnHold = holdData?.holdReason && holdData.holdReason.trim() !== '';
                    const isEditing = editingHoldKey === holdKey;
                    return (
                      <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                              {!isMC && (
                              <TableCell className="w-[4%]">
                                <Checkbox
                            checked={selectedProjects.has(`${req.projectId}-${req.testType}`)}
                            onCheckedChange={() => toggleProjectSelection(`${req.projectId}-${req.testType}`)} />
                          
                              </TableCell>
                              )}
                              <TableCell className="w-[18%]">
                                <div className="flex items-center gap-1">
                                  <BookmarkToggle projectId={req.projectId} />
                                  <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                                    {req.projectName}
                                  </Link>
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%] text-sm">{req.programmeName || '-'}</TableCell>
                              <TableCell className="capitalize w-[10%] text-sm">{req.testType}</TableCell>
                              <TableCell className="w-[10%]">
                                <div className="flex gap-1">
                                  {req.supportModality.map((modality, idx) => {
                              const modalityNumber = getSupportModalityNumber(modality);
                              const modalityInfo = getSupportModalityDescription(modalityNumber);
                                return (
                                <TooltipHelper
                                  key={idx}
                                  content={modalityInfo}>
                                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                          {modalityNumber}
                                        </div>
                                      </TooltipHelper>);

                            })}
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%]">
                                <StatusBadge status={req.status} projectCreatedAt={req.projectCreatedAt} />
                              </TableCell>
                              {!isMC && (
                              <TableCell className="w-[240px] min-w-[240px] max-w-[240px]">
                                <RemarkDropdown
                                  currentReason={isOnHold ? holdData.holdReason : null}
                                  remarkBy={isOnHold ? holdData.holdBy : null}
                                  onSave={async (reason) => { await saveHoldReason(req.projectId, req.testType, reason, req.surveyId); }}
                                  onClear={async () => { await clearHoldReason(req.projectId, req.testType, req.surveyId); }}
                                  saving={savingHoldReason}
                                />
                              </TableCell>
                              )}
                            </TableRow>);

                  })}
                      </TableBody>
                    </Table>
                    {neverTestedVisible < neverTestedRequirements.length && (
                      <div className="flex justify-center pt-3">
                        <button onClick={() => setNeverTestedVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                          View More ({neverTestedRequirements.length - neverTestedVisible} remaining)
                        </button>
                      </div>
                    )}
                    </>
              }
                </div>

                {/* Overdue Testing Sub-section */}
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2 mb-3">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    Overdue Testing
                    <Badge variant="secondary" className="ml-1">{overdueRequirements.length}</Badge>
                  </h3>
                  {overdueRequirements.length === 0 ?
              <p className="text-muted-foreground text-center py-4">No projects in this category</p> :

              <>
              <Table>
                      <TableHeader>
                        <TableRow>
                          {!isMC && (
                          <TableHead className="w-[4%] bg-gray-200 font-semibold">
                            <Checkbox
                        checked={overdueRequirements.length > 0 && overdueRequirements.every((req) => selectedProjects.has(`${req.projectId}-${req.testType}`))}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            const newSelected = new Set(selectedProjects);
                            overdueRequirements.forEach((req) => newSelected.add(`${req.projectId}-${req.testType}`));
                            setSelectedProjects(newSelected);
                          } else {
                            const newSelected = new Set(selectedProjects);
                            overdueRequirements.forEach((req) => newSelected.delete(`${req.projectId}-${req.testType}`));
                            setSelectedProjects(newSelected);
                          }
                        }} />
                      
                          </TableHead>
                          )}
                          <SortableHead label="Project" column="project" sortConfig={overdueSort} onSort={(col) => toggleSort(setOverdueSort, overdueSort, col)} className="w-[18%]" />
                          <SortableHead label="Programme" column="programme" sortConfig={overdueSort} onSort={(col) => toggleSort(setOverdueSort, overdueSort, col)} className="w-[12%]" />
                          <SortableHead label="Test Type" column="testType" sortConfig={overdueSort} onSort={(col) => toggleSort(setOverdueSort, overdueSort, col)} className="w-[10%]" />
                          <SortableHead label="Support Modality" column="modality" sortConfig={overdueSort} onSort={(col) => toggleSort(setOverdueSort, overdueSort, col)} className="w-[10%]" />
                          <SortableHead label="Status" column="daysOverdue" sortConfig={overdueSort} onSort={(col) => toggleSort(setOverdueSort, overdueSort, col)} className="w-[12%]" />
                          {!isMC && (<TableHead className="w-[240px] min-w-[240px] max-w-[240px] bg-gray-200 font-semibold">Remarks</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {overdueRequirements.slice(0, overdueVisible).map((req, index) => {
                    const holdKey = req.surveyId ? `${req.projectId}-${req.testType}-${req.surveyId}` : `${req.projectId}-${req.testType}`;
                    const holdData = getHoldData(req.projectId, req.testType, req.surveyId);
                    const isOnHold = holdData?.holdReason && holdData.holdReason.trim() !== '';
                    const daysOnHold = getDaysOnHold(holdData?.holdDate || null);
                    const isEditing = editingHoldKey === holdKey;
                    return (
                      <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                              {!isMC && (
                              <TableCell className="w-[4%] font-semibold">
                                <Checkbox
                            checked={selectedProjects.has(`${req.projectId}-${req.testType}`)}
                            onCheckedChange={() => toggleProjectSelection(`${req.projectId}-${req.testType}`)} />
                          
                              </TableCell>
                              )}
                              <TableCell className="w-[18%]">
                                <div className="flex items-center gap-1">
                                  <BookmarkToggle projectId={req.projectId} />
                                  <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                                    {req.projectName}
                                  </Link>
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%] text-sm">{req.programmeName || '-'}</TableCell>
                              <TableCell className="capitalize w-[10%] text-sm">{req.testType}</TableCell>
                              <TableCell className="w-[10%]">
                                <div className="flex gap-1">
                                  {req.supportModality.map((modality, idx) => {
                              const modalityNumber = getSupportModalityNumber(modality);
                              const modalityInfo = getSupportModalityDescription(modalityNumber);
                              return (
                                <TooltipHelper key={idx} content={modalityInfo}>
                                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                          {modalityNumber}
                                        </div>
                                      </TooltipHelper>);

                            })}
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%]">
                                <div className="flex items-center gap-1.5">
                                  <StatusBadge status={req.status} projectCreatedAt={req.projectCreatedAt} />
                                   {req.status === 'overdue' && req.daysOverdue && <span className="text-red-600 text-xs whitespace-nowrap">({formatDaysToReadable(req.daysOverdue)})</span>}
                                </div>
                              </TableCell>
                              {!isMC && (
                              <TableCell className="w-[240px] min-w-[240px] max-w-[240px]">
                                <RemarkDropdown
                                  currentReason={isOnHold ? holdData.holdReason : null}
                                  remarkBy={isOnHold ? holdData.holdBy : null}
                                  onSave={async (reason) => { await saveHoldReason(req.projectId, req.testType, reason, req.surveyId); }}
                                  onClear={async () => { await clearHoldReason(req.projectId, req.testType, req.surveyId); }}
                                  saving={savingHoldReason}
                                />
                              </TableCell>
                              )}
                            </TableRow>);

                  })}
                      </TableBody>
                    </Table>
                    {overdueVisible < overdueRequirements.length && (
                      <div className="flex justify-center pt-3">
                        <button onClick={() => setOverdueVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                          View More ({overdueRequirements.length - overdueVisible} remaining)
                        </button>
                      </div>
                    )}
                    </>
              }
                </div>

                {/* Below Target Sub-section (previously Non-Compliant) */}
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2 mb-3">
                    <AlertCircle className="h-5 w-5 text-amber-600" />
                    Below Target
                    <Badge variant="secondary" className="ml-1">{nonCompliantRequirements.length}</Badge>
                  </h3>
                  {nonCompliantRequirements.length === 0 ?
              <p className="text-muted-foreground text-center py-4">No projects in this category</p> :

              <>
                      <p className="text-sm text-muted-foreground mb-3">
                        Projects that have been tested on time but fail one or more metric thresholds: SUS ≥ {SUS_THRESHOLD}, CSAT ≥ {CSAT_THRESHOLD}%
                      </p>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <SortableHead label="Project" column="project" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[14%]" />
                            <SortableHead label="Programme" column="programme" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[12%]" />
                            <SortableHead label="Test Type" column="testType" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[10%]" />
                            <SortableHead label="Support Modality" column="modality" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[8%]" />
                            <SortableHead label="Status" column="status" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[10%]" />
                            <SortableHead label="SUS" column="sus" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[8%]" />
                            <SortableHead label="CSAT" column="csat" sortConfig={belowTargetSort} onSort={(col) => toggleSort(setBelowTargetSort, belowTargetSort, col)} className="w-[8%]" />
                            {!isMC && (<TableHead className="w-[21%] bg-gray-200 font-semibold">Remarks</TableHead>)}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {nonCompliantRequirements.slice(0, belowTargetVisible).map((req, index) =>
                    <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                              <TableCell className="w-[14%]">
                                <div className="flex items-center gap-1">
                                  <BookmarkToggle projectId={req.projectId} />
                                  <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                                    {req.projectName}
                                  </Link>
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%] text-sm">{req.programmeName || '-'}</TableCell>
                              <TableCell className="capitalize w-[10%] text-sm">
                                <div className="flex flex-col">
                                  <span>{req.testType}</span>
                                  {(isUXSC || isSuperAdmin) && req.responseCount !== null && req.responseCount !== undefined && (
                                    <span className="text-muted-foreground text-xs">{req.responseCount} {req.responseCount === 1 ? 'user' : 'users'}</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="w-[8%]">
                                <div className="flex gap-1">
                                  {req.supportModality.map((modality, idx) => {
                            const modalityNumber = getSupportModalityNumber(modality);
                            const modalityInfo = getSupportModalityDescription(modalityNumber);
                            return (
                              <TooltipHelper key={idx} content={modalityInfo}>
                                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                          {modalityNumber}
                                        </div>
                                      </TooltipHelper>);

                          })}
                                </div>
                              </TableCell>
                              <TableCell className="w-[10%]">
                                <div className="flex flex-col items-center">
                                  <StatusBadge status="non_compliant" />
                                  {(isUXSC || isSuperAdmin) && req.nextDueDate && (() => {
                                    const nextDue = new Date(req.nextDueDate);
                                    const daysUntil = differenceInDays(nextDue, new Date());
                                     return <span className="text-xs text-amber-600">(next due in {formatDaysToReadable(daysUntil)})</span>;
                                  })()}
                                </div>
                              </TableCell>
                              <TableCell className={`w-[8%] ${req.susScore !== null && req.susScore < SUS_THRESHOLD ? 'text-red-600 font-semibold' : ''}`}>
                                <TooltipHelper content={req.testType === 'prototype' ? 'Projected SUS' : 'SUS'}>
                                  <span className="cursor-help">
                                    {req.susScore !== null ? req.susScore.toFixed(1) : '-'}
                                  </span>
                                </TooltipHelper>
                              </TableCell>
                              <TableCell className={`w-[8%] text-base ${req.csatScore !== null && req.csatScore < CSAT_THRESHOLD ? 'text-red-600 font-semibold' : ''}`}>
                                {req.csatScore !== null ? `${req.csatScore.toFixed(1)}%` : '-'}
                              </TableCell>
                              {!isMC && (
                              <TableCell className="w-[16%]">
                                {(() => {
                                   const surveyRemarkKey = req.surveyId ? `${req.projectId}-${req.testType}-${req.surveyId}` : null;
                                   const legacyRemarkKey = `${req.projectId}-${req.testType}`;
                                   const remarkData = (surveyRemarkKey && belowTargetRemarks[surveyRemarkKey]) ? belowTargetRemarks[surveyRemarkKey] : belowTargetRemarks[legacyRemarkKey];
                                   const currentRemark = remarkData?.remark || '';
                                   const remarkBy = remarkData?.by || null;

                                  return (
                                    <div className="flex items-start gap-2">
                                      <div className="flex-1 min-w-0">
                                        {currentRemark ? (
                                          <div>
                                            <span className="text-sm text-muted-foreground whitespace-normal break-words">{currentRemark}</span>
                                            {remarkBy && (
                                              <div className="mt-1">
                                                <span className="inline-block text-[10px] leading-tight bg-muted text-muted-foreground rounded-full px-1.5 py-px">{remarkBy}</span>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-sm text-muted-foreground">-</span>
                                        )}
                                      </div>
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button size="sm" variant="ghost" className="h-6 w-6 p-0">
                                            <MoreVertical className="h-4 w-4" />
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-1" align="end">
                                          <div className="flex flex-col">
                                            {currentRemark ? (
                                              <>
                                                <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 whitespace-nowrap" onClick={() => openBelowRemarkModal(req.projectId, req.testType, req.projectName, currentRemark, req.surveyId)}>Edit remarks</Button>
                                                <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 text-destructive hover:text-destructive whitespace-nowrap" onClick={() => saveBelowTargetRemark(req.projectId, req.testType, '', req.surveyId)}>Clear remarks</Button>
                                              </>
                                            ) : (
                                              <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 whitespace-nowrap" onClick={() => openBelowRemarkModal(req.projectId, req.testType, req.projectName, null, req.surveyId)}>Add remarks</Button>
                                            )}
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    </div>
                                  );
                                })()}
                              </TableCell>
                              )}
                            </TableRow>
                    )}
                        </TableBody>
                      </Table>
                      {belowTargetVisible < nonCompliantRequirements.length && (
                        <div className="flex justify-center pt-3">
                          <button onClick={() => setBelowTargetVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                            View More ({nonCompliantRequirements.length - belowTargetVisible} remaining)
                          </button>
                        </div>
                      )}
                    </>
              }
                </div>

                </> : (

          /* Based on Project View */
          (() => {
            const allActionRequired = [...neverTestedRequirements, ...nonCompliantRequirements, ...overdueRequirements];
            const projectMap = new Map<string, TestingRequirement[]>();
            allActionRequired.forEach((req) => {
              const existing = projectMap.get(req.projectId) || [];
              existing.push(req);
              projectMap.set(req.projectId, existing);
            });
            const projectEntries = Array.from(projectMap.entries()).sort((a, b) => {
              if (!projectViewSort) return a[1][0].projectName.localeCompare(b[1][0].projectName);
              const valA = getSortValue(a[1][0], projectViewSort.col);
              const valB = getSortValue(b[1][0], projectViewSort.col);
              if (typeof valA === 'string' && typeof valB === 'string') {
                return projectViewSort.dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
              }
              return projectViewSort.dir === 'asc' ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
            });

            return projectEntries.length === 0 ?
            <p className="text-muted-foreground text-center py-4">No projects in this category</p> :

            <>
            <Table>
                      <TableHeader>
                        <TableRow>
                          <SortableHead label="Project" column="project" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[18%]" />
                          <SortableHead label="Programme" column="programme" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[10%]" />
                          <SortableHead label="Test Type" column="testType" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[10%]" />
                          <SortableHead label="Support Modality" column="modality" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[10%]" />
                          <SortableHead label="Last Tested" column="lastTested" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[12%]" />
                          <SortableHead label="SUS" column="sus" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[8%]" />
                          <SortableHead label="CSAT" column="csat" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[8%]" />
                          <SortableHead label="Status" column="status" sortConfig={projectViewSort} onSort={(col) => toggleSort(setProjectViewSort, projectViewSort, col)} className="w-[11%]" />
                          {!isMC && (<TableHead className="w-[200px] min-w-[200px] max-w-[200px] bg-gray-200 font-semibold">Remarks</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {projectEntries.slice(0, projectViewVisible).map(([projectId, reqs]) =>
                reqs.map((req, idx) =>
                <TableRow key={`${projectId}-${req.testType}-${idx}`} className={idx === 0 && reqs.length > 1 ? 'border-t-2 border-gray-300' : ''}>
                              {idx === 0 ?
                  <TableCell className="w-[20%] font-medium" rowSpan={reqs.length}>
                                  <div className="flex items-center gap-1">
                                    <BookmarkToggle projectId={projectId} />
                                    <Link to={`/project/${projectId}`} className="text-primary hover:underline font-medium">
                                      {req.projectName}
                                    </Link>
                                  </div>
                                </TableCell> :
                  null}
                              {idx === 0 ? <TableCell className="w-[10%] text-sm" rowSpan={reqs.length}>{req.programmeName || '-'}</TableCell> : null}
                              <TableCell className="capitalize w-[10%]">{req.testType}</TableCell>
                              <TableCell className="w-[10%]">
                                <div className="flex gap-1">
                                  {req.supportModality.map((modality, midx) => {
                        const modalityNumber = getSupportModalityNumber(modality);
                        const modalityInfo = getSupportModalityDescription(modalityNumber);
                        return (
                          <TooltipHelper key={midx} content={modalityInfo}>
                                        <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                          {modalityNumber}
                                        </div>
                                      </TooltipHelper>);

                      })}
                                </div>
                              </TableCell>
                              <TableCell className="w-[12%]">
                                {req.lastTested ? format(new Date(req.lastTested), 'dd MMM yyyy') : 'Never'}
                              </TableCell>
                              <TableCell className={`w-[8%] ${req.susScore !== null && req.susScore !== undefined && req.susScore < SUS_THRESHOLD ? 'text-red-600 font-semibold' : ''}`}>
                                {req.susScore !== null && req.susScore !== undefined ? req.susScore.toFixed(1) : '-'}
                              </TableCell>
                              <TableCell className={`w-[8%] ${req.csatScore !== null && req.csatScore !== undefined && req.csatScore < CSAT_THRESHOLD ? 'text-red-600 font-semibold' : ''}`}>
                                {req.csatScore !== null && req.csatScore !== undefined ? `${req.csatScore.toFixed(1)}%` : '-'}
                              </TableCell>
                              <TableCell className="w-[11%]">
                                <StatusBadge status={req.status === 'never_tested' ? 'never_tested' : req.status === 'overdue' ? 'overdue' : 'non_compliant'} projectCreatedAt={req.projectCreatedAt} />
                              </TableCell>
                              {!isMC && (
                              <TableCell className="w-[200px] min-w-[200px] max-w-[200px]">
                                {(() => {
                                  const holdData = getHoldData(req.projectId, req.testType, req.surveyId);
                                  const isOnHold = holdData?.holdReason && holdData.holdReason.trim() !== '';
                                  return (
                                    <RemarkDropdown
                                      currentReason={isOnHold ? holdData.holdReason : null}
                                      remarkBy={isOnHold ? holdData.holdBy : null}
                                      onSave={async (reason) => { await saveHoldReason(req.projectId, req.testType, reason, req.surveyId); }}
                                      onClear={async () => { await clearHoldReason(req.projectId, req.testType, req.surveyId); }}
                                      saving={savingHoldReason}
                                    />
                                  );
                                })()}
                              </TableCell>
                              )}
                            </TableRow>
                )
                )}
                      </TableBody>
                    </Table>
            {projectViewVisible < projectEntries.length && (
              <div className="flex justify-center pt-3">
                <button onClick={() => setProjectViewVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                  View More ({projectEntries.length - projectViewVisible} remaining)
                </button>
              </div>
            )}
            </>;

          })())
          }

              </div>
        </TabsContent>

        {/* Due Soon Tab */}
        <TabsContent value="due_soon" className="px-4 pb-4 py-[16px]">
              {!isMC && (
              <div className="flex items-center justify-end mb-4 gap-2">
                <Button variant="outline" size="sm" onClick={selectAllActionable}
          disabled={upcomingRequirements.length === 0}>
                  Select All
                </Button>
                {selectedProjects.size > 0 &&
          <Button variant="ghost" size="sm" onClick={clearSelection}>
                    Clear Selection ({selectedProjects.size})
                  </Button>
          }
                <Dialog open={reminderDialogOpen} onOpenChange={handleReminderDialogOpen}>
                  <DialogTrigger asChild>
                    <Button disabled={selectedProjects.size === 0} className="gap-2" size="sm">
                      <Mail className="h-4 w-4" />
                      Send Reminders ({selectedProjects.size})
                    </Button>
                  </DialogTrigger>
                </Dialog>
              </div>
              )}
              {upcomingRequirements.length === 0 ? <div>
                  <p className="text-muted-foreground text-center py-8">No projects in this category</p>
                </div> : <div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {!isMC && (
                        <TableHead className="w-[5%] bg-gray-200 font-semibold">
                          <Checkbox
                    checked={upcomingRequirements.length > 0 && upcomingRequirements.every((req) => selectedProjects.has(`${req.projectId}-${req.testType}`))}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        const newSelected = new Set(selectedProjects);
                        upcomingRequirements.forEach((req) => newSelected.add(`${req.projectId}-${req.testType}`));
                        setSelectedProjects(newSelected);
                      } else {
                        const newSelected = new Set(selectedProjects);
                        upcomingRequirements.forEach((req) => newSelected.delete(`${req.projectId}-${req.testType}`));
                        setSelectedProjects(newSelected);
                      }
                    }} />
                  
                        </TableHead>
                        )}
                        <SortableHead label="Project" column="project" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[18%]" />
                        <SortableHead label="Programme" column="programme" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[10%]" />
                        <SortableHead label="Test Type" column="testType" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[10%]" />
                        <SortableHead label="Support Modality" column="modality" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[10%]" />
                        <SortableHead label="Last Tested" column="lastTested" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[14%]" />
                        <SortableHead label="Next Due" column="nextDue" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[14%]" />
                        <SortableHead label="Status" column="daysUntilDue" sortConfig={dueSoonSort} onSort={(col) => toggleSort(setDueSoonSort, dueSoonSort, col)} className="w-[20%]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {upcomingRequirements.slice(0, dueSoonVisible).map((req, index) =>
              <TableRow key={`${req.projectId}-${req.testType}-${index}`}>
                          {!isMC && (
                          <TableCell className="w-[5%]">
                            <Checkbox
                    checked={selectedProjects.has(`${req.projectId}-${req.testType}`)}
                    onCheckedChange={() => toggleProjectSelection(`${req.projectId}-${req.testType}`)} />
                  
                          </TableCell>
                          )}
                          <TableCell className="w-[20%]">
                            <div className="flex items-center gap-1">
                              <BookmarkToggle projectId={req.projectId} />
                              <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                                {req.projectName}
                              </Link>
                            </div>
                          </TableCell>
                          <TableCell className="w-[10%] text-sm">{req.programmeName || '-'}</TableCell>
                          <TableCell className="capitalize w-[10%] text-sm">{req.testType}</TableCell>
                          <TableCell className="w-[12%]">
                            <div className="flex gap-1">
                              {req.supportModality.map((modality, idx) => {
                      const modalityNumber = getSupportModalityNumber(modality);
                      const modalityInfo = getSupportModalityDescription(modalityNumber);
                      return (
                        <TooltipHelper key={idx} content={modalityInfo}>
                                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                      {modalityNumber}
                                    </div>
                                  </TooltipHelper>);

                    })}
                            </div>
                          </TableCell>
                          <TableCell className="w-[14%] text-sm">
                            {req.lastTested ? format(new Date(req.lastTested), 'dd MMM yyyy') : 'Never'}
                          </TableCell>
                          <TableCell className="w-[14%] text-sm">{req.nextDueDate || '-'}</TableCell>
                          <TableCell className="w-[20%]">
                            <div className="flex items-center gap-2">
                              <StatusBadge status={req.status} projectCreatedAt={req.projectCreatedAt} />
                              {req.status === 'upcoming' && req.daysUntilDue !== undefined && <span className="text-orange-600 text-xs">({formatDaysToReadable(req.daysUntilDue)})</span>}
                            </div>
                          </TableCell>
                        </TableRow>
              )}
                    </TableBody>
                  </Table>
                  {dueSoonVisible < upcomingRequirements.length && (
                    <div className="flex justify-center pt-3">
                      <button onClick={() => setDueSoonVisible(prev => prev + ROWS_PER_BATCH)} className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                        View More ({upcomingRequirements.length - dueSoonVisible} remaining)
                      </button>
                    </div>
                  )}
                </div>}
        </TabsContent>
      </Tabs>

      {/* Below Target Remarks Modal */}
      <Dialog open={belowRemarkModalOpen} onOpenChange={(open) => { if (!open) closeBelowRemarkModal(); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{belowRemarkModalKey && (() => { const sk = belowRemarkModalKey.surveyId ? `${belowRemarkModalKey.projectId}-${belowRemarkModalKey.testType}-${belowRemarkModalKey.surveyId}` : null; const lk = `${belowRemarkModalKey.projectId}-${belowRemarkModalKey.testType}`; return (sk && belowTargetRemarks[sk])?.remark || belowTargetRemarks[lk]?.remark; })() ? 'Edit' : 'Add'} Remarks</DialogTitle>
            <DialogDescription>
              {belowRemarkModalKey?.projectName} — {belowRemarkModalKey?.testType} testing
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={belowRemarkInput}
            onChange={(e) => setBelowRemarkInput(e.target.value)}
            className="min-h-[100px]"
            placeholder="Enter remarks..."
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={closeBelowRemarkModal} disabled={savingBelowRemark}>Cancel</Button>
            <Button onClick={() => { if (belowRemarkModalKey) saveBelowTargetRemark(belowRemarkModalKey.projectId, belowRemarkModalKey.testType, belowRemarkInput, belowRemarkModalKey.surveyId); }} disabled={savingBelowRemark}>
              {savingBelowRemark ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...</> : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </div>;
};
export default PulseCheck;