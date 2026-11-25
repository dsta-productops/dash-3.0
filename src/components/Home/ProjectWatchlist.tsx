// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BookmarkToggle from '@/components/Watchlist/BookmarkToggle';
import CustomButton from '@/components/ui/CustomButton';
import { supabase } from '@/integrations/supabase/client';
import { useWatchlist } from '@/hooks/useWatchlist';
import TooltipHelper from '@/components/ui/TooltipHelper';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { addMonths, differenceInDays } from 'date-fns';
import { getSupportModalityNumber, getSupportModalityTooltip } from '@/lib/utils/supportModality';

const FREQ: Record<string, { prototype: number | null; system: number | null }> = {
  'Strategic (Design Innovation)': { prototype: null, system: null },
  'High (Dedicated UX Support)': { prototype: 2, system: 12 },
  'Medium (Design Management)': { prototype: 2, system: 12 },
  'Low (User Interface QA)': { prototype: 6, system: 12 },
  'Very Low (Ad-hoc Support)': { prototype: null, system: 12 },
};

const calcStatus = (
  lastTested: string | null,
  modalities: string[] | null,
  testType: 'prototype' | 'system' | null
): 'overdue' | 'upcoming' | 'compliant' | 'na' | 'never_tested' => {
  if (!testType || !modalities || modalities.length === 0) return 'na';
  const freqs = modalities.map((m) => FREQ[m]?.[testType]).filter((f) => f != null) as number[];
  if (freqs.length === 0) return 'na';
  if (!lastTested) return 'never_tested';
  const due = addMonths(new Date(lastTested), Math.min(...freqs));
  const days = differenceInDays(due, new Date());
  if (days < 0) return 'overdue';
  if (days <= 30) return 'upcoming';
  return 'compliant';
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  switch (status) {
    case 'overdue':
      return <Badge variant="destructive" className="inline-flex items-center w-fit">Overdue</Badge>;
    case 'upcoming':
      return <Badge variant="outline" className="inline-flex items-center gap-1 border-orange-500 text-white bg-orange-500 w-fit">Due Soon</Badge>;
    case 'compliant':
      return <Badge variant="outline" className="inline-flex items-center gap-1 border-green-500 text-white bg-green-600 w-fit">Compliant</Badge>;
    case 'never_tested':
      return <Badge variant="outline" className="inline-flex items-center gap-1 border-purple-500 text-white bg-purple-500 w-fit whitespace-nowrap">Never Tested</Badge>;
    default:
      return <Badge variant="secondary">N/A</Badge>;
  }
};

interface WatchlistRow {
  surveyId: string;
  projectId: string;
  projectName: string;
  chapter_name?: string | null;
  programme_name?: string | null;
  support_modality?: string[] | null;
  last_tested?: string | null;
  test_type?: string | null;
  sus?: number | null;
  csat?: number | null;
  users?: number;
  status?: string;
}

const getConfidence = (users: number): { label: string; description: string } => {
  if (users >= 20) return { label: 'Very High', description: `Very High confidence (${users} users tested — 20+ users)` };
  if (users >= 5) return { label: 'Acceptable', description: `Acceptable confidence (${users} users tested — 5-19 users)` };
  return { label: 'Low', description: `Low confidence (${users} users tested — fewer than 5 users)` };
};

