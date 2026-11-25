
import React from "react";
import { Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
interface ProjectTestCardProps {
  project: Project & {
    chapterName?: string;
    testDateRange?: string;
  };
  className?: string;
  onViewProject?: (projectId: string) => void;
  hideMetrics?: string[];
  buttonText?: string;
}
const ProjectTestCard: React.FC<ProjectTestCardProps> = ({
  project,
  className,
  onViewProject,
  hideMetrics = [],
  buttonText = "View Project"
}) => {
  // Get most recent metrics
  const getLatestMetrics = () => {
    const isPrototype = project.testingType === "prototype";

    // Handle missing metrics data with dash "-"
    const sus = project.metrics.sus.length > 0 ? typeof project.metrics.sus[0]?.score === 'number' ? project.metrics.sus[0]?.score.toFixed(1) : project.metrics.sus[0]?.score : "-";
    const csat = project.metrics.lookAndFeel.length > 0 ? typeof project.metrics.lookAndFeel[0]?.score === 'number' ? Math.round(project.metrics.lookAndFeel[0]?.score * 20) : "-" : "-";
    const csatFixed = project.metrics.lookAndFeel.length > 0 ? typeof project.metrics.lookAndFeel[0]?.score === 'number' ? project.metrics.lookAndFeel[0]?.score.toFixed(1) : project.metrics.lookAndFeel[0]?.score : "-";
    const users = project.metrics.sus.length > 0 ? project.metrics.sus[0]?.testUsers : "-";
    return {
      sus,
      csat,
      csatFixed,
      users,
      isPrototype
    };
  };
  const metrics = getLatestMetrics();
  const handleClick = () => {
    if (onViewProject) {
      onViewProject(project.id);
    }
  };
  return <div className={cn("bg-white border border-gray-200 rounded-lg p-4", className)}>
      <div className="flex flex-col space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center mb-1">
              <h3 className="font-semibold text-neutral-900">{project.name}</h3>
              <span className="mx-2 text-gray-300">•</span>
              <span className="text-sm text-gray-600">{project.chapterName}</span>
            </div>
            
            <div className="flex items-center">
              <div className="text-sm text-gray-600 mr-2">
                {metrics.isPrototype ? "• Prototype Testing" : "• System Testing"}
              </div>
              {project.testDateRange && <>
                  <div className="mx-1 text-gray-300">•</div>
                  <div className="text-sm text-gray-600">{project.testDateRange}</div>
                </>}
            </div>
          </div>
          
          <Button variant="outline" onClick={handleClick} className="text-sm border-gray-400 font-normal hover:bg-gray-200">
            {buttonText}
          </Button>
        </div>
        
        <div className="flex flex-wrap items-center space-x-6">
          <div className="text-left">
            <div className="text-xs text-gray-500">
              {metrics.isPrototype ? "Projected SUS" : "SUS"}
            </div>
            <div className="font-bold ">{metrics.sus}</div>
          </div>
          
          {!hideMetrics.includes("csat") && <div className="text-left">
              <div className="text-xs text-gray-500">CSAT</div>
              <div className="font-bold">{metrics.csatFixed}/5</div>
            </div>}
          
          
          <div className="text-left">
            <div className="text-xs text-gray-500">Users</div>
            <div className="font-bold">{metrics.users}</div>
          </div>
        </div>
      </div>
    </div>;
};
export default ProjectTestCard;
