// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getMemberDisplayName } from "@/lib/utils/roleLabel";
import { ArrowUpRight, Pencil, MoreVertical, Share2, Bookmark } from "lucide-react";
import TooltipHelper from "@/components/ui/TooltipHelper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Project, Chapter } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import EditProjectModal from "@/components/ManageDatabase/EditProjectModal";
import ShareProjectDialog from "@/components/ProjectDetails/ShareProjectDialog";
import { useWatchlist } from "@/hooks/useWatchlist";
import { BookmarkPlus, BookmarkMinus } from "lucide-react";

const getSupportModalityNumber = (modality: string): number => {
  if (modality.includes('Strategic')) return 1;
  if (modality.includes('High')) return 2;
  if (modality.includes('Medium')) return 3;
  if (modality.includes('Low') && !modality.includes('Very')) return 4;
  if (modality.includes('Very Low')) return 5;
  return 3;
};

const getSupportModalityDescription = (number: number): React.ReactNode => {
  const levels: Record<number, { title: string; bullets: string[]; proto: string; system: string }> = {
    1: { title: "Strategic (Design Innovation)", bullets: ["projects in pre-AOR phase", "end-to-end experience transformation"], proto: "N.A.", system: "N.A." },
    2: { title: "High (Dedicated UX Support)", bullets: ["first-of-its-kind and/or strategic projects", "bespoke development"], proto: "once every 2 months", system: "yearly" },
    3: { title: "Medium (Design Management)", bullets: ["important projects with established patterns", "bespoke development"], proto: "once every 2 months", system: "yearly" },
    4: { title: "Low (User Interface QA)", bullets: ["exploratory development", "COTS (skinning)"], proto: "half-yearly", system: "yearly" },
    5: { title: "Very Low (Ad-hoc Support)", bullets: ["O&S (low/no UX change)", "SaaS (product evaluation)"], proto: "N.A.", system: "yearly" },
  };
  const level = levels[number];
  if (!level) return null;
  return (
    <div className="space-y-1">
      <p className="font-semibold">{level.title}</p>
      <div className="space-y-0.5 text-xs">
        {level.bullets.map((b, i) => <p key={i}>• {b}</p>)}
        <p className="underline mt-5 pt-2">Recommended min. test frequency:</p>
        <p className="pl-2">- Prototype Test: {level.proto}</p>
        <p className="pl-2">- System Test: {level.system}</p>
      </div>
    </div>
  );
};

