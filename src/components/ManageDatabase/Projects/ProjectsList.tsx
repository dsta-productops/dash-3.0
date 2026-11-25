// @ts-nocheck
import React, { useState } from "react";
import { getSupportModalityTooltip } from "@/lib/utils/supportModality";
import { Link } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import TooltipHelper from "@/components/ui/TooltipHelper";
import ProjectActionsCell from "./ProjectActionsCell";
import SortIcon from "@/components/ui/SortIcon";
interface Project {
  id: string;
  name: string;
  chapterName: string;
  chapter_id: string;
  lastTested?: string;
  isArchived: boolean;
  projectStatus: 'active' | 'on_hold' | 'archived';
  uxTeamMembers?: string[];
  vendor_ux_team_size?: number;
  programme_name?: string;
  portfolio_name?: string;
  support_modality?: string[];
}
type SortField = 'name' | 'chapterName' | 'lastTested' | 'isArchived' | 'vendor_ux_team_size' | 'programme_name' | 'portfolio_name' | 'support_modality';

// Helper function to map support modality to number
const getSupportModalityNumber = (modality: string): number => {
  if (modality.includes('Strategic')) return 1;
  if (modality.includes('High')) return 2;
  if (modality.includes('Medium')) return 3;
  if (modality.includes('Low') && !modality.includes('Very')) return 4;
  if (modality.includes('Very Low')) return 5;
  return 3;
};