const ProjectWatchlist: React.FC = () => {
  const { watchlist } = useWatchlist();
  const [rows, setRows] = useState<WatchlistRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (watchlist.length === 0) {
        setRows([]);
        return;
      }
      setLoading(true);

      const { data: projectRows } = await supabase
        .from('projects')
        .select('id, name, chapter_id, programme_name, project_status, project_type, is_archived, support_modality')
        .in('id', watchlist);

      const chapterIds = [...new Set((projectRows || []).map((p) => p.chapter_id).filter(Boolean))];
      const { data: chapters } = await supabase
        .from('chapters')
        .select('id, name')
        .in('id', chapterIds.length ? chapterIds : ['__none__']);
      const chapterMap = Object.fromEntries((chapters || []).map((c) => [c.id, c.name]));
      const projectMap = Object.fromEntries((projectRows || []).map((p) => [p.id, p]));

      const { data: surveys } = await supabase
        .from('surveys')
        .select('id, project_id, end_date, testing_type')
        .in('project_id', watchlist)
        .order('end_date', { ascending: false });

      const allSurveyIds = (surveys || []).map((s) => s.id);
      const { data: metrics } = await supabase
        .from('survey_metrics')
        .select('survey_id, "SUS", "Projected SUS", csat, response_count')
        .in('survey_id', allSurveyIds.length ? allSurveyIds : ['00000000-0000-0000-0000-000000000000']);
      const metricsBySurvey = Object.fromEntries((metrics || []).map((m) => [m.survey_id, m]));

      const built: WatchlistRow[] = [];
      (surveys || []).forEach((s) => {
        const p = projectMap[s.project_id];
        if (!p) return;
        const m = metricsBySurvey[s.id];
        const rc = m?.response_count || 0;
        if (rc <= 0) return; // skip empty surveys
        const testType = (s.testing_type as 'system' | 'prototype') || null;
        const susVal = testType === 'system' ? m?.['SUS'] : m?.['Projected SUS'];
        built.push({
          surveyId: s.id,
          projectId: p.id,
          projectName: p.name,
          chapter_name: chapterMap[p.chapter_id] || null,
          programme_name: p.programme_name,
          support_modality: p.support_modality || null,
          last_tested: s.end_date,
          test_type: testType,
          sus: susVal != null ? Number(susVal) : null,
          csat: m?.csat != null ? Number(m.csat) : null,
          users: rc,
          status: calcStatus(s.end_date, p.support_modality, testType),
        });
      });

      // Add never-tested rows for bookmarked projects per applicable test type
      const existingByProjectType = new Set(built.map((r) => `${r.projectId}|${r.test_type}`));
      (projectRows || []).forEach((p) => {
        const modalities = p.support_modality || [];
        const applicableTypes: ('prototype' | 'system')[] = [];
        (['prototype', 'system'] as const).forEach((tt) => {
          const freqs = modalities.map((m) => FREQ[m]?.[tt]).filter((f) => f != null);
          if (freqs.length > 0) applicableTypes.push(tt);
        });
        const typesToAdd = applicableTypes.length > 0 ? applicableTypes : [null];
        typesToAdd.forEach((tt) => {
          if (existingByProjectType.has(`${p.id}|${tt}`)) return;
          built.push({
            surveyId: `never-${p.id}-${tt || 'na'}`,
            projectId: p.id,
            projectName: p.name,
            chapter_name: chapterMap[p.chapter_id] || null,
            programme_name: p.programme_name,
            support_modality: p.support_modality || null,
            last_tested: null,
            test_type: tt,
            sus: null,
            csat: null,
            users: 0,
            status: tt ? 'never_tested' : 'na',
          });
        });
      });

      // Sort by watchlist order, then by date desc
      built.sort((a, b) => {
        const oa = watchlist.indexOf(a.projectId);
        const ob = watchlist.indexOf(b.projectId);
        if (oa !== ob) return oa - ob;
        return new Date(b.last_tested || 0).getTime() - new Date(a.last_tested || 0).getTime();
      });

      setRows(built);
      setLoading(false);
    };
    load();
  }, [watchlist]);

  const projectCount = new Set(rows.map((r) => r.projectId)).size;

  return (
    <section className="mb-8 bg-white rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-semibold text-neutral-900">Project Watchlist</h2>
        <span className="text-sm text-neutral-500">
          ({projectCount} {projectCount === 1 ? 'project' : 'projects'})
        </span>
      </div>

      {watchlist.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-sm text-neutral-500 mb-4">
            You haven't added any projects to your watchlist yet.
          </p>
          <Link to="/pulse-check">
            <CustomButton variant="primary" size="sm">
              Go to Pulse Check
            </CustomButton>
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-neutral-500 py-6 text-center">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-neutral-500 py-6 text-center">No test sessions match the selected filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-gray-200 font-semibold">Project</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Chapter</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Programme</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Support Modalities</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Test Type</TableHead>
                <TableHead className="bg-gray-200 font-semibold text-right">SUS</TableHead>
                <TableHead className="bg-gray-200 font-semibold text-right">CSAT</TableHead>
                <TableHead className="bg-gray-200 font-semibold text-right">Users</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Confidence</TableHead>
                <TableHead className="bg-gray-200 font-semibold">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.surveyId}>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <BookmarkToggle projectId={r.projectId} />
                      <Link
                        to={`/project/${r.projectId}`}
                        className="text-primary hover:underline font-medium"
                      >
                        {r.projectName}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{r.chapter_name || '-'}</TableCell>
                  <TableCell className="text-sm">{r.programme_name || '-'}</TableCell>
                  <TableCell className="text-sm">
                    {r.support_modality && r.support_modality.length > 0 ? (
                      <div className="flex gap-1">
                        {r.support_modality.map((modality, idx) => {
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
                    ) : '-'}
                  </TableCell>
                  <TableCell className="text-sm capitalize">
                    {r.test_type === 'system' ? 'System' : r.test_type === 'prototype' ? 'Prototype' : '-'}
                  </TableCell>
                  <TableCell className="text-sm text-right">
                    {r.sus != null ? r.sus.toFixed(1) : '-'}
                  </TableCell>
                  <TableCell className="text-sm text-right">
                    {r.csat != null ? `${r.csat.toFixed(1)}%` : '-'}
                  </TableCell>
                  <TableCell className="text-sm text-right">{r.users ? r.users : '-'}</TableCell>
                  <TableCell className="text-sm">
                    {r.users ? (() => {
                      const c = getConfidence(r.users);
                      return (
                        <TooltipHelper content={c.description}>
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-0">
                            {c.label}
                          </Badge>
                        </TooltipHelper>
                      );
                    })() : '-'}
                  </TableCell>
                  <TableCell className="text-sm">
                    <StatusBadge status={r.status || 'na'} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
};

export default ProjectWatchlist;
