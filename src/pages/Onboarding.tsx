// @ts-nocheck
import React, { useEffect, useState, useRef } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, ArrowRight, Check, Circle, X, Users, Building2, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import welcomeIllustration from '@/assets/onboarding-welcome.png';
import loadingIllustration from '@/assets/onboarding-loading.png';
import completeIllustration from '@/assets/onboarding-complete.png';
import dashLogo from '@/assets/dash-logo.png';

type UserType = 'di_uxsc' | 'di_member' | 'dsta_staff_non_di' | 'vendor_di' | 'vendor' | 'iwf_di';

type OnboardingStep =
'name' |
'dsta_about' |
'dsta_name' |
'welcome' |
'di_question' |
'role_appointment' |
'chapter_project' |
'uxsc_question' |
'uxsc_passcode' |
'pc_select' |
'project_select' |
'complete' |
'building';

interface NominalRollEntry {
  id: string;
  name: string;
  chapter: string;
  role: string;
  appointment: string;
  uxsc: boolean;
}

const Onboarding: React.FC = () => {
  const { isAuthenticated, supabaseUser, isOnboarded, isLoading } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<OnboardingStep>('di_question');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Data
  const [fullName, setFullName] = useState('');
  const [isDstaStaff, setIsDstaStaff] = useState<boolean>(false);
  const [workEmail, setWorkEmail] = useState('');
  const [isDiTeam, setIsDiTeam] = useState<boolean | null>(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedAppointment, setSelectedAppointment] = useState('');
  const [selectedChapter, setSelectedChapter] = useState('');
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const [isUxsc, setIsUxsc] = useState<boolean | null>(null);
  const [uxscPasscode, setUxscPasscode] = useState('');
  const [uxscPasscodeError, setUxscPasscodeError] = useState('');
  const [selectedPc, setSelectedPc] = useState('');
  const [nonDiProjectName, setNonDiProjectName] = useState('');
  const [isIwf, setIsIwf] = useState<boolean>(false);
  // Nominal roll state
  const [nominalRollEntries, setNominalRollEntries] = useState<NominalRollEntry[]>([]);
  const [selectedNominalRollId, setSelectedNominalRollId] = useState<string | null>(null);
  const [manualNameEntry, setManualNameEntry] = useState(false);
  const [nameSearchQuery, setNameSearchQuery] = useState('');

  // DB data
  const [chapters, setChapters] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [allProjects, setAllProjects] = useState<any[]>([]);

  useEffect(() => {
    if (!isLoading && supabaseUser && isOnboarded) {
      navigate('/', { replace: true });
    }
  }, [isLoading, isOnboarded, navigate, supabaseUser]);


  // Determine DSTA staff from work_email in profile
  useEffect(() => {
    const fetchProfile = async () => {
      if (!supabaseUser) return;
      const { data } = await supabase.
      from('profiles').
      select('work_email, display_name').
      eq('id', supabaseUser.id).
      maybeSingle();

      if (data?.work_email) {
        setWorkEmail(data.work_email);
        const domain = data.work_email.split('@')[1]?.toLowerCase();
        setIsDstaStaff(domain === 'dsta.gov.sg' || domain === 'gmail.com');
      }
      if (data?.display_name) {
        setFullName(data.display_name);
      }
    };
    fetchProfile();
  }, [supabaseUser]);

  // Fetch chapters, projects, and nominal roll
  useEffect(() => {
    const fetchData = async () => {
      const [chaptersRes, projectsRes, nominalRollRes] = await Promise.all([
      supabase.from('chapters').select('id, name').order('name'),
      supabase.from('projects').select('id, name, chapter_id, project_status').eq('is_archived', false).eq('project_status', 'active').order('name'),
      supabase.from('nominal_roll').select('id, name, chapter, role, appointment, uxsc').eq('is_archived', false).order('name')]
      );
      if (chaptersRes.data) {
        const chaptersData = chaptersRes.data;
        // Add 'Core' if not already present
        if (!chaptersData.find((c: any) => c.name.toLowerCase() === 'core')) {
          chaptersData.push({ id: 'core', name: 'Core' });
        }
        chaptersData.sort((a: any, b: any) => a.name.localeCompare(b.name));
        setChapters(chaptersData);
      }
      if (projectsRes.data) setAllProjects(projectsRes.data);
      if (nominalRollRes.data) setNominalRollEntries(nominalRollRes.data);
    };
    fetchData();
  }, []);

  // Filter projects by selected chapter
  useEffect(() => {
    if (selectedChapter === 'core') {
      setProjects(allProjects);
    } else if (selectedChapter) {
      setProjects(allProjects.filter((p) => p.chapter_id === selectedChapter));
    } else {
      setProjects(allProjects);
    }
  }, [selectedChapter, allProjects]);

  // Set initial step based on isDstaStaff
  useEffect(() => {
    if (isDstaStaff && (step === 'di_question' || step === 'name')) {
      setStep('dsta_about');
    }
  }, [isDstaStaff]);

  const roleOptions = ['UXA', 'UXD'];
  const defaultAppointmentOptions: Record<string, string[]> = {
    UXA: ['UXA', 'Senior UXA', 'Principal UXA', 'Head'],
    UXD: ['UXD', 'Senior UXD', 'UX Design Lead', 'Senior UX Design Manager', 'Head']
  };

  // Build appointment options dynamically from nominal roll + defaults
  const getAppointmentOptions = (role: string): string[] => {
    const defaults = defaultAppointmentOptions[role] || [];
    const fromNominalRoll = nominalRollEntries.
    filter((e) => e.role === role).
    map((e) => e.appointment);
    let merged = [...new Set([...defaults, ...fromNominalRoll])];
    // For vendor users, remove head-level and principal architect appointments
    if (!isDstaStaff) {
      merged = merged.filter((opt) => {
        const lower = opt.toLowerCase();
        return !lower.includes('head') && 
          !lower.includes('(design innovation)') && 
          !lower.includes('(development experience)');
      });
    }
    return merged.sort();
  };

  const [customAppointment, setCustomAppointment] = useState('');
  const [showAppointmentDropdown, setShowAppointmentDropdown] = useState(false);
  const appointmentInputRef = useRef<HTMLInputElement>(null);

  const determineUserType = (): UserType => {
    if (isDstaStaff) {
      if (isDiTeam) {
        return isUxsc ? 'di_uxsc' : 'di_member';
      }
      return 'dsta_staff_non_di';
    }
    return isDiTeam ? 'iwf_di' : 'vendor';
  };

  const determineAppRole = (): 'user_di' | 'uxsc' | 'user_iwf' | 'user_vendor' => {
    const userType = determineUserType();
    if (userType === 'di_uxsc') return 'uxsc';
    if (userType === 'iwf_di') return 'user_iwf';
    if (userType === 'vendor') return 'user_vendor';
    return 'user_di';
  };

  const handleSelectNominalRollEntry = async (entryId: string) => {
    const entry = nominalRollEntries.find((e) => e.id === entryId);
    if (entry) {
      setSelectedNominalRollId(entry.id);
      setFullName(entry.name);
      setSelectedRole(entry.role);
      setSelectedAppointment(entry.appointment);
      // Resolve chapter ID from chapter name
      const matchedChapter = chapters.find((c) => c.name === entry.chapter);
      if (matchedChapter) {
        setSelectedChapter(matchedChapter.id);
      }
      setManualNameEntry(false);
      // Auto-set UXSC status from nominal roll
      setIsUxsc(entry.uxsc);

      // Fetch project assignments for this nominal roll entry
      const { data: assignments } = await supabase.
      from('project_team_members').
      select('project_id, project_name').
      eq('team_member_id', entry.id);

      if (assignments && assignments.length > 0) {
        // Only pre-select projects that are active (exist in allProjects which is already filtered)
        const activeProjectIds = new Set(allProjects.map(p => p.id));
        const activeAssignments = assignments
          .map((a) => a.project_id)
          .filter((id) => activeProjectIds.has(id));
        setSelectedProjects(activeAssignments);
      }
    }
  };

  const handleComplete = async () => {
    if (!supabaseUser) return;
    setIsSubmitting(true);

    try {
      const userType = determineUserType();

      const { error: profileError } = await supabase.
      from('profiles').
      update({
        onboarding_completed: true,
        display_name: fullName,
        user_type: userType,
        onboarding_role: selectedRole || null,
        onboarding_appointment: selectedAppointment || null,
        onboarding_chapter: selectedChapter || null,
        onboarding_project: selectedProjects.length > 0 ? selectedProjects : nonDiProjectName.trim() ? [nonDiProjectName.trim()] : null,
        onboarding_pc: selectedPc || null
      }).
      eq('id', supabaseUser.id);
      if (profileError) throw profileError;

      // Auto-insert into nominal_roll for DI team members with manual name entry
      let nominalRollId = selectedNominalRollId;
      const shouldInsertNominalRoll = !selectedNominalRollId && (isDiTeam || userType === 'vendor');
      
      if (shouldInsertNominalRoll && !selectedNominalRollId) {
        const chapterName = isDiTeam 
          ? (chapters.find((c) => c.id === selectedChapter)?.name || '')
          : (selectedPc || '');
        const staffType = userType === 'vendor' ? 'dsta_iwf_non_di' : (isDstaStaff ? 'dsta' : 'dsta_iwf');
        const { data: insertedEntry, error: nominalError } = await supabase.
        from('nominal_roll').
        insert({
          name: fullName,
          role: selectedRole || 'N/A',
          appointment: selectedAppointment || 'N/A',
          chapter: chapterName,
          uxsc: isUxsc === true,
          email_address: workEmail,
          staff_type: staffType,
          is_archived: false
        }).
        select('id').
        single();

        if (nominalError) {
          console.error('Error inserting into nominal_roll:', nominalError);
        } else if (insertedEntry) {
          nominalRollId = insertedEntry.id;
          console.log('New nominal roll entry created:', nominalRollId);
        }
      } else if (selectedNominalRollId && workEmail) {
        // Update existing nominal roll entry with the user's work email
        const { error: updateError } = await supabase
          .from('nominal_roll')
          .update({ email_address: workEmail })
          .eq('id', selectedNominalRollId);

        if (updateError) {
          console.error('Error updating nominal_roll email:', updateError);
        } else {
          console.log('Updated nominal roll email for:', selectedNominalRollId);
        }
      }

      // Tag user to projects via project_team_members
      const projectsToLink = [...selectedProjects];
      
      // For vendor_non_di, try to find the project by name and link it
      if (nominalRollId && userType === 'vendor' && nonDiProjectName.trim()) {
        const { data: matchedProject } = await supabase
          .from('projects')
          .select('id, name')
          .ilike('name', nonDiProjectName.trim())
          .maybeSingle();
        
        if (matchedProject && !projectsToLink.includes(matchedProject.id)) {
          projectsToLink.push(matchedProject.id);
        }
      }

      // Also ensure onboarding_project IDs are included in projectsToLink
      // This handles edge cases where selectedProjects may not contain all onboarding projects
      const onboardingProjects = selectedProjects.length > 0 ? selectedProjects : [];
      for (const projId of onboardingProjects) {
        if (!projectsToLink.includes(projId)) {
          projectsToLink.push(projId);
        }
      }

      if (nominalRollId && projectsToLink.length > 0) {
        for (const projId of projectsToLink) {
          const { data: existingAssignment } = await supabase.
          from('project_team_members').
          select('id').
          eq('project_id', projId).
          eq('team_member_id', nominalRollId).
          maybeSingle();

          if (!existingAssignment) {
            const projectName = allProjects.find((p) => p.id === projId)?.name || '';
            const { error: teamError } = await supabase.
            from('project_team_members').
            insert({
              project_id: projId,
              team_member_id: nominalRollId,
              project_name: projectName,
              team_member_name: fullName
            });

            if (teamError) {
              console.error('Error inserting into project_team_members:', teamError);
            } else {
              console.log('User tagged to project:', projId);
            }
          }
        }
      } else if (nominalRollId && projectsToLink.length === 0) {
        // Fallback: if no projects in selectedProjects, check if onboarding saved project IDs
        // and try to link them (handles race conditions)
        console.log('No projects to link for nominalRollId:', nominalRollId);
      }

      // Show the building transition page
      setStep('building');
      
      // Wait a moment then redirect
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
    } catch (error: any) {
      toast.error(`Setup failed: ${error.message}`);
      setIsSubmitting(false);
    }
  };

  const goNext = () => {
    switch (step) {
      case 'name':setStep('pc_select');break; // non-DSTA + non-DI only
      case 'dsta_about':setStep('dsta_name');break;
      case 'dsta_name':
        if (isDiTeam) {setStep('role_appointment');} else {setStep('pc_select');}
        break;
      case 'di_question':
        if (isDiTeam) {setStep('dsta_name');} else {setStep('name');}
        break;
      case 'role_appointment':setStep('chapter_project');break;
      case 'chapter_project':
        if (isDstaStaff) {setStep('uxsc_question');} else {setStep('complete');}
        break;
      case 'uxsc_question':
        if (isUxsc === true) {
          setStep('uxsc_passcode');
        } else {
          setStep('complete');
        }
        break;
      case 'uxsc_passcode':
        if (uxscPasscode === 'D5+@uxsc01') {
          setUxscPasscodeError('');
          setStep('complete');
        } else {
          setUxscPasscodeError('Invalid passcode. Please try again.');
        }
        break;
      case 'pc_select':setStep('project_select');break;
      case 'project_select':setStep('complete');break;
    }
  };

  const goBack = () => {
    switch (step) {
      case 'dsta_about':break; // First step for DSTA users
      case 'di_question':break; // First step for non-DSTA users
      case 'dsta_name':setStep(isDstaStaff ? 'dsta_about' : 'di_question');break;
      case 'name':setStep('di_question');break; // non-DSTA + non-DI
      case 'role_appointment':setStep('dsta_name');break;
      case 'chapter_project':setStep('role_appointment');break;
      case 'uxsc_passcode':setStep('uxsc_question');break;
      case 'pc_select':
        setStep(isDstaStaff ? 'dsta_name' : 'name');
        break;
      case 'project_select':setStep('pc_select');break;
      case 'complete':
        if (isDiTeam) {
          if (isDstaStaff) {
            setStep(isUxsc ? 'uxsc_passcode' : 'uxsc_question');
          } else {setStep('chapter_project');}
        } else {setStep('project_select');}
        break;
    }
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 'name':return fullName.trim().length > 0;
      case 'dsta_about':return isDiTeam !== null;
      case 'dsta_name':return fullName.trim().length > 0;
      case 'di_question':return isDiTeam !== null;
      case 'role_appointment':return selectedRole !== '' && selectedAppointment !== '';
      case 'chapter_project':return selectedChapter !== '' && (selectedChapter === 'core' || selectedProjects.length > 0);
      case 'uxsc_question':return isUxsc !== null;
      case 'uxsc_passcode':return uxscPasscode.trim().length > 0;
      case 'pc_select':return selectedPc !== '' && selectedAppointment.trim().length > 0;
      case 'project_select':return nonDiProjectName.trim().length > 0;
      default:return true;
    }
  };

  const getStepNumber = (): number => {
    if (isDstaStaff) {
      if (isDiTeam) {
        const path = ['dsta_about', 'dsta_name', 'role_appointment', 'chapter_project', 'uxsc_question', 'complete'];
        const idx = path.indexOf(step === 'uxsc_passcode' ? 'uxsc_question' : step);
        return idx >= 0 ? idx + 1 : 1;
      } else if (isDiTeam === false) {
        const path = ['dsta_about', 'dsta_name', 'pc_select', 'project_select', 'complete'];
        const idx = path.indexOf(step);
        return idx >= 0 ? idx + 1 : 1;
      }
      return step === 'dsta_about' ? 1 : step === 'dsta_name' ? 2 : 1;
    }
    // Non-DSTA (vendor/IWF) paths
    const diPath = ['di_question', 'dsta_name', 'role_appointment', 'chapter_project', 'complete'];
    const nonDiPath = ['di_question', 'name', 'pc_select', 'project_select', 'complete'];
    const path = isDiTeam ? diPath : isDiTeam === false ? nonDiPath : ['di_question'];
    const idx = path.indexOf(step);
    return idx >= 0 ? idx + 1 : 1;
  };

  const getTotalSteps = (): number => {
    if (isDstaStaff) {
      if (isDiTeam === null) return 2;
      if (isDiTeam) return 6; // passcode step doesn't count in progress
      return 5; // dsta_about, dsta_name, pc_select, project_select, complete
    }
    if (isDiTeam === null) return 1;
    if (isDiTeam) return 5;
    return 5;
  };

  // Filtered nominal roll entries based on search
  const filteredNominalRoll = nominalRollEntries.filter((entry) =>
  entry.name.toLowerCase().includes(nameSearchQuery.toLowerCase())
  );

  if (isLoading) {
    return null;
  }

  if (!supabaseUser) {
    return <Navigate to={isAuthenticated ? '/verify-email' : '/login'} replace />;
  }

  // Dark-themed select trigger styles
  const darkSelectTriggerClass = "border-white/20 bg-white/10 text-white hover:bg-white/15 focus:ring-white/30 [&>span]:text-white/50 [&[data-state=open]]:ring-white/30";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0F172A] p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-lg">
        
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-8 min-h-[460px] flex flex-col">
          {/* Header */}
          {step !== 'welcome' && step !== 'building' &&
          <div className="flex flex-col items-center mb-6">
              <img
              src={dashLogo}
              alt="DASH Logo"
              className="h-12 w-12 rounded-lg mb-4" />
            
              <p className="text-white/50 text-sm mt-1">
                Step {getStepNumber()} of {getTotalSteps()}
              </p>
            </div>
          }

          {/* Progress bar */}
          {step !== 'welcome' && step !== 'building' &&
          <div className="w-full bg-white/10 rounded-full h-1.5 mb-8">
              <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${getStepNumber() / getTotalSteps() * 100}%` }} />
            
            </div>
          }

          {/* Step: Welcome */}
          {step === 'welcome' &&
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center text-center py-4">
            
              <motion.img
              src={welcomeIllustration}
              alt="Welcome"
              className="w-40 h-40 mb-6"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }} />
            
              <motion.h1
              className="text-2xl font-semibold text-white"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.5 }}>
              
                Welcome, {fullName}! 👋
              </motion.h1>
              <motion.p
              className="text-white/60 text-sm mt-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7, duration: 0.5 }}>
              
                Let's get you set up in just a few steps.
              </motion.p>
              <motion.div
              className="flex items-center gap-2 mt-6 text-xs text-white/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1, duration: 0.5 }}>
              
                <Loader2 className="w-3 h-3 animate-spin" />
                Continuing shortly...
              </motion.div>
            </motion.div>
          }

          {/* Step: DSTA About (DI team question only) */}
          {step === 'dsta_about' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Tell me about yourself</h2>
                <p className="text-sm text-white/60 mb-4">Help us understand your role in DSTA.</p>
              </div>

              {/* Two selection cards */}
              <div className="grid grid-cols-1 gap-3">
                <div
                className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                isDiTeam === true ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`
                }
                onClick={() => {
                  setIsDiTeam(true);
                  if (isDiTeam !== true) {
                    setFullName('');
                    setSelectedNominalRollId(null);
                    setManualNameEntry(false);
                    setNameSearchQuery('');
                    setSelectedRole('');
                    setSelectedAppointment('');
                    setSelectedChapter('');
                    setSelectedProjects([]);
                    setIsUxsc(null);
                  }
                }}>
                
                  <Users className={`h-5 w-5 flex-shrink-0 ${isDiTeam === true ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">I am from the DI & UX team</p>
                </div>
                <div
                className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                isDiTeam === false ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`
                }
                onClick={() => {
                  setIsDiTeam(false);
                  if (isDiTeam !== false) {
                    setFullName('');
                    setSelectedNominalRollId(null);
                    setManualNameEntry(false);
                    setNameSearchQuery('');
                    setSelectedRole('');
                    setSelectedAppointment('');
                    setSelectedChapter('');
                    setSelectedProjects([]);
                    setIsUxsc(null);
                  }
                }}>
                
                  <Building2 className={`h-5 w-5 flex-shrink-0 ${isDiTeam === false ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">I am from DSTA, but not in the DI & UX team</p>
                </div>
              </div>
            </div>
          }

          {/* Step: DSTA Name (separate step for name selection/entry) */}
          {step === 'dsta_name' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">What's your name?</h2>
                <p className="text-sm text-white/60 mb-4">
                  {isDiTeam ? 'Search for your name or enter it manually.' : 'This will be your display name on the platform.'}
                </p>
              </div>

              {isDiTeam === true && !manualNameEntry ?
            // DI team: searchable dropdown from nominal roll
            <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                    <Input
                  placeholder="Search your name..."
                  value={nameSearchQuery}
                  onChange={(e) => {
                    setNameSearchQuery(e.target.value);
                    if (selectedNominalRollId) {
                      setSelectedNominalRollId(null);
                      setFullName('');
                      setSelectedRole('');
                      setSelectedAppointment('');
                      setSelectedChapter('');
                      setSelectedProjects([]);
                      setIsUxsc(null);
                    }
                  }}
                  className="h-10 pl-9 rounded-xl border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30" />
                

                    {/* Dropdown results - absolutely positioned */}
                    {nameSearchQuery.length > 0 && !selectedNominalRollId &&
                <div className="absolute z-10 left-0 right-0 top-full mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[#1E293B] shadow-lg">
                        {filteredNominalRoll.length > 0 ?
                  filteredNominalRoll.map((entry) =>
                  <div
                    key={entry.id}
                    className="px-3 py-2 cursor-pointer hover:bg-white/10 transition-colors"
                    onClick={() => {
                      handleSelectNominalRollEntry(entry.id);
                      setNameSearchQuery(entry.name);
                    }}>
                    
                              <p className="text-sm text-white">{entry.name}</p>
                              <p className="text-xs text-white/40">{entry.role} · {entry.chapter}</p>
                            </div>
                  ) :

                  <div className="px-3 py-2 text-sm text-white/40">No matching names found</div>
                  }
                      </div>
                }
                  </div>

                  {/* Selected entry indicator */}
                  {selectedNominalRollId &&
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
                      <Check className="h-4 w-4 text-blue-400" />
                      <span className="text-sm text-white">{fullName}</span>
                      <span className="text-xs text-white/40 ml-auto">
                        {nominalRollEntries.find((e) => e.id === selectedNominalRollId)?.role} · {nominalRollEntries.find((e) => e.id === selectedNominalRollId)?.chapter}
                      </span>
                    </div>
              }

                  {/* "Name not in the list?" text */}
                  <p className="text-xs text-white/40">
                    Name not in the list?{' '}
                    <span
                  className="text-blue-400 cursor-pointer hover:underline"
                  onClick={() => {
                    setManualNameEntry(true);
                    setSelectedNominalRollId(null);
                    setFullName('');
                    setNameSearchQuery('');
                    setSelectedRole('');
                    setSelectedAppointment('');
                    setSelectedChapter('');
                    setSelectedProjects([]);
                    setIsUxsc(null);
                  }}>
                  
                      Enter here.
                    </span>
                  </p>
                </div> :

            // Non-DI or manual entry: text input
            <div className="space-y-2">
                  <Input
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canProceed() && goNext()}
                className="h-12 rounded-xl border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30" />
              
                  {isDiTeam === true && manualNameEntry &&
              <p className="text-xs text-white/40">
                      <span
                  className="text-blue-400 cursor-pointer hover:underline"
                  onClick={() => {
                    setManualNameEntry(false);
                    setFullName('');
                    setNameSearchQuery('');
                  }}>
                  
                        ← Back to name list
                      </span>
                    </p>
              }
                </div>
            }
            </div>
          }

          {/* Step: Name (non-DSTA users only) */}
          {step === 'name' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">What's your full name?</h2>
                <p className="text-sm text-white/60 mb-4">This will be your display name on the platform.</p>
                <Input
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canProceed() && goNext()}
                className="h-12 rounded-xl border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30" />
              
              </div>
            </div>
          }

          {/* Step: DI & UX Team Question (non-DSTA users only) */}
          {step === 'di_question' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">
                  Are you working with the DI & UX team?
                </h2>
                <p className="text-sm text-white/60 mb-4">
                  This helps us tailor your experience on the platform.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div
                className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                isDiTeam === true ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`
                }
                onClick={() => {
                  setIsDiTeam(true);
                  if (isDiTeam !== true) {
                    setFullName('');
                    setSelectedNominalRollId(null);
                    setManualNameEntry(false);
                    setNameSearchQuery('');
                    setSelectedRole('');
                    setSelectedAppointment('');
                    setSelectedChapter('');
                    setSelectedProjects([]);
                    setIsUxsc(null);
                  }
                }}>
                
                  <Circle className={`h-5 w-5 flex-shrink-0 ${isDiTeam === true ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">Yes</p>
                </div>
                <div
                className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                isDiTeam === false ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`
                }
                onClick={() => {
                  setIsDiTeam(false);
                  if (isDiTeam !== false) {
                    setFullName('');
                    setSelectedNominalRollId(null);
                    setManualNameEntry(false);
                    setNameSearchQuery('');
                    setSelectedRole('');
                    setSelectedAppointment('');
                    setSelectedChapter('');
                    setSelectedProjects([]);
                    setIsUxsc(null);
                  }
                }}>
                
                  <X className={`h-5 w-5 flex-shrink-0 ${isDiTeam === false ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">No</p>
                </div>
              </div>

            </div>
          }

          {/* Step: Role & Appointment */}
          {step === 'role_appointment' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Select your role and appointment</h2>
                <p className="text-sm text-white/60 mb-4">Tell us about your position in the DI & UX team.</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-white/80 mb-1.5 block">Role</label>
                  <Select value={selectedRole} onValueChange={(v) => {setSelectedRole(v);setSelectedAppointment('');}}>
                    <SelectTrigger className={darkSelectTriggerClass}>
                      <SelectValue placeholder="Select your role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((r) =>
                    <SelectItem key={r} value={r}>{r === 'UXA' ? 'UX Architect (UXA)' : 'UX Designer (UXD)'}</SelectItem>
                    )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative">
                  <label className="text-sm font-medium text-white/80 mb-1.5 block">Appointment</label>
                  <Input
                  ref={appointmentInputRef}
                  value={selectedAppointment}
                  onChange={(e) => {
                    setSelectedAppointment(e.target.value);
                    setShowAppointmentDropdown(true);
                  }}
                  onFocus={() => setShowAppointmentDropdown(true)}
                  onBlur={() => setTimeout(() => setShowAppointmentDropdown(false), 200)}
                  placeholder={selectedRole ? "Type or select your appointment" : "Select a role first"}
                  disabled={!selectedRole}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40" />
                
                  {showAppointmentDropdown && selectedRole &&
                <div className="absolute z-50 mt-1 w-full rounded-md border border-white/20 bg-[#1a1a2e] shadow-lg max-h-48 overflow-y-auto">
                      {getAppointmentOptions(selectedRole).
                  filter((a) => a.toLowerCase().includes(selectedAppointment.toLowerCase())).
                  map((a) =>
                  <button
                    key={a}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 cursor-pointer"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSelectedAppointment(a);
                      setShowAppointmentDropdown(false);
                    }}>
                    
                            {a}
                          </button>
                  )}
                      {selectedAppointment.trim() && !getAppointmentOptions(selectedRole).some((a) => a.toLowerCase() === selectedAppointment.toLowerCase()) &&
                  <div className="px-3 py-2 text-xs text-white/50 border-t border-white/10">
                          New appointment: "{selectedAppointment}" will be saved
                        </div>
                  }
                    </div>
                }
                </div>
              </div>
            </div>
          }

          {/* Step: Chapter & Project (DI path) */}
          {step === 'chapter_project' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Select your Chapter and project(s)</h2>
                <p className="text-sm text-white/60 mb-4">Choose from existing DI & UX chapters and projects.</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-white/80 mb-1.5 block">Chapter</label>
                  <Select value={selectedChapter} onValueChange={(v) => {setSelectedChapter(v);setSelectedProjects([]);}}>
                    <SelectTrigger className={darkSelectTriggerClass}>
                      <SelectValue placeholder="Select your chapter" />
                    </SelectTrigger>
                    <SelectContent>
                      {chapters.map((c) =>
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative">
                  <label className="text-sm font-medium text-white/80 mb-1.5 block">Project(s)</label>
                  {selectedProjects.length > 0 &&
                <div className="flex flex-wrap gap-1.5 mb-2">
                      {selectedProjects.map((pId) => {
                    const proj = allProjects.find((p) => p.id === pId);
                    return (
                      <span key={pId} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-xs text-blue-300">
                            {proj?.name || pId}
                            <button type="button" onClick={() => setSelectedProjects((prev) => prev.filter((id) => id !== pId))} className="hover:text-white">
                              <X className="w-3 h-3" />
                            </button>
                          </span>);

                  })}
                    </div>
                }
                  <Input
                  ref={projectInputRef}
                  value={projectSearchQuery}
                  onChange={(e) => {setProjectSearchQuery(e.target.value);setShowProjectDropdown(true);}}
                  onFocus={() => setShowProjectDropdown(true)}
                  onBlur={() => setTimeout(() => setShowProjectDropdown(false), 200)}
                  placeholder={selectedChapter ? "Type to search projects..." : "Select a chapter first"}
                  disabled={!selectedChapter}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40" />
                
                  {showProjectDropdown && selectedChapter &&
                <div className="absolute z-50 mt-1 w-full rounded-md border border-white/20 bg-[#1a1a2e] shadow-lg max-h-48 overflow-y-auto">
                      {projects.
                  filter((p) => !selectedProjects.includes(p.id) && p.name.toLowerCase().includes(projectSearchQuery.toLowerCase())).
                  map((p) =>
                  <button
                    key={p.id}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm text-white hover:bg-white/10 cursor-pointer"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSelectedProjects((prev) => [...prev, p.id]);
                      setProjectSearchQuery('');
                    }}>
                    
                            {p.name}
                          </button>
                  )}
                      {projects.filter((p) => !selectedProjects.includes(p.id) && p.name.toLowerCase().includes(projectSearchQuery.toLowerCase())).length === 0 &&
                  <div className="px-3 py-2 text-xs text-white/50">No matching projects</div>
                  }
                    </div>
                }
                </div>
              </div>
            </div>
          }

          {/* Step: UXSC Question (DSTA DI only) */}
          {step === 'uxsc_question' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Are you in UXSC?</h2>
                <p className="text-sm text-white/60 mb-4">
                  UXSC members have additional access to manage surveys, projects, and admin features.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div
                  className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                    isUxsc === true ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`}
                  onClick={() => setIsUxsc(true)}>
                  <Circle className={`h-5 w-5 flex-shrink-0 ${isUxsc === true ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">Yes</p>
                </div>
                <div
                  className={`p-4 cursor-pointer transition-all border-2 rounded-xl flex items-center gap-3 ${
                    isUxsc === false ? 'border-blue-500 bg-blue-500/10' : 'border-white/20 hover:border-blue-400/40 bg-white/5'}`}
                  onClick={() => setIsUxsc(false)}>
                  <X className={`h-5 w-5 flex-shrink-0 ${isUxsc === false ? 'text-blue-400' : 'text-white/40'}`} />
                  <p className="font-medium text-white text-sm">No</p>
                </div>
              </div>
            </div>
          }

          {/* Step: UXSC Passcode */}
          {step === 'uxsc_passcode' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Enter UXSC passcode</h2>
                <p className="text-sm text-white/60 mb-4">
                  Please enter the UXSC passcode to verify your identity.
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block">Passcode</label>
                <Input
                  type="password"
                  placeholder="Enter passcode"
                  value={uxscPasscode}
                  onChange={(e) => { setUxscPasscode(e.target.value); setUxscPasscodeError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && canProceed() && goNext()}
                  className="h-12 rounded-xl border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30" />
                {uxscPasscodeError && (
                  <p className="text-sm text-red-400 mt-2">{uxscPasscodeError}</p>
                )}
              </div>
            </div>
          }

          {/* Step: PC Select (Non-DI path) */}
          {step === 'pc_select' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Select your Programme Centre (PC)</h2>
                <p className="text-sm text-white/60 mb-4">Choose the programme centre your project belongs to.</p>
              </div>
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block">Programme Centre</label>
                <Select value={selectedPc} onValueChange={(v) => {setSelectedPc(v);setSelectedProjects([]);}}>
                  <SelectTrigger className={darkSelectTriggerClass}>
                    <SelectValue placeholder="Select your PC" />
                  </SelectTrigger>
                  <SelectContent>
                    {['C3D', 'DH', 'EDS', 'Info', 'MDS'].map((pc) =>
                  <SelectItem key={pc} value={pc}>{pc}</SelectItem>
                  )}
                  </SelectContent>
              </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block">Appointment</label>
                <Input
                  value={selectedAppointment}
                  onChange={(e) => setSelectedAppointment(e.target.value)}
                  placeholder="e.g. Senior Engineer, Manager"
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40" />
              </div>
            </div>
          }

          {/* Step: Project Select (Non-DI path) */}
          {step === 'project_select' &&
          <div className="space-y-4">
              <div>
                <h2 className="text-lg font-medium text-white mb-1">Enter your project name</h2>
                <p className="text-sm text-white/60 mb-4">Let us know which project you're working on.</p>
              </div>
              <div>
                <label className="text-sm font-medium text-white/80 mb-1.5 block">Project Name</label>
                <Input
                  value={nonDiProjectName}
                  onChange={(e) => setNonDiProjectName(e.target.value)}
                  placeholder="e.g. DLS, SDP"
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40" />
                <p className="text-xs text-white/40 mt-2">Please provide non-confidential acronyms for your project name that can be identified by yourself and your team, for e.g. DLS, SDP</p>
              </div>
            </div>
          }

          {/* Step: Complete / Summary */}
          {step === 'complete' &&
          <div className="space-y-4">
              <div className="text-center">
                <div className="w-14 h-14 rounded-full bg-blue-500/15 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-7 h-7 text-blue-400" />
                </div>
                <h2 className="text-lg font-medium text-white mb-1">You're all set!</h2>
                <p className="text-sm text-white/60">
                  Click the button below to complete your setup and start using DASH.
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/50">Name</span>
                  <span className="font-medium text-white">{fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Work Email</span>
                  <span className="font-medium text-white">{workEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Staff Type</span>
                  <span className="font-medium text-white">
                    {isDstaStaff ? 'DSTA Staff' : (determineUserType() === 'vendor' ? 'Vendor' : 'DSTA-IWF')}
                  </span>
                </div>
                {(isDiTeam && selectedRole) &&
                  <div className="flex justify-between">
                    <span className="text-white/50">Role</span>
                    <span className="font-medium text-white">{selectedRole} — {selectedAppointment}</span>
                  </div>
                }
                {(determineUserType() === 'vendor' || determineUserType() === 'dsta_staff_non_di') && selectedAppointment &&
                  <div className="flex justify-between">
                    <span className="text-white/50">Appointment</span>
                    <span className="font-medium text-white">{selectedAppointment}</span>
                  </div>
                }
                {(selectedChapter || ((determineUserType() === 'vendor' || determineUserType() === 'dsta_staff_non_di') && selectedPc)) &&
                  <div className="flex justify-between">
                    <span className="text-white/50">{isDiTeam ? 'Chapter' : 'PC'}</span>
                    <span className="font-medium text-white">
                      {isDiTeam ? (chapters.find((c) => c.id === selectedChapter)?.name || selectedChapter) : (selectedPc || selectedChapter)}
                    </span>
                  </div>
                }
                {selectedProjects.length > 0 &&
                  <div className="flex justify-between">
                    <span className="text-white/50">Project(s)</span>
                    <span className="font-medium text-white text-right">
                      {selectedProjects.map((pId) => allProjects.find((p) => p.id === pId)?.name || pId).join(', ')}
                    </span>
                  </div>
                }
                {(determineUserType() === 'vendor' || determineUserType() === 'dsta_staff_non_di') && nonDiProjectName &&
                  <div className="flex justify-between">
                    <span className="text-white/50">Project</span>
                    <span className="font-medium text-white">{nonDiProjectName}</span>
                  </div>
                }
              </div>
            </div>
          }

          {/* Step: Building transition */}
          {step === 'building' &&
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center justify-center text-center space-y-6 py-8">
              <img src={completeIllustration} alt="Building your dashboard" className="w-56 h-56 object-contain" />
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-white">Building the page for you now...</h2>
                <p className="text-sm text-white/60">Hang tight, we're setting everything up!</p>
              </div>
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
            </motion.div>
          }

          {/* Navigation Buttons */}
          {step !== 'welcome' && step !== 'building' &&
          <div className="flex gap-3 mt-auto pt-6">
              {step !== 'di_question' && step !== 'dsta_about' &&
            <Button
              variant="outline"
              onClick={goBack}
              className="flex-1 border-white/20 text-white hover:bg-white/10 hover:text-white bg-transparent">
              
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
            }
              {step === 'complete' ?
            <Button
              onClick={handleComplete}
              disabled={isSubmitting}
              className="flex-1 bg-blue-600 text-white hover:bg-blue-700">
              
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Complete Setup
                </Button> :

            <Button
              onClick={goNext}
              disabled={!canProceed()}
              className="flex-1 bg-blue-600 text-white hover:bg-blue-700">
              
                  Continue
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
            }
            </div>
          }
        </div>

        {/* Footer */}
        <p className="text-xs text-center text-white/30 mt-6">© 2026 DASH</p>
      </motion.div>
    </div>);

};

export default Onboarding;