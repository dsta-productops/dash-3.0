// @ts-nocheck

import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { BarChart2, Menu, X, LogOut, UserRound, Search, FolderOpen, Building2, Users, ShieldCheck, Crown } from "lucide-react";
import userAvatarImg from "@/assets/user-avatar.png";
import CustomButton from "../ui/CustomButton";
import NavDesktopLinks from "./NavDesktopLinks";
import NavMobileMenu from "./NavMobileMenu";
import { useAuth } from "@/contexts/AuthContext";
import NotificationPopover from "@/components/Notifications/NotificationPopover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
const Navbar = () => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [projects, setProjects] = useState<{id: string; name: string}[]>([]);
  const [chapters, setChapters] = useState<{id: string; name: string}[]>([]);
  const [members, setMembers] = useState<{id: string; name: string}[]>([]);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    logout,
    role
  } = useAuth();

  // Fetch search data
  useEffect(() => {
    const fetchData = async () => {
      const [projectsRes, chaptersRes, membersRes] = await Promise.all([
        supabase.from('projects').select('id, name').eq('is_archived', false).order('name'),
        supabase.from('chapters').select('id, name').order('name'),
        supabase.from('nominal_roll').select('id, name').eq('is_archived', false).order('name'),
      ]);
      if (projectsRes.data) setProjects(projectsRes.data);
      if (chaptersRes.data) setChapters(chaptersRes.data);
      if (membersRes.data) setMembers(membersRes.data);
    };
    fetchData();
  }, []);

  // Filter results based on search query
  const filteredResults = React.useMemo(() => {
    if (!searchQuery.trim()) return { projects: [], chapters: [], members: [] };
    const q = searchQuery.toLowerCase();
    return {
      projects: projects.filter(p => p.name.toLowerCase().includes(q)),
      chapters: chapters.filter(c => c.name.toLowerCase().includes(q)),
      members: members.filter(m => m.name.toLowerCase().includes(q)),
    };
  }, [searchQuery, projects, chapters, members]);

  const hasResults = filteredResults.projects.length > 0 || filteredResults.chapters.length > 0 || filteredResults.members.length > 0;

  // Close search when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Focus the correct input when search opens
  useEffect(() => {
    if (searchOpen) {
      // Use a short timeout for mobile to ensure the keyboard opens
      const delay = window.innerWidth < 768 ? 100 : 0;
      const timer = setTimeout(() => {
        if (window.innerWidth >= 768) {
          desktopInputRef.current?.focus();
        } else {
          mobileInputRef.current?.focus();
        }
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [searchOpen]);

  // Close dropdown when location changes
  useEffect(() => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery("");
  }, [location]);
  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const handleSubmitFeedback = () => {
    window.open("https://even-mustang-b6e.notion.site/ebd/211687c2c7c980f685c0fc2441a8f1ad", "_blank");
  };
  return <nav className="sticky top-0 z-50 bg-white shadow-sm backdrop-blur-md bg-opacity-90">
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo and left navigation */}
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2">
              <BarChart2 className="h-6 w-6 text-[#1b65f8]" />
              <span className="font-semibold text-xl tracking-tight text-neutral-900">DASH</span>
            </Link>
            
            {/* Desktop navigation */}
            <NavDesktopLinks dropdownOpen={dropdownOpen} setDropdownOpen={setDropdownOpen} />
          </div>
          
          {/* Right side with buttons */}
          <div className="hidden md:flex items-center space-x-3">
            {/* Inline expanding search */}
            <div ref={desktopSearchRef} className="relative">
              <button
                onClick={(e) => { e.stopPropagation(); setSearchOpen(!searchOpen); }}
                className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-gray-100 transition-colors"
                title="Search"
              >
                <Search className="h-4 w-4 text-gray-500" />
              </button>

              {searchOpen && (
                <div className="absolute top-1/2 right-0 -translate-y-1/2 z-50" onMouseDown={(e) => e.stopPropagation()}>
                  <div className="flex items-center border border-neutral-300 rounded-md bg-white overflow-hidden shadow-md">
                    <Search className="h-4 w-4 text-gray-400 ml-2.5 shrink-0" />
                    <input
                      ref={desktopInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search..."
                      className="w-52 h-9 px-2 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
                    />
                    <button
                      onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                      className="p-1.5 mr-1 hover:bg-gray-100 rounded"
                    >
                      <X className="h-3.5 w-3.5 text-gray-400" />
                    </button>
                  </div>

                  {searchQuery.trim() && (
                    <div className="absolute top-full right-0 mt-1 w-80 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 max-h-80 overflow-y-auto">
                      {hasResults ? (
                        <>
                          {filteredResults.projects.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                                <FolderOpen className="h-3 w-3" /> Projects
                              </div>
                              {filteredResults.projects.map(project => (
                                <button
                                  key={project.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8] transition-colors"
                                  onClick={() => { navigate(`/project/${project.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {project.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {filteredResults.chapters.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-t border-gray-100">
                                <Building2 className="h-3 w-3" /> Chapters
                              </div>
                              {filteredResults.chapters.map(chapter => (
                                <button
                                  key={chapter.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8] transition-colors"
                                  onClick={() => { navigate(`/chapter/${chapter.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {chapter.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {filteredResults.members.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-t border-gray-100">
                                <Users className="h-3 w-3" /> Team Members
                              </div>
                              {filteredResults.members.map(member => (
                                <button
                                  key={member.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8] transition-colors"
                                  onClick={() => { navigate(`/staff/${member.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {member.name}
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
              )}
            </div>

            <NotificationPopover />
            
            {/* Profile Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-full transition-colors overflow-hidden",
                  role === 'superadmin' ? 'bg-[#FFECDD] hover:bg-[#FFD9B8]' :
                  role === 'uxsc' ? 'bg-[#F9ECFE] hover:bg-[#F0D9FC]' :
                  (role === 'user_non_di' || role === 'dsta_user' || role === 'user_vendor') ? 'bg-[#E2FDE3] hover:bg-[#C6FAC8]' :
                  'bg-[#dcebfe] hover:bg-[#c9dffd]'
                )}>
                  {role === 'superadmin' ? (
                    <Crown className="h-5 w-5" style={{ color: '#FF9B4E' }} />
                  ) : role === 'uxsc' ? (
                    <UserRound className="h-5 w-5" style={{ color: '#BF69F8' }} />
                  ) : (
                    <UserRound className="h-5 w-5" style={{ color: '#1b65f8' }} />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-70">
                <div className="px-2 py-1.5 flex items-center gap-2">
                  <span className={cn(
                    "text-xs font-semibold px-2 py-0.5 rounded-full",
                    role === 'superadmin' ? 'bg-[#FFECDD] text-[#FF9B4E]' :
                    role === 'uxsc' ? 'bg-[#F9ECFE] text-[#BF69F8]' :
                    (role === 'user_non_di' || role === 'dsta_user' || role === 'user_vendor') ? 'bg-[#D1FAE5] text-[#059669]' :
                    'bg-[#dcebfe] text-[#1b65f8]'
                  )}>
                    {role === 'superadmin' ? 'Super Admin' : role === 'uxsc' ? 'UXSC' : (role === 'user_non_di' || role === 'dsta_user') ? 'DSTA User' : role === 'user_vendor' ? 'User (Vendor)' : 'User'}
                  </span>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSubmitFeedback}>Submit feedback</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600 hover:text-red-700">
                  <LogOut className="h-4 w-4 mr-2" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          
          {/* Mobile menu button + search */}
          <div className="md:hidden flex items-center gap-1">
            {/* Mobile search */}
            <div ref={mobileSearchRef} className="relative">
              {searchOpen ? (
                <>
                  <div className="flex items-center border border-neutral-300 rounded-md bg-white overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
                    <Search className="h-4 w-4 text-gray-400 ml-2.5 shrink-0" />
                    <input
                      ref={mobileInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search..."
                      className="w-40 sm:w-52 h-9 px-2 text-base md:text-sm outline-none bg-transparent placeholder:text-muted-foreground"
                    />
                    <button
                      onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                      className="p-1.5 mr-1 hover:bg-gray-100 rounded"
                    >
                      <X className="h-3.5 w-3.5 text-gray-400" />
                    </button>
                  </div>
                  {searchQuery.trim() && (
                    <div className="absolute top-full right-0 mt-1 w-72 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-50 max-h-80 overflow-y-auto">
                      {hasResults ? (
                        <>
                          {filteredResults.projects.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                                <FolderOpen className="h-3 w-3" /> Projects
                              </div>
                              {filteredResults.projects.map(project => (
                                <button
                                  key={project.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8]"
                                  onClick={() => { navigate(`/project/${project.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {project.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {filteredResults.chapters.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-t border-gray-100">
                                <Building2 className="h-3 w-3" /> Chapters
                              </div>
                              {filteredResults.chapters.map(chapter => (
                                <button
                                  key={chapter.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8]"
                                  onClick={() => { navigate(`/chapter/${chapter.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {chapter.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {filteredResults.members.length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-t border-gray-100">
                                <Users className="h-3 w-3" /> Team Members
                              </div>
                              {filteredResults.members.map(member => (
                                <button
                                  key={member.id}
                                  className="block w-full text-left px-4 py-2 text-sm text-neutral-700 hover:bg-blue-50 hover:text-[#1b65f8]"
                                  onClick={() => { navigate(`/staff/${member.id}`); setSearchOpen(false); setSearchQuery(""); }}
                                >
                                  {member.name}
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
                </>
              ) : (
                <button
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex items-center justify-center p-2 rounded-md text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
                  title="Search"
                >
                  <Search className="h-5 w-5" />
                </button>
              )}
            </div>
            <NotificationPopover />
            <button className="inline-flex items-center justify-center p-2 rounded-md text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 focus:outline-none" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>
      
      {/* Mobile menu */}
      {mobileMenuOpen && <NavMobileMenu />}
    </nav>;
};
export default Navbar;
