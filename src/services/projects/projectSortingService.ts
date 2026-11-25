
import { Project, SortOption } from "@/lib/types";

export const sortProjects = (projects: Project[], sortOption: SortOption): Project[] => {
  const projectsCopy = [...projects];
  
  switch (sortOption) {
    case 'recent':
      return projectsCopy.sort((a, b) => {
        if (!a.lastTested && !b.lastTested) return 0;
        if (!a.lastTested) return 1;
        if (!b.lastTested) return -1;
        return new Date(b.lastTested).getTime() - new Date(a.lastTested).getTime();
      });
    case 'csatAsc':
      return projectsCopy.sort((a, b) => {
        const aCSAT = a.metrics?.easeOfUse?.[0]?.score || 0;
        const bCSAT = b.metrics?.easeOfUse?.[0]?.score || 0;
        return aCSAT - bCSAT;
      });
    case 'csatDesc':
      return projectsCopy.sort((a, b) => {
        const aCSAT = a.metrics?.easeOfUse?.[0]?.score || 0;
        const bCSAT = b.metrics?.easeOfUse?.[0]?.score || 0;
        return bCSAT - aCSAT;
      });
    default:
      return projectsCopy;
  }
};
