
// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { Project } from "@/lib/types";
import ProjectCard from "../ui/ProjectCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import ProgrammeMetricsCards from "./ProgrammeMetricsCards";
import { fiscalYears } from "@/lib/data/fiscalYears";

interface ChapterProgrammesProps {
  chapterId: string;
  selectedYearId: string;
  selectedQuarterId: string | null;
}

interface ProjectWithProgramme extends Project {
  programme_name?: string;
  portfolio_name?: string;
  programmeId?: string;
}

const ChapterProgrammes: React.FC<ChapterProgrammesProps> = ({
  chapterId,
  selectedYearId,
  selectedQuarterId
}) => {
  const [activeByProgramme, setActiveByProgramme] = useState<Record<string, ProjectWithProgramme[]>>({});
  const [onHoldByProgramme, setOnHoldByProgramme] = useState<Record<string, ProjectWithProgramme[]>>({});
  const [archivedByProgramme, setArchivedByProgramme] = useState<Record<string, ProjectWithProgramme[]>>({});
  const [programmeIdMap, setProgrammeIdMap] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [openAccordions, setOpenAccordions] = useState<Record<string, string[]>>({});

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
    const fetchData = async () => {
      try {
        setIsLoading(true);

        const { data: projectsData, error } = await supabase
          .from('projects')
          .select('*, programmes(id, name)')
          .eq('chapter_id', chapterId);

        if (error) throw error;

        const projects: ProjectWithProgramme[] = (projectsData || []).map(p => ({
          id: p.id,
          name: p.name,
          chapterId: p.chapter_id,
          isArchived: p.is_archived || false,
          project_status: p.project_status || 'active',
          project_type: p.project_type,
          lastTested: null,
          programme_name: p.programmes?.name || p.programme_name || null,
          programmeId: p.programme_id || null,
          portfolio_name: p.portfolio_name || null,
          metrics: { sus: [], easeOfUse: [], lookAndFeel: [], userNeeds: [], nps: [] }
        }));

        const groupByProgramme = (list: ProjectWithProgramme[]) => {
          const grouped: Record<string, ProjectWithProgramme[]> = {};
          list.forEach(project => {
            const key = project.programme_name || 'No Programme';
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(project);
          });
          // Sort projects within each group alphabetically
          Object.values(grouped).forEach(arr => arr.sort((a, b) => a.name.localeCompare(b.name)));
          return grouped;
        };

        // Build programme name -> id map
        const idMap: Record<string, string> = {};
        (projectsData || []).forEach(p => {
          const name = p.programmes?.name || p.programme_name;
          const id = p.programme_id;
          if (name && id) idMap[name] = id;
        });
        setProgrammeIdMap(idMap);

        const active = groupByProgramme(projects.filter(p => !p.isArchived && p.project_status === 'active'));
        const onHold = groupByProgramme(projects.filter(p => p.project_status === 'on_hold'));
        const archived = groupByProgramme(projects.filter(p => p.isArchived || p.project_status === 'archived'));

        setActiveByProgramme(active);
        setOnHoldByProgramme(onHold);
        setArchivedByProgramme(archived);

        // Initialize open accordions - collapsed by default
        setOpenAccordions(prev => ({
          active: prev.active || [],
          onHold: prev.onHold || [],
          archived: prev.archived?.length ? prev.archived : Object.keys(archived),
        }));
      } catch (err) {
        console.error("Error fetching programmes data:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [chapterId]);

  const sortedEntries = (grouped: Record<string, ProjectWithProgramme[]>) =>
    Object.entries(grouped).sort(([a], [b]) => {
      if (a === 'No Programme') return 1;
      if (b === 'No Programme') return -1;
      return a.localeCompare(b);
    });

  const totalActive = Object.values(activeByProgramme).reduce((sum, arr) => sum + arr.length, 0);
  const totalOnHold = Object.values(onHoldByProgramme).reduce((sum, arr) => sum + arr.length, 0);
  const totalArchived = Object.values(archivedByProgramme).reduce((sum, arr) => sum + arr.length, 0);

  if (isLoading) {
    return (
      <div className="space-y-8">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="space-y-4">
            <div className="h-8 bg-gray-200 animate-pulse rounded w-48"></div>
            <div className="bg-gray-100 animate-pulse rounded-lg h-24"></div>
          </div>
        ))}
      </div>
    );
  }

  if (totalActive === 0 && totalOnHold === 0 && totalArchived === 0) {
    return (
      <div className="bg-white border border-gray-200 p-8 text-center rounded-lg">
        <p className="text-neutral-600 mb-4">No programmes found in this chapter.</p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-12">
        <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
          Active Projects ({totalActive})
        </h2>
        {Object.keys(activeByProgramme).length > 0 ? (
          <Accordion type="multiple" className="space-y-4" value={openAccordions.active || []} onValueChange={(val) => setOpenAccordions(prev => ({ ...prev, active: val }))}>
            {sortedEntries(activeByProgramme).map(([programmeName, projects]) => (
              <AccordionItem key={programmeName} value={programmeName}>
                <AccordionTrigger className="font-semibold text-gray-500 text-lg px-[16px] bg-gray-50 py-[16px] text-left">
                  {programmeName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
                </AccordionTrigger>
                <AccordionContent>
                  {programmeName !== 'No Programme' && programmeIdMap[programmeName] && (
                    <ProgrammeMetricsCards
                      programmeId={programmeIdMap[programmeName]}
                      selectedYearId={selectedYearId}
                      selectedQuarterId={selectedQuarterId}
                    />
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    {projects.map(project => (
                      <ProjectCard key={project.id} project={project} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        ) : (
          <div className="bg-white border border-gray-200 p-8 text-center rounded-lg">
            <p className="text-neutral-600 mb-4">No active projects in this chapter.</p>
          </div>
        )}
      </div>

      {Object.keys(onHoldByProgramme).length > 0 && (
        <div>
          <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
            Projects On Hold ({totalOnHold})
          </h2>
          <Accordion type="multiple" className="space-y-4" value={openAccordions.onHold || []} onValueChange={(val) => setOpenAccordions(prev => ({ ...prev, onHold: val }))}>
            {sortedEntries(onHoldByProgramme).map(([programmeName, projects]) => (
              <AccordionItem key={programmeName} value={programmeName}>
                <AccordionTrigger className="font-semibold text-gray-500 text-lg px-[16px] bg-gray-50 py-[16px] text-left">
                  {programmeName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    {projects.map(project => (
                      <ProjectCard key={project.id} project={project} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}

      {Object.keys(archivedByProgramme).length > 0 && (
        <div className="mt-12">
          <h2 className="text-xl font-semibold text-neutral-900 mb-6 text-left">
            Archived Projects ({totalArchived})
          </h2>
          <Accordion type="multiple" className="space-y-4" value={openAccordions.archived || []} onValueChange={(val) => setOpenAccordions(prev => ({ ...prev, archived: val }))}>
            {sortedEntries(archivedByProgramme).map(([programmeName, projects]) => (
              <AccordionItem key={programmeName} value={programmeName}>
                <AccordionTrigger className="font-semibold text-gray-500 text-lg px-[16px] bg-gray-50 py-[16px] text-left">
                  {programmeName} ({projects.length} {projects.length === 1 ? 'project' : 'projects'})
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    {projects.map(project => (
                      <ProjectCard key={project.id} project={project} filterStartDate={filterStartDate} filterEndDate={filterEndDate} />
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}
    </>
  );
};

export default ChapterProgrammes;
