// @ts-nocheck
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function useTourStatus() {
  const { supabaseUser, isOnboarded, activeRole } = useAuth();
  const [shouldShowTour, setShouldShowTour] = useState(false);
  const [loading, setLoading] = useState(true);

  const isPrivilegedRole = activeRole === 'superadmin' || activeRole === 'uxsc';

  useEffect(() => {
    if (!supabaseUser?.id || !isOnboarded) {
      setLoading(false);
      return;
    }

    const check = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('has_seen_tour')
        .eq('id', supabaseUser.id)
        .maybeSingle();

      const notSeen = data?.has_seen_tour === false || data?.has_seen_tour === null;
      setShouldShowTour(notSeen && !isPrivilegedRole);
      setLoading(false);
    };

    check();
  }, [supabaseUser?.id, isOnboarded, isPrivilegedRole]);

  const completeTour = useCallback(async () => {
    setShouldShowTour(false);
    if (supabaseUser?.id) {
      await supabase
        .from('profiles')
        .update({ has_seen_tour: true })
        .eq('id', supabaseUser.id);
    }
  }, [supabaseUser?.id]);

  const resetTour = useCallback(async () => {
    if (supabaseUser?.id) {
      await supabase
        .from('profiles')
        .update({ has_seen_tour: false })
        .eq('id', supabaseUser.id);
      setShouldShowTour(true);
    }
  }, [supabaseUser?.id]);

  return { shouldShowTour, loading, completeTour, resetTour };
}
