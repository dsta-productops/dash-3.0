
// @ts-nocheck
import { useState, useEffect } from 'react';
import { ChapterWithStats } from '@/lib/types';
import { fetchChaptersData } from '../utils/chapterDataProcessing';

export const useChaptersData = () => {
  const [chaptersData, setChaptersData] = useState<ChapterWithStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const loadChaptersData = async () => {
      if (chaptersData.length > 0) return;
      
      setIsLoading(true);
      try {
        const data = await fetchChaptersData();
        setChaptersData(data);
        setError(null);
      } catch (err) {
        console.error("Error loading chapters data:", err);
        setError(err instanceof Error ? err : new Error('Unknown error loading chapters data'));
      } finally {
        setIsLoading(false);
      }
    };
    
    loadChaptersData();
  }, [chaptersData.length]);

  return { chaptersData, isLoading, error };
};
