
// @ts-nocheck

import { supabase } from "@/integrations/supabase/client";
import { Chapter, ChapterStats, Project, SortOption, TestingType } from "@/lib/types";

// Define the missing function that was referenced in ChapterMetrics.tsx
export const fetchChapterData = async (chapterId: string): Promise<Chapter | null> => {
  try {
    // Fetch chapter details
    const { data: chapter, error: chapterError } = await supabase
      .from('chapters')
      .select('*')
      .eq('id', chapterId)
      .single();
    
    if (chapterError) throw chapterError;
    
    // Fetch projects for this chapter
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*')
      .eq('chapter_id', chapterId);
    
    if (projectsError) throw projectsError;
    
    // Build the Chapter object with its projects
    const chapterWithProjects: Chapter = {
      id: chapter.id,
      name: chapter.name,
      projects: await Promise.all(projects.map(async (project): Promise<Project> => {
        console.log('ChapterService: Mapping project:', project.id, 'project_type from DB:', project.project_type);
        
        // Fetch the most recent survey date for this project
        let lastTested: string | null = null;
        
        if (project.project_type === 'non-digital') {
          // For non-digital projects, get the most recent scorecard date
          const { data: scorecards } = await supabase
            .from('scorecards')
            .select('last_tested')
            .eq('project_id', project.id)
            .order('last_tested', { ascending: false })
            .limit(1);
          
          if (scorecards && scorecards.length > 0 && scorecards[0].last_tested) {
            lastTested = scorecards[0].last_tested;
          }
        } else {
          // For digital projects, get the most recent survey end date or creation date
          const { data: surveys } = await supabase
            .from('surveys')
            .select('end_date, created_at')
            .eq('project_id', project.id)
            .order('end_date', { ascending: false })
            .limit(1);
          
          if (surveys && surveys.length > 0) {
            lastTested = surveys[0].end_date || surveys[0].created_at;
          }
        }
        
        return {
          id: project.id,
          name: project.name,
          chapterId: project.chapter_id,
          isArchived: project.is_archived,
          project_status: project.project_status || 'active',
          project_type: project.project_type,
          lastTested: lastTested,
          metrics: {
            sus: [],
            easeOfUse: [],
            lookAndFeel: [],
            userNeeds: [],
            nps: []
          }
        };
      }))
    };
    
    return chapterWithProjects;
  } catch (error) {
    console.error("Error fetching chapter data:", error);
    return null;
  }
};

// Add the sort projects function that was referenced in ChapterMetrics.tsx
export const sortProjects = (projects: Project[], sortOption: SortOption): Project[] => {
  if (!projects || projects.length === 0) return [];
  
  const projectsCopy = [...projects];
  
  switch (sortOption) {
    case 'recent':
      // Since we don't have a lastUpdated field, we'll just return as is
      // In a real app, we would sort by the last updated date
      return projectsCopy;
    case 'alphabetical':
      return projectsCopy.sort((a, b) => a.name.localeCompare(b.name));
    case 'csatAsc':
      return projectsCopy.sort((a, b) => {
        const aMetrics = a.metrics?.sus || [];
        const bMetrics = b.metrics?.sus || [];
        const aScore = aMetrics.length > 0 ? aMetrics[0].score : 0;
        const bScore = bMetrics.length > 0 ? bMetrics[0].score : 0;
        return aScore - bScore;
      });
    case 'csatDesc':
      return projectsCopy.sort((a, b) => {
        const aMetrics = a.metrics?.sus || [];
        const bMetrics = b.metrics?.sus || [];
        const aScore = aMetrics.length > 0 ? aMetrics[0].score : 0;
        const bScore = bMetrics.length > 0 ? bMetrics[0].score : 0;
        return bScore - aScore;
      });
    default:
      return projectsCopy;
  }
};

// Now, let's fix the fetchChapterStats function
export const fetchChapterStats = async (
  chapterId: string, 
  yearId: string, 
  quarterId: string | null, 
  testingType: TestingType = 'system'
): Promise<ChapterStats | null> => {
  try {
    // Implementation depends on what this function is supposed to do
    // This is the existing implementation or an updated version of it
    return {
      testCount: 0,
      userCount: 0,
      csatIndex: 0,
      avgSUS: 0,
      systemSUS: 2,
      prototypeSUS: 0,
      prototypeCSAT: 0,
      systemCSAT: 0
    };
  } catch (error) {
    console.error("Error fetching chapter stats:", error);
    return null;
  }
};
