// @ts-nocheck
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Search, X, FolderOpen, Building2, Users, LogOut, UserRound, Crown, Camera, Pencil, MessageSquare, Bell, HelpCircle, Check, ArrowLeftRight, Plus } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import NotificationPopover from "@/components/Notifications/NotificationPopover";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import AvatarUpload from "@/components/Profile/AvatarUpload";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trackActionGlobal } from "@/hooks/useActivityTracker";

const TopBar = () => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [chapters, setChapters] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, role, activeRole, canToggleRole, allRoles, setActiveRole, supabaseUser, isUXSC, isSuperAdmin } = useAuth();
  const [displayName, setDisplayName] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isTourDropdownLocked, setIsTourDropdownLocked] = useState(false);

  const handleSaveName = async () => {
    if (!supabaseUser || !newName.trim()) return;
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: newName.trim() })
      .eq("id", supabaseUser.id);
    if (error) {
      toast.error("Failed to update display name");
      return;
    }
    setDisplayName(newName.trim());
    toast.success("Display name updated");
    setEditNameOpen(false);
  };

  const isRestricted = !isUXSC && !isSuperAdmin;

  useEffect(() => {
    const fetchData = async () => {
      if (isRestricted && supabaseUser) {
        // Fetch only user's tagged projects
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_project, work_email, email, display_name')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        const onboardingIds: string[] = profile?.onboarding_project || [];
        const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
        const userName = profile?.display_name;
        let teamProjectIds: string[] = [];

        if (userEmail || userName) {
          const orFilters: string[] = [];
          if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
          if (userName) orFilters.push(`name.eq.${userName}`);

          const { data: nominalMatches } = await supabase
            .from('nominal_roll')
            .select('id')
            .or(orFilters.join(','));

          if (nominalMatches?.length) {
            const memberIds = nominalMatches.map(m => m.id);
            const { data: teamMembers } = await supabase
              .from('project_team_members')
              .select('project_id')
              .in('team_member_id', memberIds);
            teamProjectIds = (teamMembers || []).map(t => t.project_id);
          }
        }

        const allProjectIds = [...new Set([...onboardingIds, ...teamProjectIds])];
        if (allProjectIds.length > 0) {
          const { data: projectsData } = await supabase
            .from('projects')
            .select('id, name, chapter_id')
            .in('id', allProjectIds)
            .eq('is_archived', false)
            .neq('chapter_id', 'benchmarks')
            .order('name');
          if (projectsData) setProjects(projectsData.map(({ id, name }) => ({ id, name })));
        }
        // No chapters or members for restricted users
      } else {
        const [projectsRes, chaptersRes, membersRes] = await Promise.all([
          supabase.from("projects").select("id, name").eq("is_archived", false).neq("chapter_id", "benchmarks").order("name"),
          supabase.from("chapters").select("id, name").order("name"),
          supabase.from("nominal_roll").select("id, name").eq("is_archived", false).order("name"),
        ]);
        if (projectsRes.data) setProjects(projectsRes.data);
        if (chaptersRes.data) setChapters(chaptersRes.data.filter(c => !c.name.toLowerCase().includes('benchmark')));
        if (membersRes.data) setMembers(membersRes.data);
      }
    };
    fetchData();
  }, [isRestricted, supabaseUser]);

  useEffect(() => {
    if (supabaseUser) {
      const fetchProfile = async () => {
        const { data } = await supabase
          .from("profiles")
          .select("display_name, avatar_url")
          .eq("id", supabaseUser.id)
          .maybeSingle();
        setDisplayName(data?.display_name || supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || supabaseUser.email?.split("@")[0] || "");
        setAvatarUrl(data?.avatar_url || null);
      };
      fetchProfile();
    } else {
      setDisplayName(role === "superadmin" ? "Super Admin" : role === "uxsc" ? "UXSC Member" : role === "dsta_user" ? "DSTA User" : role === "user_non_di" ? "User (non-DI)" : role === "user_vendor" ? "User (Vendor)" : role === "mc" ? "MC" : (role === "user_di" || role === "user_iwf") ? "DI & UX" : "User");
      setAvatarUrl(null);
    }
  }, [supabaseUser, role]);

  useEffect(() => {
    const handleTourDropdownOpen = () => {
      setIsTourDropdownLocked(true);
      setProfileMenuOpen(true);
    };

    const handleTourDropdownClose = () => {
      setIsTourDropdownLocked(false);
      setProfileMenuOpen(false);
    };

    window.addEventListener('guided-tour:open-profile-dropdown', handleTourDropdownOpen);
    window.addEventListener('guided-tour:close-profile-dropdown', handleTourDropdownClose);

    return () => {
      window.removeEventListener('guided-tour:open-profile-dropdown', handleTourDropdownOpen);
      window.removeEventListener('guided-tour:close-profile-dropdown', handleTourDropdownClose);
    };
  }, []);


  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [searchOpen]);

  useEffect(() => {
    setSearchOpen(false);
    setSearchQuery("");
  }, [location]);

  const filteredResults = React.useMemo(() => {
    if (!searchQuery.trim()) return { projects: [], chapters: [], members: [] };
    const q = searchQuery.toLowerCase();
    return {
      projects: projects.filter((p) => p.name.toLowerCase().includes(q)),
      chapters: chapters.filter((c) => c.name.toLowerCase().includes(q)),
      members: members.filter((m) => m.name.toLowerCase().includes(q)),
    };
  }, [searchQuery, projects, chapters, members]);

  const hasResults =
    filteredResults.projects.length > 0 ||
    filteredResults.chapters.length > 0 ||
    filteredResults.members.length > 0;

  const handleNavigate = (path: string) => {
    if (searchQuery.trim()) {
      trackActionGlobal("topbar_search_performed", { query: searchQuery.trim() });
    }
    navigate(path);
    setSearchOpen(false);
    setSearchQuery("");
  };

  const handleSubmitFeedback = () => {
    navigate("/submit-feedback");
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const isGreenRole = activeRole === "user_non_di" || activeRole === "dsta_user" || activeRole === "user_vendor";
  const roleLabel = activeRole === "superadmin" ? "Super Admin" : activeRole === "uxsc" ? "UXSC" : activeRole === "dsta_user" ? "DSTA User" : activeRole === "user_non_di" ? "User (non-DI)" : activeRole === "user_vendor" ? "User (Vendor)" : activeRole === "mc" ? "MC" : (activeRole === "user_di" || activeRole === "user_iwf") ? "DI & UX" : "User";

  const renderAvatar = (size: "sm" | "lg" = "sm") => {
    const sizeClass = size === "lg" ? "w-12 h-12" : "w-9 h-9";
    
    if (avatarUrl) {
      return (
        <div className={cn("rounded-full overflow-hidden shrink-0", sizeClass)}>
          <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
        </div>
      );
    }

    return (
      <div className={cn(
        "flex items-center justify-center rounded-full transition-colors overflow-hidden shrink-0",
        sizeClass,
        activeRole === "superadmin" ? "bg-[#FFECDD]" :
        activeRole === "uxsc" ? "bg-[#F9ECFE]" :
        isGreenRole ? "bg-[#E2FDE3]" :
        "bg-[#dcebfe]"
      )}>
        {activeRole === "superadmin" ? (
          <Crown className="h-4 w-4" style={{ color: "#FF9B4E" }} />
        ) : (
          <UserRound className="h-4 w-4" style={{ color: activeRole === "uxsc" ? "#BF69F8" : isGreenRole ? "#09AF20" : "#1b65f8" }} />
        )}
      </div>
    );
  };

  return (
    <>
      <header className="h-12 flex items-center bg-background px-4 sticky top-0 z-40">
        <SidebarTrigger />

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          {/* Search */}
          <div ref={searchRef} className="relative">
            {searchOpen ? (
              <div onMouseDown={(e) => e.stopPropagation()}>
                <div className="flex items-center border border-border rounded-md bg-background overflow-hidden shadow-sm">
                  <Search className="h-4 w-4 text-muted-foreground ml-2.5 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-52 h-9 px-2 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
                  />
                  <button
                    onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                    className="p-1.5 mr-1 hover:bg-muted rounded"
                  >
                    <X className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </div>

                {searchQuery.trim() && (
                  <div className="absolute top-full right-0 mt-1 w-80 bg-popover rounded-md shadow-lg ring-1 ring-border max-h-80 overflow-y-auto z-50">
                    {hasResults ? (
                      <>
                        {filteredResults.projects.length > 0 && (
                          <div>
                            <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                              <FolderOpen className="h-3 w-3" /> Projects
                            </div>
                            {filteredResults.projects.map((p) => (
                              <button
                                key={p.id}
                                className="block w-full text-left px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                                onClick={() => handleNavigate(`/project/${p.id}`)}
                              >
                                {p.name}
                              </button>
                            ))}
                          </div>
                        )}
                        {filteredResults.chapters.length > 0 && (
                          <div>
                            <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 border-t border-border">
                              <Building2 className="h-3 w-3" /> Chapters
                            </div>
                            {filteredResults.chapters.map((c) => (
                              <button
                                key={c.id}
                                className="block w-full text-left px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                                onClick={() => handleNavigate(`/chapter/${c.id}`)}
                              >
                                {c.name}
                              </button>
                            ))}
                          </div>
                        )}
                        {filteredResults.members.length > 0 && (
                          <div>
                            <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 border-t border-border">
                              <Users className="h-3 w-3" /> Team Members
                            </div>
                            {filteredResults.members.map((m) => (
                              <button
                                key={m.id}
                                className="block w-full text-left px-4 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                                onClick={() => handleNavigate(`/staff/${m.id}`)}
                              >
                                {m.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="px-4 py-3 text-sm text-muted-foreground">No results found</div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setSearchOpen(true)}
                className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-muted transition-colors"
                title="Search"
              >
                <Search className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>


          {/* Notifications */}
          <NotificationPopover />

          {/* Profile Dropdown */}
          <DropdownMenu
            modal={false}
            open={profileMenuOpen}
            onOpenChange={(open) => {
              if (isTourDropdownLocked && !open) return;
              setProfileMenuOpen(open);
            }}
          >
            <DropdownMenuTrigger asChild>
              <button data-tour="profile-dropdown" className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted transition-colors">
                {renderAvatar()}
                <div className="hidden sm:flex flex-col items-start leading-tight">
                  <span className="text-sm font-medium text-foreground truncate max-w-[120px]">
                    {displayName || "User"}
                  </span>
                  <span className={cn(
                    "text-[11px] font-medium",
                    activeRole === "superadmin" ? "text-[#FF9B4E]" :
                    activeRole === "uxsc" || activeRole === "mc" ? "text-[#BF69F8]" :
                    isGreenRole ? "text-[#09AF20]" :
                    "text-[#1b65f8]"
                  )}>
                    {roleLabel}
                  </span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56"
              onPointerDownOutside={(event) => {
                const targets = [
                  event.target,
                  (event as { detail?: { originalEvent?: Event } }).detail?.originalEvent?.target,
                ];

                const clickedTourTooltip = targets.some((target) =>
                  target instanceof HTMLElement && target.closest('[data-guided-tour-tooltip="true"]')
                );

                if (clickedTourTooltip) {
                  event.preventDefault();
                }
              }}
              onInteractOutside={(event) => {
                const targets = [
                  event.target,
                  (event as { detail?: { originalEvent?: Event } }).detail?.originalEvent?.target,
                ];

                const clickedTourTooltip = targets.some((target) =>
                  target instanceof HTMLElement && target.closest('[data-guided-tour-tooltip="true"]')
                );

                if (clickedTourTooltip) {
                  event.preventDefault();
                }
              }}
            >
              <div className="px-3 py-2 flex items-center gap-3">
                {renderAvatar("sm")}
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium text-foreground truncate">{displayName || "User"}</span>
                  <span className={cn(
                    "text-[11px] font-medium",
                    activeRole === "superadmin" ? "text-[#FF9B4E]" :
                    activeRole === "uxsc" || activeRole === "mc" ? "text-[#BF69F8]" :
                    isGreenRole ? "text-[#09AF20]" :
                    "text-[#1b65f8]"
                  )}>
                    {roleLabel}
                  </span>
                </div>
              </div>
              {canToggleRole && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <ArrowLeftRight className="h-3 w-3" />
                    View as
                  </DropdownMenuLabel>
                  {(["superadmin", "mc", "uxsc", "user_non_di", "dsta_user", "user_vendor", "user_di"] as const).filter((r) => allRoles.includes(r) || (role === 'superadmin' && ['superadmin', 'uxsc', 'user_non_di', 'dsta_user', 'user_vendor', 'mc', 'user_di'].includes(r))).map((r) => {
                    const label = r === "superadmin" ? "Super Admin" : r === "uxsc" ? "UXSC" : r === "dsta_user" ? "DSTA User" : r === "user_non_di" ? "User (non-DI)" : r === "user_vendor" ? "User (Vendor)" : r === "mc" ? "MC" : (r === "user_di" || r === "user_iwf") ? "DI & UX" : "User";
                    const color = r === "superadmin" ? "#FF9B4E" : r === "uxsc" ? "#BF69F8" : (r === "user_non_di" || r === "dsta_user" || r === "user_vendor") ? "#09AF20" : r === "mc" ? "#BF69F8" : "#1b65f8";
                    return (
                      <DropdownMenuItem
                        key={r}
                        onClick={() => setActiveRole(r)}
                        className="cursor-pointer flex items-center justify-between"
                      >
                        <span style={{ color }} className="font-medium text-sm">{label}</span>
                        {activeRole === r && <Check className="h-4 w-4" style={{ color }} />}
                      </DropdownMenuItem>
                    );
                  })}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setAvatarDialogOpen(true)} className="cursor-pointer">
                <Camera className="h-4 w-4 mr-2" />
                Change Profile Picture
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setNewName(displayName); setEditNameOpen(true); }} className="cursor-pointer">
                <Pencil className="h-4 w-4 mr-2" />
                Edit Display Name
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSubmitFeedback} className="cursor-pointer">
                <MessageSquare className="h-4 w-4 mr-2" />
                Submit Feedback
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/help-centre")} className="cursor-pointer" data-tour="help-centre">
                <HelpCircle className="h-4 w-4 mr-2" />
                Help Centre
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive">
                <LogOut className="h-4 w-4 mr-2" />
                Log Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <AvatarUpload
        open={avatarDialogOpen}
        onOpenChange={setAvatarDialogOpen}
        currentAvatarUrl={avatarUrl}
        onAvatarUpdated={(url) => setAvatarUrl(url)}
      />

      <Dialog open={editNameOpen} onOpenChange={setEditNameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Display Name</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter your display name"
              onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditNameOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveName} disabled={!newName.trim()}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TopBar;