// Use shared modality tooltip
const getSupportModalityDescription = (number: number) => {
  return getSupportModalityTooltip(number);
};
type SortOrder = 'asc' | 'desc';
interface ProjectsListProps {
  projects: Project[];
  isLoading: boolean;
  onRename: (project: Project) => void;
  onArchiveStateChange: (project: Project) => void;
  onDeleted?: () => void;
}
const ProjectsList: React.FC<ProjectsListProps> = ({
  projects,
  isLoading,
  onRename,
  onArchiveStateChange,
  onDeleted
}) => {
  const [sortField, setSortField] = useState<SortField | null>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };
  const sortedProjects = React.useMemo(() => {
    if (!sortField) return projects;
    return [...projects].sort((a, b) => {
      if (sortField === 'isArchived') {
        const statusOrder = { active: 0, on_hold: 1, archived: 2 };
        const comparison = (statusOrder[a.projectStatus] || 0) - (statusOrder[b.projectStatus] || 0);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'lastTested') {
        if (!a.lastTested) return sortOrder === 'asc' ? 1 : -1;
        if (!b.lastTested) return sortOrder === 'asc' ? -1 : 1;
        const dateA = new Date(a.lastTested);
        const dateB = new Date(b.lastTested);
        const comparison = dateA.getTime() - dateB.getTime();
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'vendor_ux_team_size') {
        const aSize = a.vendor_ux_team_size || 0;
        const bSize = b.vendor_ux_team_size || 0;
        const comparison = aSize - bSize;
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'programme_name') {
        const aProgramme = a.programme_name || '';
        const bProgramme = b.programme_name || '';
        const comparison = aProgramme.localeCompare(bProgramme);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'portfolio_name') {
        const aPortfolio = a.portfolio_name || '';
        const bPortfolio = b.portfolio_name || '';
        const comparison = aPortfolio.localeCompare(bPortfolio);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'support_modality') {
        const aModality = a.support_modality && a.support_modality.length > 0 ? Math.min(...a.support_modality.map(getSupportModalityNumber)) : 999; // Push empty values to the end
        const bModality = b.support_modality && b.support_modality.length > 0 ? Math.min(...b.support_modality.map(getSupportModalityNumber)) : 999; // Push empty values to the end
        const comparison = aModality - bModality;
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'name') {
        const comparison = a.name.localeCompare(b.name);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      if (sortField === 'chapterName') {
        const comparison = a.chapterName.localeCompare(b.chapterName);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      return 0;
    });
  }, [projects, sortField, sortOrder]);
  return <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead onClick={() => handleSort('name')} className="min-w-[150px] cursor-pointer bg-gray-200">
              <div className="flex items-center  font-semibold">
                Project Name
                <SortIcon active={sortField === 'name'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('programme_name')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center font-semibold">
                Programme
                <SortIcon active={sortField === 'programme_name'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('portfolio_name')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center font-semibold">
                Portfolio
                <SortIcon active={sortField === 'portfolio_name'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('chapterName')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center font-semibold">
                Chapter
                <SortIcon active={sortField === 'chapterName'} />
              </div>
            </TableHead>
            <TableHead className=" bg-gray-200 font-semibold">UX Team</TableHead>
            <TableHead onClick={() => handleSort('vendor_ux_team_size')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center bg-gray-200 py-[8px] font-semibold">
                Vendor UX Team Size
                <SortIcon active={sortField === 'vendor_ux_team_size'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('support_modality')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center font-semibold">
                Support Modality
                <SortIcon active={sortField === 'support_modality'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('lastTested')} className="cursor-pointer bg-gray-200">
              <div className="flex items-center font-semibold">
                Last Tested
                <SortIcon active={sortField === 'lastTested'} />
              </div>
            </TableHead>
            <TableHead onClick={() => handleSort('isArchived')} className="text-left cursor-pointer bg-gray-200 font-semibold">
              <div className="flex items-center">
                Status
                <SortIcon active={sortField === 'isArchived'} />
              </div>
            </TableHead>
            <TableHead className="text-left bg-gray-200 font-semibold">
          </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? <TableRow>
               <TableCell colSpan={10} className="text-center py-10">
                Loading projects...
              </TableCell>
            </TableRow> : sortedProjects.length > 0 ? sortedProjects.map(project => <TableRow key={project.id}>
                <TableCell className="font-medium text-left">
                  <Link to={`/project/${project.id}`} className="text-[#1b65f8] hover:underline text-left">
                    {project.name}
                  </Link>
                </TableCell>
                <TableCell className="text-left text-sm">{project.programme_name || '-'}</TableCell>
                <TableCell className="text-left text-sm">{project.portfolio_name || '-'}</TableCell>
                <TableCell className="text-left text-sm">{project.chapterName}</TableCell>
                <TableCell className="text-left w-80 text-sm">
                  {project.uxTeamMembers && project.uxTeamMembers.length > 0 ? project.uxTeamMembers.join(', ') : '-'}
                </TableCell>
                <TableCell className="text-left text-sm">
                  {project.vendor_ux_team_size || '-'}
                </TableCell>
                <TableCell className="text-left text-sm">
                  <div className="flex items-center gap-1">
                    {project.support_modality && project.support_modality.length > 0 ? (
                      project.support_modality.map((modality, index) => {
                        const modalityNumber = getSupportModalityNumber(modality);
                        const modalityInfo = getSupportModalityDescription(modalityNumber);
                        return (
                          <TooltipHelper
                            key={index}
                            content={modalityInfo}
                          >
                            <div className="flex items-center justify-center w-5 h-5 rounded-full bg-gray-400 text-white font-semibold text-xs cursor-pointer hover:bg-gray-500">
                              {modalityNumber}
                            </div>
                          </TooltipHelper>
                        );
                      })
                    ) : (
                      "-"
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-left text-sm">
                  {project.lastTested ? new Date(project.lastTested).toLocaleDateString() : '-'}
                </TableCell>
                <TableCell className="text-left">
                  {(() => {
                    const status = project.projectStatus || (project.isArchived ? 'archived' : 'active');
                    if (status === 'archived') return <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded-full text-xs">Archived</span>;
                    if (status === 'on_hold') return <span className="bg-gray-200 text-gray-700 px-2 py-1 rounded-full text-xs">On Hold</span>;
                    return <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs">Active</span>;
                  })()}
                </TableCell>
                <TableCell className="text-center space-x-2">
                  <ProjectActionsCell project={project} onRename={onRename} onArchiveStateChange={onArchiveStateChange} onDeleted={onDeleted} />
                </TableCell>
              </TableRow>) : <TableRow>
              <TableCell colSpan={10} className="text-center py-10">
                No projects found. Click 'Add Project' to create one.
              </TableCell>
            </TableRow>}
        </TableBody>
      </Table>
    </div>;
};
export default ProjectsList;