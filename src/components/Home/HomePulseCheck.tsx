// @ts-nocheck
import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from 'react-router-dom';
import { format, addMonths, differenceInDays, differenceInMonths } from 'date-fns';
import PulseDonutChart from '@/components/PulseCheck/PulseDonutChart';
import RemarkDropdown from '@/components/PulseCheck/RemarkDropdown';
import TooltipHelper from '@/components/ui/TooltipHelper';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MoreVertical, Check, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { fiscalYears } from '@/lib/data';
import { getSupportModalityNumber, getSupportModalityTooltip } from '@/lib/utils/supportModality';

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
  susScore?: number | null;
  csatScore?: number | null;
  
  responseCount?: number | null;
  projectCreatedAt?: string | null;
  surveyId?: string | null;
  isShared?: boolean;
}

const SUS_THRESHOLD = 68;
const CSAT_THRESHOLD = 75;

const isMetricCompliant = (req: TestingRequirement): boolean => {
  const hasSus = req.susScore !== null && req.susScore !== undefined;
  const hasCsat = req.csatScore !== null && req.csatScore !== undefined;
  // If no metrics at all, not compliant
  if (!hasSus && !hasCsat) return false;
  // If only SUS exists (no CSAT data), check SUS only
  if (hasSus && !hasCsat) return req.susScore! >= SUS_THRESHOLD;
  // If both exist, both must pass
  if (hasSus && req.susScore! < SUS_THRESHOLD) return false;
  if (hasCsat && req.csatScore! < CSAT_THRESHOLD) return false;
  return true;
};

const getTestingFrequency = (modality: string, testType: 'prototype' | 'system'): number | null => {
  const frequencies: Record<string, { prototype: number | null; system: number | null }> = {
    'Strategic (Design Innovation)': { prototype: null, system: null },
    'High (Dedicated UX Support)': { prototype: 2, system: 12 },
    'Medium (Design Management)': { prototype: 2, system: 12 },
    'Low (User Interface QA)': { prototype: 6, system: 12 },
    'Very Low (Ad-hoc Support)': { prototype: null, system: 12 },
  };
  return frequencies[modality]?.[testType] ?? null;
};

const calculateTestingStatus = (lastTested: string | null, modalities: string[], testType: 'prototype' | 'system') => {
  const frequencies = modalities.map(m => getTestingFrequency(m, testType)).filter(f => f !== null) as number[];
  if (frequencies.length === 0) return { status: 'na' as const };
  const strictestFrequency = Math.min(...frequencies);
  if (!lastTested) return { status: 'never_tested' as const };
  const lastTestedDate = new Date(lastTested);
  const now = new Date();
  const nextDueDate = addMonths(lastTestedDate, strictestFrequency);
  const daysUntilDue = differenceInDays(nextDueDate, now);
  if (daysUntilDue < 0) {
    return { status: 'overdue' as const, daysOverdue: Math.abs(daysUntilDue), nextDueDate: format(nextDueDate, 'dd MMM yyyy') };
  } else if (daysUntilDue <= 30) {
    return { status: 'upcoming' as const, daysUntilDue, nextDueDate: format(nextDueDate, 'dd MMM yyyy') };
  } else {
    return { status: 'compliant' as const, nextDueDate: format(nextDueDate, 'dd MMM yyyy') };
  }
};

// Parse hold data from JSON or legacy string format
const parseHoldData = (holdReason: string | null, holdDate: string | null): Record<string, { reason: string | null; date: string | null; by?: string | null }> => {
  if (!holdReason) return {};
  try {
    const parsed = JSON.parse(holdReason);
    if (typeof parsed === 'object' && parsed !== null) return parsed;
  } catch {
    return {
      prototype: { reason: holdReason, date: holdDate },
      system: { reason: holdReason, date: holdDate }
    };
  }
  return {};
};

