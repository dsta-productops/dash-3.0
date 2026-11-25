// @ts-nocheck
import React from "react";
import { Button } from "@/components/ui/button";
import { Chapter } from "@/lib/types";
import { useNavigate } from "react-router-dom";
import { useChapterChartData } from "@/hooks/useChapterChartData";
import ProjectMetricsChart from "./ProjectMetricsChart";
interface ChapterChartsProps {
  chapter: Chapter;
}
const ChapterCharts: React.FC<ChapterChartsProps> = ({
  chapter
}) => {
  const navigate = useNavigate();
  const {
    projectsChartData,
    isLoading,
    error
  } = useChapterChartData(chapter);

  // Filter only active digital projects
  const activeDigitalProjects = chapter.projects.filter(p => !p.isArchived && p.project_type !== 'non-digital');
  const handleViewProject = (projectId: string) => {
    navigate(`/project/${projectId}`);
  };

  // Loading state
  if (isLoading) {
    return <div className="space-y-12">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="h-40 flex items-center justify-center">
            <p className="text-gray-500">Loading project metrics...</p>
          </div>
        </div>
      </div>;
  }

  // Error state
  if (error) {
    return <div className="space-y-12">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="h-40 flex items-center justify-center">
            <p className="text-gray-500">Failed to load metrics data</p>
          </div>
        </div>
      </div>;
  }

  // Filter chart data to only include digital projects
  const digitalProjectsChartData = projectsChartData.filter(project => {
    const originalProject = chapter.projects.find(p => p.id === project.projectId);
    return originalProject && originalProject.project_type !== 'non-digital';
  });

  // First render digital projects with chart data
  const digitalProjectsWithData = digitalProjectsChartData.filter(project => project.data.length > 0);
  const digitalProjectsWithoutData = digitalProjectsChartData.filter(project => project.data.length === 0);
  return <div className="space-y-12">
      {/* First render digital projects with chart data */}
      {digitalProjectsWithData.map(project => {
      // Format date
      const formattedDate = project.lastTested ? new Date(project.lastTested).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      }) : "Not tested yet";
      return <div key={project.projectId} className="bg-white border border-gray-300 rounded-lg p-6">
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <div className="flex items-center">
                  <h3 className="text-xl font-semibold text-neutral-900 mr-3">{project.projectName}</h3>
                  <span className="text-sm text-gray-500">
                    • Last tested {formattedDate}
                  </span>
                </div>
                <Button variant="outline" onClick={() => handleViewProject(project.projectId)} className="hover:bg-gray-200">
                  View Details
                </Button>
              </div>
            </div>
            
            <div>
              {/* Metrics Trends Chart - Only showing SUS and CSAT from both prototype and system testing */}
              <div>
                <h4 className="text-lg font-semibold mb-2">Metrics Trends</h4>
                <ProjectMetricsChart data={project.data} />
              </div>
            </div>
          </div>;
    })}
      
      {/* Then render digital projects without chart data */}
      {digitalProjectsWithoutData.map(project => <div key={project.projectId} className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <div className="flex items-center">
                <h3 className="text-xl font-semibold text-neutral-900 mr-3">{project.projectName}</h3>
                <span className="text-sm text-gray-500">
                  • No test data available
                </span>
              </div>
              <Button variant="outline" onClick={() => handleViewProject(project.projectId)} className="hover:bg-gray-200">
                View Details
              </Button>
            </div>
            
            <div className="h-40 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-gray-500">No metrics data available for this project</p>
            </div>
          </div>
        </div>)}
      
      {/* Show message if no active digital projects */}
      {activeDigitalProjects.length === 0 && <div className="bg-white border border-gray-200 rounded-lg p-6 text-center">
          <h3 className="text-lg font-semibold mb-4">No Active Digital Projects</h3>
          <p className="text-gray-500">
            There are no active digital projects in this chapter to display charts for.
          </p>
        </div>}
    </div>;
};
export default ChapterCharts;