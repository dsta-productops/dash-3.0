
// @ts-nocheck

import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface NominalRollEntry {
  id: string;
  name: string;
  role: string;
  appointment: string;
  chapter: string;
  staff_type: string;
  assignedProjects: string[];
}

export const useNominalRoll = () => {
  const [data, setData] = useState<NominalRollEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNominalRoll = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      console.log('Fetching nominal roll data...');
      const { data: nominalRollData, error: supabaseError } = await supabase
        .from('nominal_roll')
        .select('*')
        .eq('is_archived', false)
        .order('name', { ascending: true });

      if (supabaseError) {
        throw supabaseError;
      }

      if (Array.isArray(nominalRollData)) {
        console.log('Nominal roll data fetched:', nominalRollData.length, 'entries');
        
        // Fetch assigned projects for each team member
        const dataWithProjects = await Promise.all(
          nominalRollData.map(async (member) => {
            const { data: projectData, error: projectError } = await supabase
              .from('project_team_members')
              .select(`
                project_name,
                projects!inner(name, project_status, is_archived)
              `)
              .eq('team_member_id', member.id);

            let assignedProjects: string[] = [];
            if (!projectError && projectData) {
              assignedProjects = projectData
                .filter(p => p.projects && !p.projects.is_archived && p.projects.project_status === 'active')
                .map(p => p.project_name || p.projects?.name || '')
                .filter(Boolean);
            }

            return {
              ...member,
              assignedProjects
            };
          })
        );
        
        setData(dataWithProjects);
      } else {
        console.error('Unexpected data format:', nominalRollData);
        toast.error('Error: Unexpected data format received from database');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred while fetching nominal roll data';
      setError(errorMessage);
      console.error('Error fetching nominal roll:', err);
      toast.error(`Error loading nominal roll: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNominalRoll();
  }, []);

  return { 
    data, 
    isLoading, 
    error,
    refetch: fetchNominalRoll
  };
};
