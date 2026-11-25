// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ProjectCard from "@/components/ui/ProjectCard";
import BackButton from "@/components/ui/BackButton";
import { Project } from "@/lib/types";
import { calculateSystemSUS } from "@/utils/calculations/systemSUS";
import { getRoleLabel } from "@/lib/utils/roleLabel";
import { fiscalYears } from "@/lib/data/fiscalYears";
import { Button } from "@/components/ui/button";
import { Share2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import ShareProjectToStaffDialog from "@/components/StaffView/ShareProjectToStaffDialog";

interface StaffMember {
  id: string;
  name: string;
  role: string;
  appointment: string;
  chapter: string;
  staff_type?: string;
}
interface ProjectWithDetails extends Project {
  portfolio_name?: string;
  programme_name?: string;
  project_status?: string;
}
interface StaffMetrics {
  testSessions: number;
  usersEngaged: number;
  systemSUS: number;
  csat: number;
}

const StaffView: React.FC = () => {
  const { staffId } = useParams<{ staffId: string }>();
  const [staffMember, setStaffMember] = useState<StaffMember | null>(null);
  const [projects, setProjects] = useState<ProjectWithDetails[]>([]);
  const [sharedProjects, setSharedProjects] = useState<ProjectWithDetails[]>([]);
  const [portfolios, setPortfolios] = useState<string[]>([]);
  const [staffMetrics, setStaffMetrics] = useState<StaffMetrics>({
    testSessions: 0,
    usersEngaged: 0,
    systemSUS: 0,
    csat: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const { isUXSC, isSuperAdmin } = useAuth();
  const canShare = isUXSC || isSuperAdmin;

  // FY/Quarter filter state
  const [selectedFY, setSelectedFY] = useState<string>(fiscalYears[0]?.id || '');
  const [selectedQuarter, setSelectedQuarter] = useState<string>('all');

  // Store raw data for re-filtering
  const [allSystemSurveys, setAllSystemSurveys] = useState<any[]>([]);
  const [allSystemResponses, setAllSystemResponses] = useState<any[]>([]);

  const selectedFYData = useMemo(() => fiscalYears.find(fy => fy.id === selectedFY), [selectedFY]);

  const quarters = useMemo(() => {
    if (!selectedFYData || !selectedFYData.quarters || selectedFYData.quarters.length === 0) return [];
    return selectedFYData.quarters;
  }, [selectedFYData]);

  useEffect(() => {
    if (staffId) {
      fetchStaffData();
    }
  }, [staffId]);

  // Recalculate metrics when FY/Quarter changes
  useEffect(() => {
    if (allSystemSurveys.length > 0) {
      recalculateMetrics();
    }
  }, [selectedFY, selectedQuarter, allSystemSurveys, allSystemResponses, projects]);

  const getDateRange = () => {
    if (!selectedFYData) return null;
    
    if (selectedQuarter !== 'all') {
      const quarter = selectedFYData.quarters?.find(q => q.id === selectedQuarter);
      if (quarter) {
        return { start: quarter.startDate, end: quarter.endDate };
      }
    }
    return { start: selectedFYData.startDate, end: selectedFYData.endDate };
  };

  const recalculateMetrics = () => {
    const dateRange = getDateRange();
    if (!dateRange) return;

    const startDate = new Date(dateRange.start);
    const endDate = new Date(dateRange.end + 'T23:59:59');

    // Only include surveys from active projects
    const activeProjectIds = new Set(activeProjects.map(p => p.id));

    // Filter surveys by date range and active projects only
    const filteredSurveys = allSystemSurveys.filter(s => {
      const surveyDate = new Date(s.start_date);
      return activeProjectIds.has(s.project_id) && surveyDate >= startDate && surveyDate <= endDate;
    });

    const filteredSurveyIds = new Set(filteredSurveys.map(s => s.id));

    // Filter responses to only those from filtered surveys
    const filteredResponses = allSystemResponses.filter(r => filteredSurveyIds.has(r.survey_id));

    const testSessions = filteredSurveys.length;
    const usersEngaged = filteredResponses.length;
    const systemSUS = calculateSystemSUS(filteredResponses);

    // Calculate CSAT: percentage of users who scored csat >= 5 out of 6
    let csat = 0;
    const responsesWithCsat = filteredResponses.filter(r => {
      const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
      return resp && resp.csat !== undefined;
    });
    if (responsesWithCsat.length > 0) {
      const highCsatUsers = responsesWithCsat.filter(r => {
        const resp = typeof r.responses === 'string' ? JSON.parse(r.responses) : r.responses;
        return parseFloat(resp.csat) >= 5;
      }).length;
      csat = Math.round((highCsatUsers / responsesWithCsat.length) * 1000) / 10;
    }

    setStaffMetrics({ testSessions, usersEngaged, systemSUS, csat });
  };

  const fetchStaffData = async (silent: boolean = false) => {
    try {
      if (!silent) setIsLoading(true);
      setError(null);

      const { data: staffData, error: staffError } = await supabase
        .from('nominal_roll').select('*').eq('id', staffId).single();
      if (staffError) throw staffError;
      setStaffMember(staffData);

      const { data: projectTeamData, error: projectTeamError } = await supabase
        .from('project_team_members').select(`
          project_id,
          projects!inner(
            id, name, chapter_id, is_archived, project_type, project_status,
            portfolio_name, programme_name
          )
        `).eq('team_member_id', staffId);
      if (projectTeamError) throw projectTeamError;

      const projectsWithDetails: ProjectWithDetails[] = (projectTeamData || [])
        .filter(item => item.projects.chapter_id !== 'benchmarks' && !item.projects.chapter_id?.toLowerCase().includes('benchmark'))
        .map(item => ({
          id: item.projects.id,
          name: item.projects.name,
          chapterId: item.projects.chapter_id,
          isArchived: item.projects.is_archived || false,
          project_type: item.projects.project_type as 'digital' | 'non-digital',
          project_status: (item.projects as any).project_status || 'active',
          lastTested: null,
          portfolio_name: item.projects.portfolio_name,
          programme_name: item.projects.programme_name,
          metrics: { sus: [], easeOfUse: [], lookAndFeel: [], userNeeds: [], nps: [], customMetrics: {} }
        }));
      setProjects(projectsWithDetails);

      const uniquePortfolios = [...new Set(
        projectsWithDetails
          .filter(p => !p.isArchived && p.project_status === 'active')
          .map(p => p.portfolio_name)
          .filter(Boolean)
      )] as string[];
      setPortfolios(uniquePortfolios);

      // Fetch shared projects (granted via project_shared_viewers)
      const { data: sharedRows, error: sharedError } = await supabase
        .from('project_shared_viewers')
        .select('project_id')
        .eq('nominal_roll_id', staffId);

      if (sharedError) {
        console.error('Error fetching shared project ids:', sharedError);
      } else {
        const ownedIds = new Set(projectsWithDetails.map(p => p.id));
        const sharedProjectIds = [...new Set((sharedRows || []).map((row: any) => row.project_id).filter(Boolean))]
          .filter(projectId => !ownedIds.has(projectId));

        if (sharedProjectIds.length === 0) {
          setSharedProjects([]);
        } else {
          const { data: sharedProjectsData, error: sharedProjectsError } = await supabase
            .from('projects')
            .select('id, name, chapter_id, is_archived, project_type, project_status, portfolio_name, programme_name')
            .in('id', sharedProjectIds);

          if (sharedProjectsError) {
            console.error('Error fetching shared projects:', sharedProjectsError);
            setSharedProjects([]);
          } else {
            const sharedDetails: ProjectWithDetails[] = (sharedProjectsData || [])
              .filter((project: any) => project.chapter_id !== 'benchmarks' && !project.chapter_id?.toLowerCase().includes('benchmark'))
              .map((project: any) => ({
                id: project.id,
                name: project.name,
                chapterId: project.chapter_id,
                isArchived: project.is_archived || false,
                project_type: project.project_type as 'digital' | 'non-digital',
                project_status: project.project_status || 'active',
                lastTested: null,
                portfolio_name: project.portfolio_name,
                programme_name: project.programme_name,
                metrics: { sus: [], easeOfUse: [], lookAndFeel: [], userNeeds: [], nps: [], customMetrics: {} }
              }))
              .sort((a, b) => a.name.localeCompare(b.name));

            setSharedProjects(sharedDetails);
          }
        }
      }

      await fetchAllSurveyData(projectsWithDetails);
    } catch (err) {
      console.error('Error fetching staff data:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  const fetchAllSurveyData = async (projects: ProjectWithDetails[]) => {
    try {
      const projectIds = projects.map(p => p.id);
      if (projectIds.length === 0) return;

      const { data: systemSurveys, error: surveyError } = await supabase
        .from('surveys').select('id, project_id, start_date')
        .in('project_id', projectIds).eq('testing_type', 'system');
      if (surveyError) throw surveyError;
      if (!systemSurveys || systemSurveys.length === 0) return;

      setAllSystemSurveys(systemSurveys);

      const surveyIds = systemSurveys.map(s => s.id);
      const { data: systemResponses, error: responseError } = await supabase
        .from('survey_responses').select('*').in('survey_id', surveyIds);
      if (responseError) throw responseError;
      if (!systemResponses || systemResponses.length === 0) return;

      setAllSystemResponses(systemResponses);
    } catch (error) {
      console.error('Error fetching survey data:', error);
    }
  };

  const groupProjectsByProgramme = (projects: ProjectWithDetails[]) => {
    const grouped: Record<string, ProjectWithDetails[]> = {};
    projects.forEach(project => {
      const programmeKey = project.programme_name || 'No Programme';
      if (!grouped[programmeKey]) grouped[programmeKey] = [];
      grouped[programmeKey].push(project);
    });
    Object.keys(grouped).forEach(key => {
      grouped[key].sort((a, b) => a.name.localeCompare(b.name));
    });
    return grouped;
  };

  const activeProjects = projects.filter(p => !p.isArchived && p.project_status === 'active');
  const onHoldProjects = projects.filter(p => !p.isArchived && p.project_status === 'on_hold');
  const archivedProjects = projects.filter(p => p.isArchived);
  const activeProjectsByProgramme = groupProjectsByProgramme(activeProjects);
  const onHoldProjectsByProgramme = groupProjectsByProgramme(onHoldProjects);
  const archivedProjectsByProgramme = groupProjectsByProgramme(archivedProjects);

  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8"></div>
          <div className="space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-32 bg-gray-200 rounded"></div>)}
          </div>
        </div>
      </div>
    );
  }

  if (error || !staffMember) {
    return (
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center py-10">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Staff Member Not Found</h2>
          <p className="text-gray-600 mb-6">
            {error || "The staff member you're looking for doesn't exist or has been removed."}
          </p>
          <BackButton variant="outline" />
        </div>
      </div>
    );
  }

  const renderProgrammeAccordion = (programmeName: string, projects: ProjectWithDetails[], isArchived = false) => {
    const dateRange = getDateRange();
    return (
      <AccordionItem key={programmeName} value={programmeName}>
        <AccordionTrigger className="font-semibold text-gray-500 text-lg">
          {programmeName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
        </AccordionTrigger>
        <AccordionContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
            {projects.map(project => (
              <ProjectCard 
                key={project.id} 
                project={project} 
                filterStartDate={dateRange?.start}
                filterEndDate={dateRange?.end}
              />
            ))}
          </div>
        </AccordionContent>
      </AccordionItem>
    );
  };

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-6">
        <BackButton className="mb-4" />
        <h1 className="font-semibold text-gray-900 mb-2 text-2xl">{staffMember.name}</h1>
        <div className="space-y-1 text-gray-600">
          <p className="text-sm"><span className="font-medium">Appointment:</span> {getRoleLabel(staffMember.appointment, staffMember.staff_type, staffMember.appointment)}</p>
          <p className="text-sm"><span className="font-medium">Chapter:</span> {staffMember.chapter}</p>
          {portfolios.length > 0 && <p className="text-sm"><span className="font-medium">Portfolio(s):</span> {portfolios.join(', ')}</p>}
        </div>
      </div>

      {/* Filters row with Share button on the right */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-3">
          <div className="w-36">
            <label className="block text-xs font-medium text-gray-500 mb-1">Financial Year</label>
            <Select value={selectedFY} onValueChange={(val) => { setSelectedFY(val); setSelectedQuarter('all'); }}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {fiscalYears.map(fy => (
                  <SelectItem key={fy.id} value={fy.id}>{fy.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {quarters.length > 0 && (
            <div className="w-40">
              <label className="block text-xs font-medium text-gray-500 mb-1">Quarter</label>
              <Select value={selectedQuarter} onValueChange={setSelectedQuarter}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="all">All Quarters</SelectItem>
                  {quarters.map(q => (
                    <SelectItem key={q.id} value={q.id}>{q.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        {canShare && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShareDialogOpen(true)}
            className="shrink-0 border-0 bg-transparent text-blue-700 hover:bg-transparent hover:text-blue-900 px-2"
          >
            <Share2 className="mr-2 h-4 w-4" />
            Share a project
          </Button>
        )}
      </div>

      {canShare && (
        <ShareProjectToStaffDialog
          staffId={staffId!}
          staffName={staffMember.name}
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          onChange={() => fetchStaffData(true)}
        />
      )}

      {projects.length === 0 && sharedProjects.length === 0 ? (
        <div className="bg-white border border-gray-200 p-8 text-center rounded-lg">
          <p className="text-neutral-600 mb-4">No projects assigned to this team member yet.</p>
        </div>
      ) : (
        <>
          {Object.keys(activeProjectsByProgramme).length > 0 && (
            <div className="mb-12">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-neutral-900 text-left">
                  Active Projects ({activeProjects.length})
                </h2>
              </div>

              {/* System Testing Metrics Summary */}
              <div className="mb-8">
                <div className="bg-white border border-gray-200 rounded-lg p-5 flex">
                  <div className="flex-1 text-center">
                    <h3 className="text-2xl font-bold text-gray-500 text-left">
                      {staffMetrics.testSessions}
                    </h3>
                    <p className="text-sm text-gray-500 text-left">System Test Sessions</p>
                  </div>

                  <div className="w-px bg-gray-200 mx-4"></div>

                  <div className="flex-1 text-center">
                    <h3 className="text-2xl font-bold text-gray-500 text-left">
                      {staffMetrics.usersEngaged}
                    </h3>
                    <p className="text-sm text-gray-500 text-left">Users Engaged</p>
                  </div>

                  <div className="w-px bg-gray-200 mx-4"></div>

                  <div className="flex-1 text-center">
                    <h3 className="text-2xl font-bold text-gray-500 text-left">
                      {staffMetrics.systemSUS > 0 ? staffMetrics.systemSUS.toFixed(1) : '0.0'}
                    </h3>
                    <p className="text-sm text-gray-500 text-left">Average SUS</p>
                  </div>

                  <div className="w-px bg-gray-200 mx-4"></div>

                  <div className="flex-1 text-center">
                    <h3 className="text-2xl font-bold text-gray-500 text-left">
                      {staffMetrics.csat > 0 ? `${staffMetrics.csat.toFixed(1)}%` : '0.0%'}
                    </h3>
                    <p className="text-sm text-gray-500 text-left">CSAT</p>
                  </div>
                </div>
              </div>

              <Accordion type="multiple" className="space-y-4">
                {Object.entries(activeProjectsByProgramme).sort(([a], [b]) => {
                  if (a === 'No Programme') return 1;
                  if (b === 'No Programme') return -1;
                  return a.localeCompare(b);
                }).map(([programmeName, projects]) => renderProgrammeAccordion(programmeName, projects))}
              </Accordion>
            </div>
          )}

          {Object.keys(onHoldProjectsByProgramme).length > 0 && (
            <div className="mb-12">
              <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
                On Hold Projects ({onHoldProjects.length})
              </h2>
              <Accordion type="multiple" className="space-y-4">
                {Object.entries(onHoldProjectsByProgramme).sort(([a], [b]) => {
                  if (a === 'No Programme') return 1;
                  if (b === 'No Programme') return -1;
                  return a.localeCompare(b);
                }).map(([programmeName, projects]) => renderProgrammeAccordion(programmeName, projects))}
              </Accordion>
            </div>
          )}

          <div className="mb-12">
            <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
              Shared Projects ({sharedProjects.length})
            </h2>
            {sharedProjects.length === 0 ? (
              <div className="bg-white border border-gray-200 p-6 rounded-lg">
                <p className="text-neutral-600 text-sm">No shared projects for this staff member.</p>
              </div>
            ) : (() => {
              const dateRange = getDateRange();
              const sharedByProgramme = groupProjectsByProgramme(sharedProjects);
              return (
                <Accordion type="multiple" className="space-y-4">
                  {Object.entries(sharedByProgramme).sort(([a], [b]) => {
                    if (a === 'No Programme') return 1;
                    if (b === 'No Programme') return -1;
                    return a.localeCompare(b);
                  }).map(([programmeName, projects]) => (
                    <AccordionItem key={`shared-${programmeName}`} value={`shared-${programmeName}`}>
                      <AccordionTrigger className="font-semibold text-gray-500 text-lg">
                        {programmeName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                          {projects.map(project => (
                            <ProjectCard
                              key={project.id}
                              project={project}
                              filterStartDate={dateRange?.start}
                              filterEndDate={dateRange?.end}
                            />
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              );
            })()}
          </div>

          {Object.keys(archivedProjectsByProgramme).length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
                Archived Projects ({archivedProjects.length})
              </h2>
              <Accordion type="multiple" className="space-y-4">
                {Object.entries(archivedProjectsByProgramme).sort(([a], [b]) => {
                  if (a === 'No Programme') return 1;
                  if (b === 'No Programme') return -1;
                  return a.localeCompare(b);
                }).map(([programmeName, projects]) => renderProgrammeAccordion(programmeName, projects, true))}
              </Accordion>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default StaffView;
