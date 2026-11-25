// @ts-nocheck
import { useEffect, useCallback, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

// Module-level shared store so all consumers re-render on changes
let _watchlist: string[] = [];
let _loading = false;
let _userId: string | null = null;
let _fetchedFor: string | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => _watchlist;

const setWatchlist = (next: string[]) => {
  _watchlist = next;
  emit();
};

const fetchFromServer = async (userId: string) => {
  _loading = true;
  emit();
  const { data, error } = await supabase
    .from('mc_project_watchlist')
    .select('project_id')
    .eq('user_id', userId);
  _loading = false;
  if (!error && data) {
    setWatchlist(data.map((r: any) => r.project_id));
  } else {
    emit();
  }
};

export const useWatchlist = () => {
  const { supabaseUser, isMC, isUXSC } = useAuth();
  const userId = supabaseUser?.id ?? null;
  const watchlist = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    _userId = userId;
    if (!userId) {
      if (_watchlist.length) setWatchlist([]);
      _fetchedFor = null;
      return;
    }
    if (_fetchedFor !== userId) {
      _fetchedFor = userId;
      fetchFromServer(userId);
    }
  }, [userId]);

  const isInWatchlist = useCallback(
    (projectId: string) => watchlist.includes(projectId),
    [watchlist]
  );

  const addToWatchlist = useCallback(
    async (projectId: string) => {
      if (!_userId) {
        toast.error('You must be signed in.');
        return;
      }
      // Optimistic update so all subscribers reflect immediately
      if (!_watchlist.includes(projectId)) {
        setWatchlist([..._watchlist, projectId]);
      }
      const { error } = await supabase
        .from('mc_project_watchlist')
        .insert({ user_id: _userId, project_id: projectId });
      if (error) {
        if (error.code === '23505') {
          toast.info('Already in your watchlist.');
        } else {
          // revert
          setWatchlist(_watchlist.filter((id) => id !== projectId));
          toast.error('Failed to add to watchlist.');
        }
        return;
      }
      toast.success('Added to Project Watchlist');
    },
    []
  );

  const removeFromWatchlist = useCallback(
    async (projectId: string) => {
      if (!_userId) return;
      const prev = _watchlist;
      setWatchlist(_watchlist.filter((id) => id !== projectId));
      const { error } = await supabase
        .from('mc_project_watchlist')
        .delete()
        .eq('user_id', _userId)
        .eq('project_id', projectId);
      if (error) {
        setWatchlist(prev);
        toast.error('Failed to remove from watchlist.');
        return;
      }
      toast.success('Removed from Project Watchlist');
    },
    []
  );

  const toggleWatchlist = useCallback(
    async (projectId: string) => {
      if (_watchlist.includes(projectId)) {
        await removeFromWatchlist(projectId);
      } else {
        await addToWatchlist(projectId);
      }
    },
    [addToWatchlist, removeFromWatchlist]
  );

  const refetch = useCallback(() => {
    if (_userId) fetchFromServer(_userId);
  }, []);

  return {
    watchlist,
    loading: _loading,
    isInWatchlist,
    addToWatchlist,
    removeFromWatchlist,
    toggleWatchlist,
    refetch,
    enabled: !!userId && (isMC || isUXSC),
  };
};
