
// @ts-nocheck
import React from "react";
import { Project } from "@/lib/types";
import { NavigateFunction } from "react-router-dom";
import NoTestingPlaceholder from "@/components/ProjectDetails/NoTestingPlaceholder";
import DetailedMetricsSection from "./ProjectMetrics/DetailedMetricsSection";
import { useProjectMetrics } from "./ProjectMetrics/useProjectMetrics";
import MetricTrendsSection from "@/components/ProjectDetails/MetricTrends/MetricTrendsSection";

interface ProjectMetricsSectionProps {
  project: Project;
  hasTestingData: boolean;
  testingType: 'all' | 'prototype' | 'system';
  navigate: NavigateFunction;
}

const ProjectMetricsSection: React.FC<ProjectMetricsSectionProps> = ({ 
  project, 
  hasTestingData, 
  testingType,
  navigate
}) => {
  const { 
    customMetrics, 
    projectMetrics, 
    isLoading, 
    handleAddCustomMetric,
    handleUpdateCustomMetric,
    handleDeleteCustomMetric
  } = useProjectMetrics(project, testingType);

  // If there's no testing data at all, show the placeholder
  if (!hasTestingData) {
    return <NoTestingPlaceholder navigate={navigate} />;
  }

  // If there's testing data but none for the selected type, show a different message
  if (projectMetrics && projectMetrics.totalTests === 0) {
    return (
      <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
        <p className="text-neutral-600">
          No {testingType} testing data available for this project.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
        </div>
      ) : projectMetrics ? (
        <>
          {/* Detailed Metrics Section */}
          <DetailedMetricsSection
            project={project}
            projectMetrics={projectMetrics}
            customMetrics={customMetrics}
            testingType={testingType}
            onAddCustomMetric={handleAddCustomMetric}
            onUpdateCustomMetric={handleUpdateCustomMetric}
            onDeleteCustomMetric={handleDeleteCustomMetric}
          />
          
          {/* Metric Trends Section */}
          <MetricTrendsSection project={project} testingType={testingType} />
        </>
      ) : (
        <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
          <p className="text-neutral-600">No metrics data available</p>
        </div>
      )}
    </div>
  );
};

export default ProjectMetricsSection;