interface TeamMember {
  id: string;
  name: string;
  role: string;
  staff_type?: string;
  appointment?: string;
}
interface ProjectHeaderProps {
  project: Project;
  chapter: Chapter | null;
  formatDate: (dateString: string | null) => string;
  totalTests: number;
  totalUsers: number;
  navigate: any;
  onProjectUpdated?: () => void;
}
const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  project,
  chapter,
  formatDate,
  totalTests: initialTotalTests,
  totalUsers: initialTotalUsers,
  navigate,
  onProjectUpdated
}) => {
  const { canEdit, isMC, isUXSC, isSuperAdmin } = useAuth();
  const { isInWatchlist, toggleWatchlist } = useWatchlist();
  // Edit/Share only for UXSC or SuperAdmin (not MC, not regular users)
  const canManageProject = (isUXSC || isSuperAdmin) && !isMC && canEdit;
  const [totalTests, setTotalTests] = useState(initialTotalTests);
  const [totalUsers, setTotalUsers] = useState(initialTotalUsers);
  const [lastTestDate, setLastTestDate] = useState<string | null>(project.lastTested);
  const [isLoading, setIsLoading] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [vendorUxTeamSize, setVendorUxTeamSize] = useState<number>(0);
  const [programmeName, setProgrammeName] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
  const [dbProject, setDbProject] = useState<any>(null);
  useEffect(() => {
    const fetchProjectData = async () => {
      if (!project.id) return;
      setIsLoading(true);
      try {
        // Fetch team members
        const {
          data: teamMembersData,
          error: teamError
        } = await supabase.from('project_team_members').select(`
            nominal_roll!inner (
              id,
              name,
              role,
              staff_type,
              appointment,
              is_archived
            )
          `).eq('project_id', project.id).eq('nominal_roll.is_archived', false);
        if (teamError) throw teamError;
        if (teamMembersData) {
          const members = teamMembersData.map(ptm => ptm.nominal_roll).filter(Boolean).sort((a, b) => {
            // Sort UXA roles first, then alphabetically by name
            if (a.role === 'UXA' && b.role !== 'UXA') return -1;
            if (b.role === 'UXA' && a.role !== 'UXA') return 1;
            return a.name.localeCompare(b.name);
          });
          setTeamMembers(members);
        }

        // Fetch vendor UX team size
        const {
          data: vendorData,
          error: vendorError
        } = await supabase.from('vendor_ux_team').select('vendor_ux_team_size').eq('project_id', project.id).single();
        if (!vendorError && vendorData) {
          setVendorUxTeamSize(vendorData.vendor_ux_team_size || 0);
        }

        // Fetch full project data for edit modal and programme name
        const {
          data: projectData,
          error: projectError
        } = await supabase.from('projects').select('*').eq('id', project.id).single();
        if (!projectError && projectData) {
          setProgrammeName(projectData.programme_name);
          setDbProject(projectData);
        }
        if (project.project_type === 'non-digital') {
          // For non-digital projects, sum up scorecard data
          const {
            data: scorecards,
            error: scorecardsError
          } = await supabase.from('scorecards').select('test_sessions, users_engaged, last_tested').eq('project_id', project.id);
          if (scorecardsError) throw scorecardsError;
          if (scorecards && scorecards.length > 0) {
            const totalTestSessions = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.test_sessions || 0);
            }, 0);
            const totalUsersEngaged = scorecards.reduce((sum, scorecard) => {
              return sum + (scorecard.users_engaged || 0);
            }, 0);
            const mostRecentDate = scorecards.reduce((latest, scorecard) => {
              if (!scorecard.last_tested) return latest;
              if (!latest) return scorecard.last_tested;
              return new Date(scorecard.last_tested) > new Date(latest) ? scorecard.last_tested : latest;
            }, null as string | null);
            setTotalTests(totalTestSessions);
            setTotalUsers(totalUsersEngaged);
            setLastTestDate(mostRecentDate);
          }
        } else {
          // For digital projects, use the same logic as project card
          // Get surveys and find the most recent end_date
          const {
            data: surveys,
            error: surveysError
          } = await supabase.from('surveys').select('id, end_date').eq('project_id', project.id).order('end_date', {
            ascending: false
          });
          if (surveysError) throw surveysError;
          if (surveys && surveys.length > 0) {
            // Use the most recent survey end_date as the last tested date
            setLastTestDate(surveys[0].end_date);
            setTotalTests(surveys.length);

            // Count total users from all survey responses
            let userCount = 0;
            for (const survey of surveys) {
              const {
                count,
                error: countError
              } = await supabase.from('survey_responses').select('id', {
                count: 'exact',
                head: true
              }).eq('survey_id', survey.id);
              if (countError) throw countError;
              userCount += count || 0;
            }
            setTotalUsers(userCount);
          }
        }
      } catch (error) {
        console.error("Error fetching project data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProjectData();
  }, [project.id, project.project_type]);
  const formattedLastTested = formatDate(lastTestDate);
  const isDigitalProject = project.project_type !== 'non-digital';

  // Format team members display
  const formatTeamMembers = () => {
    if (teamMembers.length === 0) return "No team members assigned";
    return teamMembers.map(member => 
      getMemberDisplayName(member.name, member.role, member.staff_type, member.appointment)
    ).join(", ");
  };
  return <div className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
      <div className="flex flex-wrap justify-between">
        <div className="flex-1">
          <div className="flex items-center flex-wrap gap-y-1 mb-2">
            <h1 className="text-2xl font-bold text-neutral-900">{project.name}</h1>
            {dbProject?.support_modality && dbProject.support_modality.length > 0 && dbProject.support_modality.map((modality: string, index: number) => {
              const modalityNumber = getSupportModalityNumber(modality);
              const modalityInfo = getSupportModalityDescription(modalityNumber);
              return (
                <TooltipHelper
                  key={index}
                  content={modalityInfo}
                >
                  <div className="ml-1 flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                    {modalityNumber}
                  </div>
                </TooltipHelper>
              );
            })}
            {programmeName && <Badge variant="outline" className="ml-3 text-black bg-orange-100 border-orange-100 ">
                {programmeName}
              </Badge>}
            <Badge variant={isDigitalProject ? "default" : "outline"} className="ml-2 text-grey-500 border-slate-200 bg-slate-200">
              {isDigitalProject ? "Digital" : "Non-digital"}
            </Badge>
            {dbProject?.project_status === 'on_hold' && <Badge className="ml-2 bg-gray-200 text-gray-700 border-gray-200 rounded-full text-xs">On Hold</Badge>}
            {(dbProject?.project_status === 'archived' || project.isArchived) && <Badge className="ml-2 bg-amber-100 text-amber-800 border-amber-100 rounded-full text-xs">Archived</Badge>}
            {dbProject?.project_status === 'active' && <Badge className="ml-2 bg-green-100 text-green-800 border-green-100 rounded-full text-xs">Active</Badge>}
           </div>
          <p className="text-neutral-600 mb-2 text-sm">
            {chapter?.name} {isLoading ? "Loading..." : `${totalTests} test sessions • ${totalUsers} users engaged`} • Last tested: {formattedLastTested}
          </p>
          <div className="flex flex-wrap items-center gap-4 text-neutral-600 text-sm">
            <span>
              <span className="font-medium">UX Team:</span> {formatTeamMembers()}
            </span>
            {vendorUxTeamSize > 0 && <span>
                • <span className="font-medium">Vendor UX Team Size:</span> {vendorUxTeamSize}
              </span>}
          </div>
        </div>
        {(canManageProject || isMC || isUXSC) && (
          <div className="flex items-start gap-1 ml-4 shrink-0">
            {(isMC || isUXSC) && (
              <TooltipHelper content={isInWatchlist(project.id) ? 'Remove from Watchlist' : 'Add to Project Watchlist'}>
                <button
                  type="button"
                  className="inline-flex items-center justify-center h-8 w-8 rounded hover:bg-neutral-100"
                  aria-label="Toggle watchlist"
                  onClick={() => toggleWatchlist(project.id)}
                >
                  <Bookmark
                    className={`h-4 w-4 ${isInWatchlist(project.id) ? 'fill-primary text-primary' : 'text-muted-foreground'}`}
                  />
                </button>
              </TooltipHelper>
            )}
            {canManageProject && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-neutral-100" aria-label="Project actions">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-white">
                  <DropdownMenuItem onClick={() => setIsEditModalOpen(true)}>
                    <Pencil className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsShareDialogOpen(true)}>
                    <Share2 className="h-4 w-4 mr-2" />
                    Share with team member
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>

      <ShareProjectDialog
        projectId={project.id}
        open={isShareDialogOpen}
        onOpenChange={setIsShareDialogOpen}
      />

      <EditProjectModal
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        onProjectUpdated={() => {
          // Re-fetch project data
          setIsEditModalOpen(false);
          onProjectUpdated?.();
          // Re-run the fetchProjectData effect
          window.location.reload();
        }}
        project={dbProject}
      />
    </div>;
};
export default ProjectHeader;