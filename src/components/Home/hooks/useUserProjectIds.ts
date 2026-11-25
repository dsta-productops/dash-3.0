// @ts-nocheck
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Fetches all project IDs tagged to a user from both:
 * 1. profile.onboarding_project (selected during onboarding)
 * 2. project_team_members (assigned by admins via nominal_roll email match)
 *
 * Returns undefined for admin/UXSC users (no filtering needed).
 */
export const useUserProjectIds = (
  supabaseUser: any,
  isRegularOrDsta: boolean
): { userProjectIds: string[] | undefined; isLoadingProjects: boolean } => {
  const [userProjectIds, setUserProjectIds] = useState<string[] | undefined>(undefined);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);

  useEffect(() => {
    if (!isRegularOrDsta) {
      setUserProjectIds(undefined);
      return;
    }
    if (!supabaseUser) {
      setUserProjectIds([]);
      return;
    }

    const fetchUserProjects = async () => {
      setIsLoadingProjects(true);
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_project, work_email, email, display_name')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        const onboardingIds: string[] = profile?.onboarding_project || [];

        // Also fetch projects assigned via project_team_members (through nominal_roll email match)
        const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
        const displayName = profile?.display_name;
        let teamProjectIds: string[] = [];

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
            const { data: teamData } = await supabase
              .from('project_team_members')
              .select('project_id')
              .in('team_member_id', Array.from(memberIdSet));

            teamProjectIds = (teamData || []).map(t => t.project_id);
          }
        }

        // Merge and deduplicate
        const mergedIds = [...new Set([...onboardingIds, ...teamProjectIds])];
        setUserProjectIds(mergedIds);
      } catch (error) {
        console.error('Error fetching user project IDs:', error);
        setUserProjectIds([]);
      } finally {
        setIsLoadingProjects(false);
      }
    };

    fetchUserProjects();
  }, [isRegularOrDsta, supabaseUser]);

  return { userProjectIds, isLoadingProjects };
};
