// @ts-nocheck
import React, { useState, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart2, Home, LayoutGrid, ClipboardList, HeartPulse, Database,
  Plus, ChevronDown, FileText, FolderOpen, Building2, Users, HelpCircle, Bell,
  MessageSquarePlus, LogOut, BookOpen, ClipboardCheck, Mail, Briefcase, MessageSquare, Activity, Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem,
  SidebarRail, SidebarSeparator, useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface ChapterData { id: string; name: string; }

export function AppSidebar() {
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { isSuperAdmin, isUXSC, supabaseUser, logout } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;

  const [chapters, setChapters] = useState<ChapterData[]>([]);
  const [chaptersOpen, setChaptersOpen] = useState(
    location.pathname.includes("/chapter/")
  );
  const dbPaths = ["/manage-database", "/surveys", "/test-results", "/question-bank", "/manage-database/projects", "/manage-database/chapters", "/manage-database/nominal-roll"];
  const [dbOpen, setDbOpen] = useState(
    dbPaths.some(p => location.pathname.includes(p))
  );
  const [myProjectsOpen, setMyProjectsOpen] = useState(
    location.pathname.includes("/project/")
  );
  const [userTaggedProjects, setUserTaggedProjects] = useState<{ id: string; name: string }[]>([]);
  const [userChapterIds, setUserChapterIds] = useState<Set<string>>(new Set());

  const dbSubItems = useMemo(() => {
    const items: { label: string; value: string; route: string; icon: any }[] = [];
    items.push(
      { label: "Projects", value: "projects", route: "/manage-database/projects", icon: FolderOpen },
      { label: "Chapters", value: "chapters", route: "/manage-database/chapters", icon: Building2 },
      { label: "Nominal Roll", value: "nominal-roll", route: "/manage-database/nominal-roll", icon: Users },
      { label: "Surveys", value: "surveys", route: "/surveys", icon: ClipboardList },
      { label: "Test Results", value: "test-results", route: "/test-results", icon: ClipboardCheck },
      { label: "Question Bank", value: "question-bank", route: "/question-bank", icon: BookOpen },
    );
    if (isSuperAdmin) {
      items.push({ label: "Notifications", value: "notifications", route: "/manage-database?tab=notifications", icon: Bell });
      items.push({ label: "Email Domains", value: "email-domains", route: "/manage-database?tab=email-domains", icon: Mail });
    }
    return items;
  }, [isSuperAdmin]);

  useEffect(() => {
    const fetchChapters = async () => {
      const { data } = await supabase.from("chapters").select("id, name").order("name");
      if (data) setChapters(data);
    };
    fetchChapters();
  }, []);

  // Fetch tagged projects for regular/DSTA users
  useEffect(() => {
    const fetchTaggedProjects = async () => {
      if (!isRegularOrDsta || !supabaseUser?.id) {
        setUserTaggedProjects([]);
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("work_email, display_name")
        .eq("id", supabaseUser.id)
        .maybeSingle();

      const teamProjectIdSet = new Set<string>();
      
      // Use both login email and work_email to find nominal roll entries
      const emailsToCheck: string[] = [];
      if (supabaseUser.email) emailsToCheck.push(supabaseUser.email);
      if (profile?.work_email) emailsToCheck.push(profile.work_email);
      
      // Strategy 1: Match by email
      if (emailsToCheck.length > 0) {
        const { data: nominalData } = await supabase
          .from("nominal_roll")
          .select("id")
          .in("email_address", emailsToCheck);
        if (nominalData && nominalData.length > 0) {
          const nominalIds = nominalData.map((n: any) => n.id);
          const { data: teamData } = await supabase
            .from("project_team_members")
            .select("project_id")
            .in("team_member_id", nominalIds);
          teamData?.forEach((t: any) => teamProjectIdSet.add(t.project_id));
        }
      }

      // Strategy 2: Also match by display_name (covers nominal roll entries without email)
      if (profile?.display_name) {
        const { data: nominalByName } = await supabase
          .from("nominal_roll")
          .select("id")
          .eq("name", profile.display_name);
        if (nominalByName && nominalByName.length > 0) {
          const nominalIds = nominalByName.map((n: any) => n.id);
          const { data: teamData } = await supabase
            .from("project_team_members")
            .select("project_id")
            .in("team_member_id", nominalIds);
          teamData?.forEach((t: any) => teamProjectIdSet.add(t.project_id));
        }
      }

      const teamProjectIds = Array.from(teamProjectIdSet);

      if (teamProjectIds.length === 0) {
        setUserTaggedProjects([]);
        return;
      }
      const { data: projectsData } = await supabase
        .from("projects")
        .select("id, name, chapter_id")
        .in("id", teamProjectIds)
        .eq("is_archived", false)
        .order("name");
      setUserTaggedProjects(projectsData || []);
      // Extract unique chapter IDs from tagged projects
      const chapterIdSet = new Set<string>();
      (projectsData || []).forEach((p: any) => {
        if (p.chapter_id) chapterIdSet.add(p.chapter_id);
      });
      setUserChapterIds(chapterIdSet);
    };
    fetchTaggedProjects();
  }, [isRegularOrDsta, supabaseUser?.id]);

  const isActive = (path: string) => location.pathname === path;
  const isChapterActive = location.pathname.includes("/chapter/");

  const sortedChapters = useMemo(() => {
    return [...chapters]
      .filter(ch => !ch.name.toLowerCase().includes("benchmark"))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [chapters]);

  // For regular/DSTA users, only show chapters their projects belong to
  const filteredChaptersForRegularUsers = useMemo(() => {
    if (!isRegularOrDsta) return sortedChapters;
    return sortedChapters.filter(ch => userChapterIds.has(ch.id));
  }, [sortedChapters, userChapterIds, isRegularOrDsta]);

  return (
    <Sidebar collapsible="icon" onClick={(e) => {
        const target = e.target as HTMLElement;
        const interactive = target.closest('a, button, input, [role="button"], [data-sidebar="rail"]');
        if (!interactive) toggleSidebar();
      }}>
      {/* Header: Logo — matches TopBar h-12 */}
      <SidebarHeader className="h-12 w-full items-start justify-center px-2">
        <Link to="/" className={`flex w-full items-center justify-start gap-2 overflow-hidden ${collapsed ? 'pl-[3px]' : 'pl-[3px]'}`}>
          <BarChart2 className="h-6 w-6 shrink-0 text-primary" style={{ marginTop: '5px' }} />
          {!collapsed && (
            <span className="font-semibold text-lg tracking-tight text-sidebar-foreground whitespace-nowrap text-left" style={{ marginTop: '6px' }}>
              DASH
            </span>
          )}
        </Link>
      </SidebarHeader>

      {/* Navigation */}
      <SidebarContent data-tour="sidebar-nav">
        <SidebarGroup style={{ marginTop: '0px' }}>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1.5">
              {/* Home */}
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/")}
                  tooltip="Home"
                >
                  <Link to="/">
                    <Home className="h-4 w-4" />
                    <span>Home</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Pulse Check - after Home for UXSC/SuperAdmin */}
              {(isUXSC || isSuperAdmin) && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/pulse-check")}
                  tooltip="Pulse Check"
                  data-tour="pulse-check"
                >
                  <Link to="/pulse-check">
                    <HeartPulse className="h-4 w-4" />
                    <span>Pulse Check</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Chapter Metrics - after Pulse Check for UXSC/SuperAdmin */}
              {(isUXSC || isSuperAdmin) && (
              <Collapsible
                open={chaptersOpen}
                onOpenChange={setChaptersOpen}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      isActive={isChapterActive}
                      tooltip="Chapter Metrics"
                    >
                      <LayoutGrid className="h-4 w-4" />
                      <span>Chapter Metrics</span>
                      <ChevronDown className={cn(
                        "ml-auto h-4 w-4 transition-transform",
                        chaptersOpen && "rotate-180"
                      )} />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {sortedChapters.map((chapter) => (
                        <SidebarMenuSubItem key={chapter.id}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={location.pathname === `/chapter/${chapter.id}`}
                          >
                            <Link to={`/chapter/${chapter.id}`}>
                              <span>{chapter.name}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              )}

              {/* Manage Database - after Chapter Metrics for UXSC/SuperAdmin */}
              {(isUXSC || isSuperAdmin) && (
              <Collapsible
                open={dbOpen}
                onOpenChange={setDbOpen}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      isActive={dbPaths.some(p => location.pathname.includes(p))}
                      tooltip="Manage Database"
                      onClick={() => {
                        if (collapsed) {
                          navigate("/manage-database");
                        }
                      }}
                    >
                      <Database className="h-4 w-4" />
                      <span>Manage Database</span>
                      <ChevronDown className={cn(
                        "ml-auto h-4 w-4 transition-transform",
                        dbOpen && "rotate-180"
                      )} />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {dbSubItems.map((item) => {
                        const isItemActive = item.route.startsWith("/manage-database?tab=")
                          ? location.pathname === "/manage-database" && location.search === `?tab=${item.value}`
                          : location.pathname === item.route;
                        return (
                          <SidebarMenuSubItem key={item.value}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={isItemActive}
                            >
                              <Link to={item.route}>
                                <span>{item.label}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              )}

              {/* My Projects - regular/DSTA users only */}
              {isRegularOrDsta && (
                <Collapsible
                  open={myProjectsOpen}
                  onOpenChange={setMyProjectsOpen}
                  className="group/collapsible"
                >
                  <SidebarMenuItem data-tour="my-projects">
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        isActive={userTaggedProjects.some(p => location.pathname === `/project/${p.id}`)}
                        tooltip="My Projects"
                      >
                        <Briefcase className="h-4 w-4" />
                        <span>My Projects</span>
                        <ChevronDown className={cn(
                          "ml-auto h-4 w-4 transition-transform",
                          myProjectsOpen && "rotate-180"
                        )} />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                    <SidebarMenuSub>
                      {userTaggedProjects.length > 0 ? (
                        userTaggedProjects.map((project) => (
                          <SidebarMenuSubItem key={project.id}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === `/project/${project.id}`}
                            >
                              <Link to={`/project/${project.id}`}>
                                <span>{project.name}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))
                      ) : (
                        <SidebarMenuSubItem>
                          <span className="text-xs text-muted-foreground px-2 py-1">No projects assigned</span>
                        </SidebarMenuSubItem>
                      )}
                    </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )}

              {/* Surveys - only for regular/DSTA users (admin sees these under Manage Database) */}
              {isRegularOrDsta && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/surveys")}
                  tooltip="Surveys"
                >
                  <Link to="/surveys">
                    <ClipboardList className="h-4 w-4" />
                    <span>Surveys</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Test Results - only for regular/DSTA users */}
              {isRegularOrDsta && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/test-results")}
                  tooltip="Test Results"
                >
                  <Link to="/test-results">
                    <ClipboardCheck className="h-4 w-4" />
                    <span>Test Results</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Question Bank - only for regular/DSTA users */}
              {isRegularOrDsta && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/question-bank")}
                  tooltip="Question Bank"
                >
                  <Link to="/question-bank">
                    <BookOpen className="h-4 w-4" />
                    <span>Question Bank</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Email Notifications (Superadmin only) */}
              {isSuperAdmin && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/email-notifications")}
                  tooltip="Email Notifications"
                >
                  <Link to="/email-notifications">
                    <Mail className="h-4 w-4" />
                    <span>Email Notifications</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Feedback (Superadmin only) */}
              {isSuperAdmin && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/admin-feedback")}
                  tooltip="Feedback"
                >
                  <Link to="/admin-feedback">
                    <MessageSquare className="h-4 w-4" />
                    <span>Feedback</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Heatmaps */}
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/heatmaps")}
                  tooltip="Heatmaps"
                >
                  <Link to="/heatmaps">
                    <Flame className="h-4 w-4" />
                    <span>Heatmaps</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* App Analytics (Superadmin only) */}
              {isSuperAdmin && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={isActive("/app-analytics")}
                  tooltip="App Analytics"
                >
                  <Link to="/app-analytics">
                    <Activity className="h-4 w-4" />
                    <span>App Analytics</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              )}

              {/* Chapter Metrics - at bottom for regular/DSTA users */}
              {isRegularOrDsta && (
              <Collapsible
                open={chaptersOpen}
                onOpenChange={setChaptersOpen}
                className="group/collapsible"
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      isActive={isChapterActive}
                      tooltip="Chapter Metrics"
                    >
                      <LayoutGrid className="h-4 w-4" />
                      <span>Chapter Metrics</span>
                      <ChevronDown className={cn(
                        "ml-auto h-4 w-4 transition-transform",
                        chaptersOpen && "rotate-180"
                      )} />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {filteredChaptersForRegularUsers.map((chapter) => (
                        <SidebarMenuSubItem key={chapter.id}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={location.pathname === `/chapter/${chapter.id}`}
                          >
                            <Link to={`/chapter/${chapter.id}`}>
                              <span>{chapter.name}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

      </SidebarContent>

      <SidebarFooter className="px-3 pb-4">
        <SidebarMenu>
          {/* Create Test Session - visible for all roles */}
          <SidebarMenuItem style={{ marginLeft: '-4px' }} data-tour="create-survey">
            <SidebarMenuButton
              asChild
              tooltip="Create Test Session"
              className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground w-full justify-center"
            >
              <Link to="/create-survey">
                <Plus className="h-4 w-4 shrink-0" style={{ marginLeft: '7px' }} />
                <span>Create Test Session</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

export default AppSidebar;
