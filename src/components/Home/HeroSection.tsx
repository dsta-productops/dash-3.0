// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, ClipboardList, Bell, HelpCircle, FolderOpen, Building2, Users, Megaphone, HeartPulse } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import CreateNotificationModal from "@/components/Notifications/CreateNotificationModal";
import { trackActionGlobal } from "@/hooks/useActivityTracker";

const HeroSection = () => {
  const { isUXSC, isSuperAdmin, activeRole, supabaseUser } = useAuth();
  const isDstaStaff = activeRole === 'user_non_di' || activeRole === 'dsta_user';
  const isVendor = activeRole === 'user_vendor';
  const isRestricted = !isUXSC && !isSuperAdmin;
  const [showCreateNotification, setShowCreateNotification] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [projects, setProjects] = useState<{id: string;name: string;}[]>([]);
  const [chapters, setChapters] = useState<{id: string;name: string;}[]>([]);
  const [members, setMembers] = useState<{id: string;name: string;}[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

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
        const displayName = profile?.display_name;
        let teamProjectIds: string[] = [];

        if (userEmail || displayName) {
          const orFilters: string[] = [];
          if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
          if (displayName) orFilters.push(`name.eq.${displayName}`);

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
            .select('id, name')
            .in('id', allProjectIds)
            .eq('is_archived', false)
            .order('name');
          if (projectsData) setProjects(projectsData);
        }
        // No chapters or members for restricted users
      } else {
        const [projectsRes, chaptersRes, membersRes] = await Promise.all([
          supabase.from("projects").select("id, name").eq("is_archived", false).order("name"),
          supabase.from("chapters").select("id, name").order("name"),
          supabase.from("nominal_roll").select("id, name").eq("is_archived", false).order("name")
        ]);
        if (projectsRes.data) setProjects(projectsRes.data);
        if (chaptersRes.data) setChapters(chaptersRes.data);
        if (membersRes.data) setMembers(membersRes.data);
      }
    };
    fetchData();
  }, [isRestricted, supabaseUser]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredResults = React.useMemo(() => {
    if (!searchQuery.trim()) return { projects: [], chapters: [], members: [] };
    const q = searchQuery.toLowerCase();
    return {
      projects: projects.filter((p) => p.name.toLowerCase().includes(q)),
      chapters: chapters.filter((c) => c.name.toLowerCase().includes(q)),
      members: members.filter((m) => m.name.toLowerCase().includes(q))
    };
  }, [searchQuery, projects, chapters, members]);

  const hasResults =
  filteredResults.projects.length > 0 ||
  filteredResults.chapters.length > 0 ||
  filteredResults.members.length > 0;

  const handleResultClick = (type: string, id: string) => {
    if (searchQuery.trim()) {
      trackActionGlobal("hero_search_performed", { query: searchQuery.trim() });
    }
    setSearchQuery("");
    setSearchFocused(false);
    if (type === "project") navigate(`/project/${id}`);else
    if (type === "chapter") navigate(`/chapter/${id}`);else
    if (type === "member") navigate(`/staff/${id}`);
  };

  const quickActions = [
  ...(!isUXSC ? [{
    label: "Create test session",
    icon: Plus,
    action: () => navigate("/create-survey")
  }] : []),
  {
    label: "View test sessions",
    icon: ClipboardList,
    action: () => navigate("/surveys")
  },
  ...(isUXSC ? [{
    label: "Project pulse check",
    icon: HeartPulse,
    action: () => navigate("/pulse-check")
  }] : []),
  {
    label: "Check DASH updates",
    icon: Bell,
    action: () => navigate("/notifications")
  },
  {
    label: "Access Help Centre",
    icon: HelpCircle,
    action: () => navigate("/help-centre")
  },
  ...(isSuperAdmin ? [{
    label: "Create new announcement",
    icon: Megaphone,
    action: () => setShowCreateNotification(true)
  }] : [])];


  return (
    <div className="relative mt-1 lg:mt-8">
      {/* Background */}
      <div className="rounded-2xl p-5 sm:p-6 lg:p-8" style={{ backgroundColor: isSuperAdmin ? '#FFECDD' : isUXSC ? '#F9ECFE' : (isDstaStaff || isVendor) ? '#E2FDE3' : '#dcebfe' }}>
        <div className="lg:pr-64 xl:pr-72">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-neutral-900 mb-2">
            Welcome to DASH 👋
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 mb-auto pb-12">
            Measure, test, and improve your product experience - all in one place.
          </p>

          {/* Search bar */}
          <div ref={searchRef} className="relative mb-2 max-w-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!searchFocused) setSearchFocused(true);
                }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setSearchFocused(false);
                  }
                }}
                className="w-full pl-9 pr-3 py-2 bg-white border border-neutral-200 rounded-lg text-xs placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                style={{ fontSize: "14px" }} placeholder={isRestricted ? "Search your projects" : "Search chapters, projects, and more"} />
              
            </div>

            {/* Search results dropdown */}
            {searchFocused && searchQuery.trim() &&
            <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-neutral-200 max-h-64 overflow-y-auto z-50">
                {!hasResults ?
              <div className="px-4 py-3 text-sm text-neutral-500">No results found</div> :

              <>
                    {filteredResults.projects.length > 0 &&
                <div>
                        <div className="px-4 py-2 text-xs font-semibold text-neutral-500 uppercase flex items-center gap-1.5">
                          <FolderOpen className="h-3 w-3" /> Projects
                        </div>
                        {filteredResults.projects.slice(0, 5).map((p) =>
                  <button
                    key={p.id}
                    onClick={() => handleResultClick("project", p.id)}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors">
                    
                            {p.name}
                          </button>
                  )}
                      </div>
                }
                    {filteredResults.chapters.length > 0 &&
                <div>
                        <div className="px-4 py-2 text-xs font-semibold text-neutral-500 uppercase flex items-center gap-1.5">
                          <Building2 className="h-3 w-3" /> Chapters
                        </div>
                        {filteredResults.chapters.slice(0, 5).map((c) =>
                  <button
                    key={c.id}
                    onClick={() => handleResultClick("chapter", c.id)}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors">
                    
                            {c.name}
                          </button>
                  )}
                      </div>
                }
                    {filteredResults.members.length > 0 &&
                <div>
                        <div className="px-4 py-2 text-xs font-semibold text-neutral-500 uppercase flex items-center gap-1.5">
                          <Users className="h-3 w-3" /> Members
                        </div>
                        {filteredResults.members.slice(0, 5).map((m) =>
                  <button
                    key={m.id}
                    onClick={() => handleResultClick("member", m.id)}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors">
                    
                            {m.name}
                          </button>
                  )}
                      </div>
                }
                  </>
              }
              </div>
            }
          </div>

          {/* Quick access pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-neutral-500 mr-1">Quick actions:</span>
            {quickActions.map((action) =>
            <button
              key={action.label}
              onClick={action.action}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-neutral-200 rounded-full text-xs text-neutral-700 hover:bg-neutral-200 hover:border-neutral-300 transition-colors whitespace-nowrap">
              
                <action.icon className="h-3 w-3" />
                {action.label}
              </button>
            )}
          </div>
        </div>
      </div>

      
      {showCreateNotification && (
        <CreateNotificationModal
          open={showCreateNotification}
          onOpenChange={setShowCreateNotification}
        />
      )}
    </div>);

};

export default HeroSection;