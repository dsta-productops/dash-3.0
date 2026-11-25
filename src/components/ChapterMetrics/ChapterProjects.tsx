// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import { Project, SortOption } from "@/lib/types";
import ProjectCard from "../ui/ProjectCard";
import ProjectForm from "../ui/ProjectForm";
import * as UUID from 'uuid';
import * as Sonner from 'sonner';
import { supabase } from "@/integrations/supabase/client";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import PortfolioMetricsCards from "./PortfolioMetricsCards";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fiscalYears } from "@/lib/data/fiscalYears";
interface ChapterProjectsProps {
  chapterId: string;
  activeProjects: Project[];
  archivedProjects: Project[];
  selectedSort: SortOption;
  selectedYearId: string;
  selectedQuarterId: string | null;
}
interface ProjectWithPortfolio extends Project {
  portfolio_name?: string;
  programme_name?: string;
}
const ChapterProjects: React.FC<ChapterProjectsProps> = ({
  chapterId,
  activeProjects,
  archivedProjects,
  selectedSort,
  selectedYearId,
  selectedQuarterId
}) => {
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [localActiveProjects, setLocalActiveProjects] = useState<ProjectWithPortfolio[]>([]);
  const [localArchivedProjects, setLocalArchivedProjects] = useState<ProjectWithPortfolio[]>([]);
  const [localOnHoldProjects, setLocalOnHoldProjects] = useState<ProjectWithPortfolio[]>([]);
  const [selectedProgrammes, setSelectedProgrammes] = useState<Record<string, string[]>>({});

  // Compute filter dates from selectedYearId and selectedQuarterId
  const { filterStartDate, filterEndDate } = useMemo(() => {
    const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
    if (!selectedYear) return { filterStartDate: undefined, filterEndDate: undefined };
    let start = selectedYear.startDate;
    let end = selectedYear.endDate;
    if (selectedQuarterId) {
      const quarter = selectedYear.quarters.find(q => q.id === selectedQuarterId);
      if (quarter) {
        start = quarter.startDate;
        end = quarter.endDate;
      }
    }
    return { filterStartDate: start, filterEndDate: end };
  }, [selectedYearId, selectedQuarterId]);
  useEffect(() => {
    fetchProjectsWithPortfolios();
  }, [activeProjects, archivedProjects, chapterId]);
  const fetchProjectsWithPortfolios = async () => {
    try {
      // Fetch all projects for this chapter with portfolio information
      const {
        data: projectsData,
        error
      } = await supabase.from('projects').select(`
          *,
          portfolios(name)
        `).eq('chapter_id', chapterId);
      if (error) throw error;
      const projectsWithPortfolios = projectsData?.map(project => ({
        id: project.id,
        name: project.name,
        chapterId: project.chapter_id,
        isArchived: project.is_archived || false,
        project_status: project.project_status || 'active',
        project_type: project.project_type,
        lastTested: null,
        portfolio_name: project.portfolios?.name || null,
        programme_name: project.programme_name || null,
        metrics: {
          sus: [],
          easeOfUse: [],
          lookAndFeel: [],
          userNeeds: [],
          nps: [],
          customMetrics: {}
        }
      })) || [];
      setLocalActiveProjects(projectsWithPortfolios.filter(p => !p.isArchived && p.project_status === 'active'));
      setLocalArchivedProjects(projectsWithPortfolios.filter(p => p.isArchived || p.project_status === 'archived'));
      setLocalOnHoldProjects(projectsWithPortfolios.filter(p => p.project_status === 'on_hold'));
    } catch (error) {
      console.error('Error fetching projects with portfolios:', error);
      // Fallback to original data
      setLocalActiveProjects(activeProjects as ProjectWithPortfolio[]);
      setLocalArchivedProjects(archivedProjects as ProjectWithPortfolio[]);
    }
  };

  // Group projects by portfolio and sort by programme within each portfolio
  const groupProjectsByPortfolio = (projects: ProjectWithPortfolio[]) => {
    const grouped: Record<string, ProjectWithPortfolio[]> = {};
    projects.forEach(project => {
      const portfolioKey = project.portfolio_name || 'No Portfolio';
      if (!grouped[portfolioKey]) {
        grouped[portfolioKey] = [];
      }
      grouped[portfolioKey].push(project);
    });

    // Sort projects within each portfolio: first by programme name, then by project name
    Object.keys(grouped).forEach(portfolioKey => {
      grouped[portfolioKey].sort((a, b) => {
        const programmeA = a.programme_name || 'No Programme';
        const programmeB = b.programme_name || 'No Programme';

        // First sort by programme
        const programmeCompare = programmeA.localeCompare(programmeB);
        if (programmeCompare !== 0) {
          return programmeCompare;
        }

        // Then sort by project name within the same programme
        return a.name.localeCompare(b.name);
      });
    });
    return grouped;
  };

  // Get unique programmes for a portfolio
  const getPortfolioProgrammes = (projects: ProjectWithPortfolio[]) => {
    const programmes = new Set<string>();
    projects.forEach(project => {
      const programmeName = project.programme_name || 'No Programme';
      programmes.add(programmeName);
    });
    return Array.from(programmes).sort();
  };

  // Filter projects by selected programmes - show all if none selected
  const filterProjectsByProgrammes = (projects: ProjectWithPortfolio[], portfolioName: string) => {
    const selectedForPortfolio = selectedProgrammes[portfolioName];
    if (!selectedForPortfolio || selectedForPortfolio.length === 0) {
      return projects; // Show all if none selected (default behavior)
    }
    return projects.filter(project => {
      const programmeName = project.programme_name || 'No Programme';
      return selectedForPortfolio.includes(programmeName);
    });
  };

  // Handle programme selection toggle
  const handleProgrammeToggle = (portfolioName: string, programmeValue: string[]) => {
    setSelectedProgrammes(prev => ({
      ...prev,
      [portfolioName]: programmeValue
    }));
  };
  const activeProjectsByPortfolio = groupProjectsByPortfolio(localActiveProjects);
  const archivedProjectsByPortfolio = groupProjectsByPortfolio(localArchivedProjects);
  const onHoldProjectsByPortfolio = groupProjectsByPortfolio(localOnHoldProjects);
  const handleAddProject = (newProjectName: string) => {
    const newProject: ProjectWithPortfolio = {
      id: UUID.v4(),
      name: newProjectName,
      chapterId: chapterId,
      lastTested: null,
      isArchived: false,
      metrics: {
        sus: [],
        easeOfUse: [],
        lookAndFeel: [],
        userNeeds: [],
        nps: []
      }
    };
    setLocalActiveProjects([...localActiveProjects, newProject]);
    Sonner.toast(`Project "${newProjectName}" has been added to the chapter`);
    setIsAddingProject(false);
  };
  const renderPortfolioAccordion = (portfolioName: string, projects: ProjectWithPortfolio[], isArchived = false) => {
    const programmes = getPortfolioProgrammes(projects);
    const filteredProjects = filterProjectsByProgrammes(projects, portfolioName);
    return <AccordionItem key={portfolioName} value={portfolioName}>
        <AccordionTrigger className="font-semibold text-gray-500 text-lg px-[16px] bg-gray-50 py-[16px] text-left">
          {portfolioName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
        </AccordionTrigger>
        <AccordionContent>
          {/* Portfolio Metrics Cards - only show for active projects and if not "No Portfolio" */}
          {!isArchived && portfolioName !== 'No Portfolio' && <PortfolioMetricsCards portfolioName={portfolioName} chapterId={chapterId} selectedYearId={selectedYearId} selectedQuarterId={selectedQuarterId} />}
          
          {/* Programme Filter Row - only show if there are multiple programmes */}
          {programmes.length > 1 && <div className="mb-2 pt-2">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="font-medium text-gray-700">Filter by:</span>
                <ToggleGroup type="multiple" value={selectedProgrammes[portfolioName] || []} onValueChange={value => handleProgrammeToggle(portfolioName, value)} className="flex-wrap justify-start">
                  {programmes.map(programme => <ToggleGroupItem key={programme} value={programme} variant="outline" size="sm" className="bg-gray-100 text-gray-400 border-none hover:bg-gray-200 hover:text-gray-600 data-[state=on]:bg-gray-300 data-[state=on]:text-gray-600 text-xs rounded-lg px-2 py-0.5 h-6">
                      {programme}
                    </ToggleGroupItem>)}
                </ToggleGroup>
              </div>
            </div>}
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
            {filteredProjects.map(project => <ProjectCard key={project.id} project={project} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />)}
          </div>
        </AccordionContent>
      </AccordionItem>;
  };
  return <>
      <div className="mb-12">
        {isAddingProject && <ProjectForm chapterId={chapterId} onSubmit={handleAddProject} onCancel={() => setIsAddingProject(false)} />}
        
        <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
          Active Projects ({localActiveProjects.length})
        </h2>
        {Object.keys(activeProjectsByPortfolio).length > 0 ? <Accordion type="multiple" className="space-y-4">
            {Object.entries(activeProjectsByPortfolio).sort(([a], [b]) => {
          // Sort portfolios alphabetically, but put "No Portfolio" last
          if (a === 'No Portfolio') return 1;
          if (b === 'No Portfolio') return -1;
          return a.localeCompare(b);
        }).map(([portfolioName, projects]) => renderPortfolioAccordion(portfolioName, projects))}
          </Accordion> : <div className="bg-white border border-gray-200 p-8 text-center rounded-lg">
            <p className="text-neutral-600 mb-4">No projects in this chapter yet.</p>
          </div>}
      </div>
      
      {Object.keys(onHoldProjectsByPortfolio).length > 0 && <div>
          <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
            Projects On Hold ({localOnHoldProjects.length})
          </h2>
          <Accordion type="multiple" className="space-y-4">
            {Object.entries(onHoldProjectsByPortfolio).sort(([a], [b]) => {
          if (a === 'No Portfolio') return 1;
          if (b === 'No Portfolio') return -1;
          return a.localeCompare(b);
        }).map(([portfolioName, projects]) => renderPortfolioAccordion(portfolioName, projects, true))}
          </Accordion>
        </div>}

      {Object.keys(archivedProjectsByPortfolio).length > 0 && <div className="mt-12">
          <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
            Archived Projects ({localArchivedProjects.length})
          </h2>
          <Accordion type="multiple" className="space-y-4">
            {Object.entries(archivedProjectsByPortfolio).sort(([a], [b]) => {
          if (a === 'No Portfolio') return 1;
          if (b === 'No Portfolio') return -1;
          return a.localeCompare(b);
        }).map(([portfolioName, projects]) => renderPortfolioAccordion(portfolioName, projects, true))}
          </Accordion>
        </div>}
    </>;
};
export default ChapterProjects;