const HomePulseCheck: React.FC = () => {
  const { supabaseUser } = useAuth();
  const [allRequirements, setAllRequirements] = useState<TestingRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTestType, setSelectedTestType] = useState<'all' | 'system' | 'prototype'>('all');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('all');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [showAllRows, setShowAllRows] = useState(false);

  // FY / Quarter filter
  const getCurrentFiscalYear = () => {
    const now = new Date();
    const fy = now.getMonth() < 3 ? now.getFullYear() : now.getFullYear() + 1;
    return fiscalYears.find(f => f.id === `fy${fy}`)?.id || fiscalYears[0]?.id || '';
  };



  // Remarks state - keyed by "projectId-testType"
  // For never_tested and overdue, uses pulse_hold_reason
  // For below_target, uses pulse_below_target_remarks
  const [holdRemarks, setHoldRemarks] = useState<Record<string, { remark: string; by: string | null }>>({});
  const [belowTargetRemarks, setBelowTargetRemarks] = useState<Record<string, { remark: string; by: string | null }>>({});

  // Current user display name for remark attribution
  const [currentUserDisplayName, setCurrentUserDisplayName] = useState<string>('Unknown');

  // Inline editing state
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editInput, setEditInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal state for below target remarks
  const [remarkModalOpen, setRemarkModalOpen] = useState(false);
  const [remarkModalKey, setRemarkModalKey] = useState<{ projectId: string; testType: 'prototype' | 'system'; projectName: string; remarkType: 'hold' | 'below'; surveyId?: string | null } | null>(null);
  const [remarkModalInput, setRemarkModalInput] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      if (!supabaseUser) { setLoading(false); return; }
      setLoading(true);
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_project, work_email, email, display_name')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        const onboardingIds: string[] = profile?.onboarding_project || [];
        // Set display name for remark attribution
        setCurrentUserDisplayName(profile?.display_name || supabaseUser?.email?.split('@')[0] || 'Unknown');

        const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
        const displayName = profile?.display_name;
        let teamProjectIds: string[] = [];
        let sharedProjectIds: string[] = [];
        if (userEmail || displayName) {
          // Run separate queries instead of .or() — PostgREST's .or() syntax uses
          // commas as separators, so display names containing commas (e.g. "Ong You
          // Jie, Brian") break the filter and silently return zero rows.
          const memberIdSet = new Set<string>();
          if (userEmail) {
            const { data } = await supabase
              .from('nominal_roll')
              .select('id')
              .eq('email_address', userEmail)
              .eq('is_archived', false);
            (data || []).forEach((n: any) => memberIdSet.add(n.id));
          }
          if (displayName) {
            const { data } = await supabase
              .from('nominal_roll')
              .select('id')
              .eq('name', displayName)
              .eq('is_archived', false);
            (data || []).forEach((n: any) => memberIdSet.add(n.id));
          }

          if (memberIdSet.size > 0) {
            const memberIds = Array.from(memberIdSet);
            const [{ data: teamData }, { data: sharedData }] = await Promise.all([
              supabase
                .from('project_team_members')
                .select('project_id')
                .in('team_member_id', memberIds),
              supabase
                .from('project_shared_viewers')
                .select('project_id')
                .in('nominal_roll_id', memberIds),
            ]);

            teamProjectIds = (teamData || []).map(t => t.project_id);
            sharedProjectIds = (sharedData || []).map(s => s.project_id);
          }
        }

        const ownedSet = new Set([...onboardingIds, ...teamProjectIds]);
        const sharedSet = new Set(sharedProjectIds.filter(id => !ownedSet.has(id)));
        const userProjectIds = [...new Set([...ownedSet, ...sharedSet])];
        if (userProjectIds.length === 0) { setLoading(false); return; }

        const { data: projects, error: projectsError } = await supabase
          .from('projects')
          .select('id, name, chapter_id, support_modality, programme_name, pulse_hold_reason, pulse_hold_date, pulse_below_target_remarks, created_at')
          .eq('project_status', 'active')
          .eq('is_archived', false)
          .not('chapter_id', 'in', '(benchmarks,productstrategy)')
          .in('id', userProjectIds);
        if (projectsError) throw projectsError;

        // Build hold remarks map
        const holdMap: Record<string, { remark: string; by: string | null }> = {};
        const belowMap: Record<string, { remark: string; by: string | null }> = {};
        projects?.forEach(project => {
          // Parse hold reasons (for never_tested and overdue)
          const holdData = parseHoldData(project.pulse_hold_reason, project.pulse_hold_date);
          Object.entries(holdData).forEach(([storageKey, data]) => {
            let stateKey: string;
            if (storageKey === 'prototype' || storageKey === 'system') {
              stateKey = `${project.id}-${storageKey}`;
            } else if (storageKey.includes('-')) {
              const dashIdx = storageKey.indexOf('-');
              const testType = storageKey.substring(0, dashIdx);
              const surveyId = storageKey.substring(dashIdx + 1);
              stateKey = `${project.id}-${testType}-${surveyId}`;
            } else {
              stateKey = `${project.id}-${storageKey}`;
            }
            if (data?.reason && data.reason.trim()) {
              holdMap[stateKey] = { remark: data.reason, by: data.by || null };
            }
          });

          // Parse below target remarks
          if (project.pulse_below_target_remarks) {
            try {
              const parsed = JSON.parse(project.pulse_below_target_remarks);
              if (typeof parsed === 'object' && parsed !== null) {
                Object.entries(parsed).forEach(([storageKey, remark]) => {
                  let stateKey: string;
                  if (storageKey.includes('-')) {
                    const dashIdx = storageKey.indexOf('-');
                    const testType = storageKey.substring(0, dashIdx);
                    const surveyId = storageKey.substring(dashIdx + 1);
                    stateKey = `${project.id}-${testType}-${surveyId}`;
                  } else {
                    stateKey = `${project.id}-${storageKey}`;
                  }
                  if (typeof remark === 'string' && remark.trim()) {
                    belowMap[stateKey] = { remark, by: null };
                  } else if (typeof remark === 'object' && remark !== null && (remark as any).remark) {
                    belowMap[stateKey] = { remark: (remark as any).remark, by: (remark as any).by || null };
                  }
                });
              }
            } catch { /* ignore */ }
          }
        });
        setHoldRemarks(holdMap);
        setBelowTargetRemarks(belowMap);


        let surveysQuery = supabase
          .from('surveys')
          .select('id, project_id, testing_type, start_date')
          .in('project_id', userProjectIds)
          .in('testing_type', ['prototype', 'system'])
          .order('start_date', { ascending: false });
        const { data: surveys, error: surveysError } = await surveysQuery;
        if (surveysError) throw surveysError;

        const surveyIds = surveys?.map(s => s.id) || [];
        let surveyMetrics: any[] = [];
        if (surveyIds.length > 0) {
          const { data, error } = await supabase
            .from('survey_metrics')
            .select('survey_id, testing_type, "SUS", "Projected SUS", csat, response_count')
            .in('survey_id', surveyIds);
          if (!error) surveyMetrics = data || [];
        }

        const metricsMap = new Map();
        surveyMetrics.forEach(metric => {
          metricsMap.set(metric.survey_id, {
            sus: metric['SUS'] ?? null,
            projectedSus: metric['Projected SUS'] ?? null,
            csat: metric.csat ?? null,
            responseCount: metric.response_count ?? null,
          });
        });

        // Track latest survey date per project per test type (for schedule status calculation)
        const projectLatestDate: Record<string, { prototype?: string; system?: string }> = {};
        // Track ALL surveys with responses per project per test type
        const projectAllSurveys: Record<string, Record<string, Array<{ date: string; surveyId: string }>>> = {};

        surveys?.forEach(survey => {
          if (!projectLatestDate[survey.project_id]) projectLatestDate[survey.project_id] = {};
          if (survey.testing_type === 'prototype' && !projectLatestDate[survey.project_id].prototype) {
            projectLatestDate[survey.project_id].prototype = survey.start_date;
          }
          if (survey.testing_type === 'system' && !projectLatestDate[survey.project_id].system) {
            projectLatestDate[survey.project_id].system = survey.start_date;
          }

          const metrics = metricsMap.get(survey.id);
          const hasResponses = metrics && metrics.responseCount && metrics.responseCount > 0;
          if (!hasResponses) return;

          if (!projectAllSurveys[survey.project_id]) projectAllSurveys[survey.project_id] = {};
          if (!projectAllSurveys[survey.project_id][survey.testing_type]) projectAllSurveys[survey.project_id][survey.testing_type] = [];
          projectAllSurveys[survey.project_id][survey.testing_type].push({
            date: survey.start_date,
            surveyId: survey.id,
          });
        });

        const reqs: TestingRequirement[] = [];
        projects?.forEach(project => {
          if (!project.support_modality || project.support_modality.length === 0) return;

          for (const testType of ['system', 'prototype'] as const) {
            const frequencies = project.support_modality.map(m => getTestingFrequency(m, testType)).filter(f => f !== null) as number[];
            if (frequencies.length === 0) continue;

            const strictestFrequency = Math.min(...frequencies);
            const latestDate = projectLatestDate[project.id]?.[testType] || null;
            const statusResult = calculateTestingStatus(latestDate, project.support_modality, testType);

            if (statusResult.status === 'na') continue;

            // Get all surveys with responses within the frequency window
            const allSurveys = projectAllSurveys[project.id]?.[testType] || [];
            const now = new Date();
            const windowStart = addMonths(now, -strictestFrequency);
            const surveysInWindow = allSurveys.filter(s => new Date(s.date) >= windowStart);

            if (surveysInWindow.length === 0) {
              // No surveys in window - single row (never_tested or overdue)
              reqs.push({
                projectId: project.id,
                projectName: project.name,
                chapterId: project.chapter_id,
                programmeName: project.programme_name || null,
                supportModality: project.support_modality,
                testType,
                lastTested: latestDate,
                status: statusResult.status,
                daysOverdue: statusResult.daysOverdue,
                daysUntilDue: statusResult.daysUntilDue,
                nextDueDate: statusResult.nextDueDate,
                susScore: null,
                csatScore: null,
                responseCount: null,
                projectCreatedAt: project.created_at || null,
                surveyId: null,
                isShared: sharedSet.has(project.id),
              });
            } else {
              // Create a row for each survey within the frequency window
              for (const survey of surveysInWindow) {
                const surveyMetrics = metricsMap.get(survey.surveyId);
                reqs.push({
                  projectId: project.id,
                  projectName: project.name,
                  chapterId: project.chapter_id,
                  programmeName: project.programme_name || null,
                  supportModality: project.support_modality,
                  testType,
                  lastTested: survey.date,
                  status: statusResult.status,
                  daysOverdue: statusResult.daysOverdue,
                  daysUntilDue: statusResult.daysUntilDue,
                  nextDueDate: statusResult.nextDueDate,
                  susScore: testType === 'system' ? (surveyMetrics?.sus ?? null) : (surveyMetrics?.projectedSus ?? null),
                  csatScore: surveyMetrics?.csat ?? null,
                  responseCount: surveyMetrics?.responseCount ?? null,
                  projectCreatedAt: project.created_at || null,
                  surveyId: survey.surveyId,
                  isShared: sharedSet.has(project.id),
                });
              }
            }
          }
        });

        setAllRequirements(reqs);
      } catch (error) {
        console.error('Error fetching pulse check data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [supabaseUser]);

  // Save hold remark (for never_tested and overdue)
  const saveHoldRemark = async (projectId: string, testType: 'prototype' | 'system', remark: string, surveyId?: string | null) => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const storageKey = surveyId ? `${testType}-${surveyId}` : testType;
      const stateKey = surveyId ? `${projectId}-${testType}-${surveyId}` : `${projectId}-${testType}`;

      const { data: projectData, error: fetchError } = await supabase
        .from('projects')
        .select('pulse_hold_reason, pulse_hold_date')
        .eq('id', projectId)
        .single();
      if (fetchError) throw fetchError;

      let holdData = parseHoldData(projectData?.pulse_hold_reason, projectData?.pulse_hold_date);
      if (remark.trim()) {
        holdData[storageKey] = { reason: remark.trim(), date: now, by: currentUserDisplayName };
      } else {
        delete holdData[storageKey];
      }

      const hasAnyHold = Object.keys(holdData).length > 0;
      const { error } = await supabase.rpc('update_pulse_hold_remarks', {
        _project_id: projectId,
        _hold_reason: hasAnyHold ? JSON.stringify(holdData) : null,
        _hold_date: hasAnyHold ? now : null,
      });
      if (error) throw error;

      setHoldRemarks(prev => {
        const next = { ...prev };
        if (remark.trim()) { next[stateKey] = { remark: remark.trim(), by: currentUserDisplayName }; } else { delete next[stateKey]; }
        return next;
      });
      setEditingKey(null);
      setEditInput('');
      toast.success(remark.trim() ? 'Remark saved' : 'Remark cleared');
    } catch (error) {
      console.error('Error saving hold reason:', error);
      toast.error('Failed to save hold reason');
    } finally {
      setSaving(false);
    }
  };

  // Save below target remark
  const saveBelowTargetRemark = async (projectId: string, testType: 'prototype' | 'system', remark: string, surveyId?: string | null) => {
    setSaving(true);
    try {
      const storageKey = surveyId ? `${testType}-${surveyId}` : testType;
      const stateKey = surveyId ? `${projectId}-${testType}-${surveyId}` : `${projectId}-${testType}`;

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
      } catch { /* ignore */ }

      if (remark.trim()) {
        remarksData[storageKey] = { remark: remark.trim(), by: currentUserDisplayName };
      } else {
        delete remarksData[storageKey];
      }

      const hasAny = Object.keys(remarksData).length > 0;
      const { error } = await supabase.rpc('update_pulse_below_target_remarks', {
        _project_id: projectId,
        _remarks: hasAny ? JSON.stringify(remarksData) : null,
      });
      if (error) throw error;

      setBelowTargetRemarks(prev => {
        const next = { ...prev };
        if (remark.trim()) { next[stateKey] = { remark: remark.trim(), by: currentUserDisplayName }; } else { delete next[stateKey]; }
        return next;
      });
      toast.success(remark.trim() ? 'Remark saved' : 'Remark cleared');
    } catch (error) {
      console.error('Error saving remarks:', error);
      toast.error('Failed to save remarks');
    } finally {
      setSaving(false);
    }
  };

  // Get the appropriate remark for a row
  const getRemarkDataForRow = (projectId: string, testType: string, displayStatus: string, surveyId?: string | null): { remark: string; by: string | null } => {
    const surveyKey = surveyId ? `${projectId}-${testType}-${surveyId}` : null;
    const legacyKey = `${projectId}-${testType}`;
    if (displayStatus === 'non_compliant') {
      return (surveyKey && belowTargetRemarks[surveyKey]) ? belowTargetRemarks[surveyKey] : belowTargetRemarks[legacyKey] || { remark: '', by: null };
    }
    if (displayStatus === 'never_tested' || displayStatus === 'overdue') {
      return (surveyKey && holdRemarks[surveyKey]) ? holdRemarks[surveyKey] : holdRemarks[legacyKey] || { remark: '', by: null };
    }
    return { remark: '', by: null };
  };

  // Check if a row should show remarks
  const shouldShowRemarks = (displayStatus: string): boolean => {
    return ['never_tested', 'overdue', 'non_compliant'].includes(displayStatus);
  };

  // Open remark modal
  const openRemarkModal = (projectId: string, testType: 'prototype' | 'system', projectName: string, displayStatus: string, currentRemark: string, surveyId?: string | null) => {
    const remarkType = displayStatus === 'non_compliant' ? 'below' : 'hold';
    setRemarkModalKey({ projectId, testType, projectName, remarkType, surveyId });
    setRemarkModalInput(currentRemark);
    setRemarkModalOpen(true);
  };

  const closeRemarkModal = () => {
    setRemarkModalOpen(false);
    setRemarkModalKey(null);
    setRemarkModalInput('');
  };

  const saveRemarkFromModal = async () => {
    if (!remarkModalKey) return;
    const { projectId, testType, remarkType, surveyId } = remarkModalKey;
    if (remarkType === 'below') {
      await saveBelowTargetRemark(projectId, testType, remarkModalInput, surveyId);
    } else {
      await saveHoldRemark(projectId, testType, remarkModalInput, surveyId);
    }
    closeRemarkModal();
  };

  const clearRemarkForRow = async (projectId: string, testType: 'prototype' | 'system', displayStatus: string, surveyId?: string | null) => {
    if (displayStatus === 'non_compliant') {
      await saveBelowTargetRemark(projectId, testType, '', surveyId);
    } else {
      await saveHoldRemark(projectId, testType, '', surveyId);
    }
  };

  // Derive unique programme and project lists for filter dropdowns
  const programmeOptions = useMemo(() => {
    const names = new Set<string>();
    allRequirements.forEach(r => { if (r.programmeName) names.add(r.programmeName); });
    return Array.from(names).sort();
  }, [allRequirements]);

  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    allRequirements.forEach(r => map.set(r.projectId, r.projectName));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allRequirements]);

  // Filter by selected test type, programme, and project
  const requirements = useMemo(() => {
    return allRequirements.filter(r => {
      if (selectedTestType !== 'all' && r.testType !== selectedTestType) return false;
      if (selectedProgramme !== 'all' && r.programmeName !== selectedProgramme) return false;
      if (selectedProject !== 'all' && r.projectId !== selectedProject) return false;
      return true;
    });
  }, [allRequirements, selectedTestType, selectedProgramme, selectedProject]);

  // Derive a single display status per survey row
  const rowsWithDisplayStatus = useMemo(() => {
    return requirements.map(r => {
      let displayStatus: 'compliant' | 'upcoming' | 'non_compliant' | 'overdue' | 'never_tested';

      if (r.status === 'never_tested') {
        displayStatus = 'never_tested';
      } else if (r.status === 'overdue') {
        displayStatus = 'overdue';
      } else if (!isMetricCompliant(r)) {
        displayStatus = 'non_compliant';
      } else if (r.status === 'upcoming') {
        displayStatus = 'upcoming';
      } else {
        displayStatus = 'compliant';
      }

      return { ...r, displayStatus };
    });
  }, [requirements]);

  const compliantRequirements = useMemo(() => rowsWithDisplayStatus.filter(r => r.displayStatus === 'compliant'), [rowsWithDisplayStatus]);
  const overdueRequirements = useMemo(() => rowsWithDisplayStatus.filter(r => r.displayStatus === 'overdue'), [rowsWithDisplayStatus]);
  const upcomingRequirements = useMemo(() => rowsWithDisplayStatus.filter(r => r.displayStatus === 'upcoming'), [rowsWithDisplayStatus]);
  const neverTestedRequirements = useMemo(() => rowsWithDisplayStatus.filter(r => r.displayStatus === 'never_tested'), [rowsWithDisplayStatus]);
  const nonCompliantRequirements = useMemo(() => rowsWithDisplayStatus.filter(r => r.displayStatus === 'non_compliant'), [rowsWithDisplayStatus]);

  const actionRequired = useMemo(() => [
    ...neverTestedRequirements.map(r => ({ ...r, status: 'Never Tested' })),
    ...overdueRequirements.map(r => ({ ...r, status: 'Overdue' })),
    ...nonCompliantRequirements.map(r => ({ ...r, status: 'Below Target' })),
  ], [neverTestedRequirements, overdueRequirements, nonCompliantRequirements]);

  const actionSubCategories = useMemo(() => {
    const cats: { name: string; count: number }[] = [];
    if (neverTestedRequirements.length > 0) cats.push({ name: 'Never Tested', count: neverTestedRequirements.length });
    if (overdueRequirements.length > 0) cats.push({ name: 'Overdue', count: overdueRequirements.length });
    if (nonCompliantRequirements.length > 0) cats.push({ name: 'Below Target', count: nonCompliantRequirements.length });
    return cats;
  }, [neverTestedRequirements, overdueRequirements, nonCompliantRequirements]);

  const healthy = compliantRequirements.map(r => ({
    projectId: r.projectId,
    projectName: r.projectName,
    testType: r.testType,
    susScore: r.susScore,
    csatScore: r.csatScore,
    status: r.displayStatus,
    nextDueDate: r.nextDueDate,
  }));

  const actionProjects = actionRequired.map(r => ({
    projectId: r.projectId,
    projectName: r.projectName,
    testType: r.testType,
    susScore: r.susScore,
    csatScore: r.csatScore,
    status: r.status,
    nextDueDate: r.nextDueDate,
  }));

  const dueSoonProjects = upcomingRequirements.map(r => ({
    projectId: r.projectId,
    projectName: r.projectName,
    testType: r.testType,
    susScore: r.susScore,
    csatScore: r.csatScore,
    status: r.displayStatus,
    nextDueDate: r.nextDueDate,
  }));

  if (loading) {
    return (
      <section className="mb-8 bg-white rounded-xl p-5">
        <h2 className="text-xl font-semibold text-neutral-900 mb-4 flex items-center gap-1.5">
          Project Pulse Check
          <TooltipHelper content="An overview of your project health and testing status." />
        </h2>
        <Skeleton className="h-[280px] w-full rounded-lg" />
      </section>
    );
  }

  if (allRequirements.length === 0) {
    return (
      <section className="mb-8 bg-white rounded-xl p-5">
        <h2 className="text-xl font-semibold text-neutral-900 mb-4 flex items-center gap-1.5">
          Project Pulse Check
          <TooltipHelper content="An overview of your project health and testing status." />
        </h2>
        <div className="text-center text-gray-500 py-8">
          <p>No projects with testing requirements found.</p>
        </div>
      </section>
    );
  }

  const formatDurationSinceCreated = (createdAt: string | null | undefined): string => {
    if (!createdAt) return '';
    const now = new Date();
    const created = new Date(createdAt);
    const months = differenceInMonths(now, created);
    if (months >= 12) {
      const years = Math.floor(months / 12);
      const remainingMonths = months % 12;
      return remainingMonths > 0 ? `${years}y ${remainingMonths}m` : `${years}y`;
    }
    if (months > 0) return `${months}m`;
    const days = differenceInDays(now, created);
    return `${days}d`;
  };

  const getConfidenceLevel = (responseCount: number | null | undefined): { label: string; description: string } => {
    const users = responseCount ?? 0;
    if (users >= 20) return { label: 'Very High', description: `Very High confidence (${users} users tested — 20+ users)` };
    if (users >= 5) return { label: 'Acceptable', description: `Acceptable confidence (${users} users tested — 5-19 users)` };
    return { label: 'Low', description: `Low confidence (${users} users tested — fewer than 5 users)` };
  };

  const StatusBadge: React.FC<{ status: string; projectCreatedAt?: string | null; responseCount?: number | null }> = ({ status, projectCreatedAt, responseCount }) => {
    switch (status) {
      case 'overdue':
        return <Badge variant="destructive" className="inline-flex items-center w-fit">Overdue</Badge>;
      case 'upcoming':
        return <Badge variant="outline" className="flex items-center gap-1 border-orange-500 text-white bg-orange-500">Due Soon</Badge>;
      case 'compliant': {
        const confidence = getConfidenceLevel(responseCount);
        return (
          <TooltipHelper content={confidence.description}>
            <Badge variant="outline" className="flex items-center gap-1 border-green-500 text-white bg-green-600 cursor-pointer">Healthy</Badge>
          </TooltipHelper>
        );
      }
      case 'non_compliant':
        return <Badge variant="outline" className="inline-flex items-center gap-1 border-amber-600 text-white bg-amber-600 whitespace-nowrap w-fit">Below Target</Badge>;
      case 'never_tested': {
        const duration = formatDurationSinceCreated(projectCreatedAt);
        return <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Badge variant="outline" className="inline-flex items-center gap-1 border-purple-500 text-white bg-purple-500 w-fit whitespace-nowrap">Never Tested</Badge>
            {duration && <span className="text-xs text-purple-500 whitespace-nowrap">({duration})</span>}
          </div>;
      }
      default:
        return <Badge variant="secondary">N/A</Badge>;
    }
  };

  const TestTypeBadge: React.FC<{ testType: string }> = ({ testType }) => {
    return <span className="text-sm">{testType === 'system' ? 'System' : 'Prototype'}</span>;
  };

  const allProjectRows = rowsWithDisplayStatus.sort((a, b) => a.projectName.localeCompare(b.projectName));
  const visibleRows = showAllRows ? allProjectRows : allProjectRows.slice(0, 5);
  const hasMoreRows = allProjectRows.length > 5;

  return (
    <section className="mb-8 bg-white rounded-xl p-5">
      <div data-tour="pulse-check-section">
        <div className="sticky top-0 z-20 bg-white pt-1 pb-4 -mx-5 px-5 rounded-t-xl">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-xl font-semibold text-neutral-900 flex items-center gap-1.5">
              Project Pulse Check
              <TooltipHelper content="An overview of your project health and testing status." />
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={selectedProgramme} onValueChange={setSelectedProgramme}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Programme" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Programmes</SelectItem>
                  {programmeOptions.map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {projectOptions.map(([id, name]) => (
                    <SelectItem key={id} value={id}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selectedTestType} onValueChange={(val: 'all' | 'system' | 'prototype') => setSelectedTestType(val)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Test Types</SelectItem>
                  <SelectItem value="system">System Testing</SelectItem>
                  <SelectItem value="prototype">Prototype Testing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <PulseDonutChart
          healthy={healthy}
          actionRequired={actionProjects}
          dueSoon={dueSoonProjects}
          actionSubCategories={actionSubCategories}
          compact
        />
      </div>

      {/* Project Table */}
      <div className="mt-4 flex flex-col">
        <div className="overflow-x-auto">
        <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">Project</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">Programme</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">Test Type</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">Last Tested</div></TableHead>
                <TableHead className="bg-gray-200 min-w-[120px]"><div className="flex items-center font-semibold">Next Due</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">Status</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">{selectedTestType === 'prototype' ? 'Projected SUS' : 'SUS'}</div></TableHead>
                <TableHead className="bg-gray-200"><div className="flex items-center font-semibold">CSAT</div></TableHead>
                <TableHead className="bg-gray-200 min-w-[180px]"><div className="flex items-center font-semibold">Remarks</div></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allProjectRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-6">
                    No projects with testing requirements found.
                  </TableCell>
                </TableRow>
              ) : (
                visibleRows.map((req, index) => {
                  const showRemarks = shouldShowRemarks(req.displayStatus);
                  const remarkData = showRemarks ? getRemarkDataForRow(req.projectId, req.testType, req.displayStatus, req.surveyId) : { remark: '', by: null };
                  const currentRemark = remarkData.remark;
                  const remarkBy = remarkData.by;

                  return (
                    <TableRow key={`${req.projectId}-${req.testType}-${req.surveyId || index}`}>
                      <TableCell>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link to={`/project/${req.projectId}`} className="text-primary hover:underline font-medium">
                            {req.projectName}
                          </Link>
                          {req.supportModality && req.supportModality.length > 0 && (
                            <div className="flex gap-1">
                              {req.supportModality.map((modality, idx) => {
                                const num = getSupportModalityNumber(modality);
                                return (
                                  <TooltipHelper key={idx} content={getSupportModalityTooltip(num)}>
                                    <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                                      {num}
                                    </div>
                                  </TooltipHelper>
                                );
                              })}
                            </div>
                          )}
                          {req.isShared && (
                            <TooltipHelper content="This project has been shared with you for visibility.">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-blue-300 text-blue-700 bg-blue-50 cursor-default">
                                Shared
                              </Badge>
                            </TooltipHelper>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{req.programmeName || '-'}</TableCell>
                      <TableCell className="text-sm"><TestTypeBadge testType={req.testType} /></TableCell>
                      <TableCell className="text-sm">{req.lastTested ? format(new Date(req.lastTested), 'dd MMM yyyy') : 'Never'}</TableCell>
                      <TableCell className="text-sm">{req.nextDueDate || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={req.displayStatus} projectCreatedAt={req.projectCreatedAt} responseCount={req.responseCount} />
                          {req.displayStatus === 'overdue' && req.daysOverdue && (
                            <span className="text-xs text-red-600">({req.daysOverdue}d)</span>
                          )}
                          {req.displayStatus === 'upcoming' && req.daysUntilDue !== undefined && (
                            <span className="text-xs text-orange-600">({req.daysUntilDue}d)</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className={`text-sm ${req.susScore !== null && req.susScore !== undefined && req.susScore < 68 ? 'text-destructive font-semibold' : ''}`}>
                        {req.susScore !== null && req.susScore !== undefined ? req.susScore.toFixed(1) : '-'}
                      </TableCell>
                      <TableCell className={`text-sm ${req.csatScore !== null && req.csatScore !== undefined && req.csatScore < 75 ? 'text-destructive font-semibold' : ''}`}>
                        {req.csatScore !== null && req.csatScore !== undefined ? `${req.csatScore.toFixed(1)}%` : '-'}
                      </TableCell>
                      <TableCell className="min-w-[180px] text-sm">
                        {showRemarks ? (
                          req.displayStatus === 'never_tested' || req.displayStatus === 'overdue' ? (
                            <RemarkDropdown
                              currentReason={currentRemark || null}
                              remarkBy={remarkBy}
                              onSave={async (reason) => { await saveHoldRemark(req.projectId, req.testType, reason, req.surveyId); }}
                              onClear={async () => { await saveHoldRemark(req.projectId, req.testType, '', req.surveyId); }}
                              saving={saving}
                            />
                          ) : (
                            <div className="flex items-start gap-1">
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
                                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0 flex-shrink-0">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-1" align="end">
                                  <div className="flex flex-col">
                                    {currentRemark ? (
                                      <>
                                        <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 whitespace-nowrap"
                                          onClick={() => openRemarkModal(req.projectId, req.testType, req.projectName, req.displayStatus, currentRemark, req.surveyId)}>
                                          Edit remarks
                                        </Button>
                                        <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 text-destructive hover:text-destructive whitespace-nowrap"
                                          onClick={() => clearRemarkForRow(req.projectId, req.testType, req.displayStatus, req.surveyId)}>
                                          Clear remarks
                                        </Button>
                                      </>
                                    ) : (
                                      <Button size="sm" variant="ghost" className="justify-start text-sm h-7 px-2 whitespace-nowrap"
                                        onClick={() => openRemarkModal(req.projectId, req.testType, req.projectName, req.displayStatus, '', req.surveyId)}>
                                        Add remarks
                                      </Button>
                                    )}
                                  </div>
                                </PopoverContent>
                              </Popover>
                            </div>
                          )
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        {hasMoreRows && (
          <div className="flex justify-center mt-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-primary hover:text-primary/80 text-sm font-medium"
              onClick={() => setShowAllRows(prev => !prev)}
            >
              {showAllRows ? `Show Less` : `View More (${allProjectRows.length - 5} more)`}
            </Button>
          </div>
        )}
      </div>

      {/* Remarks Modal */}
      <Dialog open={remarkModalOpen} onOpenChange={(open) => { if (!open) closeRemarkModal(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {remarkModalKey?.remarkType === 'below' ? 'Below Target Remarks' : 'Remarks'}
            </DialogTitle>
            <DialogDescription>
              {remarkModalKey?.projectName} — {remarkModalKey?.testType === 'system' ? 'System' : 'Prototype'} Testing
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              value={remarkModalInput}
              onChange={(e) => setRemarkModalInput(e.target.value)}
              placeholder="Enter remarks..."
              className="min-h-[100px]"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeRemarkModal}>Cancel</Button>
            <Button onClick={saveRemarkFromModal} disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default HomePulseCheck;
