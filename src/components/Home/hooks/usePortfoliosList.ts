// @ts-nocheck
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface PortfolioMeta {
  id: string;
  name: string;
  chapterId: string;
  chapterName: string;
}

export const usePortfoliosList = () => {
  const [portfolios, setPortfolios] = useState<PortfolioMeta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      try {
        setIsLoading(true);
        const { data, error: err } = await supabase
          .from('portfolios')
          .select('id, name, chapter_id, chapters!inner(name)');

        if (err) throw err;

        const mapped = (data || [])
          .filter(p => !p.name.toLowerCase().includes('benchmark'))
          .filter(p => !p.chapters?.name?.toLowerCase().includes('benchmark'))
          .map(p => ({
            id: p.id,
            name: p.name,
            chapterId: p.chapter_id,
            chapterName: p.chapters.name,
          }))
          .sort((a, b) => a.chapterName.toLowerCase().localeCompare(b.chapterName.toLowerCase()));

        setPortfolios(mapped);
      } catch (e) {
        setError(e as Error);
      } finally {
        setIsLoading(false);
      }
    };
    fetch();
  }, []);

  return { portfolios, isLoading, error };
};
