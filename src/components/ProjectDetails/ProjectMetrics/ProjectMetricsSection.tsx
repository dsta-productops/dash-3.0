
// @ts-nocheck
import React from "react";
import { Project } from "@/lib/types";
import { NavigateFunction } from "react-router-dom";
import NoTestingPlaceholder from "@/components/ProjectDetails/NoTestingPlaceholder";
import DetailedMetricsSection from "../DetailedMetricsSection";
import MetricTrendsSection from "@/components/ProjectDetails/MetricTrends/MetricTrendsSection";
import { useProjectMetrics } from "./useProjectMetrics";

interface ProjectMetricsSectionProps {
  project: Project;
  hasTestingData: boolean;
  testingType: 'all' | 'prototype' | 'system';
  navigate: NavigateFunction;
  yearStartDate?: string;
  yearEndDate?: string;
  systemSUS?: number | null;
  systemCSAT?: number | null;
  systemCSATScore?: number;
  systemCSATResponseCount?: number;
  systemLookAndFeel?: number | null;
  systemPerformance?: number | null;
  systemUserNeeds?: number | null;
  systemTotalUsers?: number;
  systemTotalSurveys?: number;
}

const ProjectMetricsSection: React.FC<ProjectMetricsSectionProps> = ({ 
  project, 
  hasTestingData, 
  testingType,
  navigate,
  yearStartDate,
  yearEndDate,
  systemSUS,
  systemCSAT,
  systemCSATScore,
  systemCSATResponseCount,
  systemLookAndFeel,
  systemPerformance,
  systemUserNeeds,
  systemTotalUsers,
  systemTotalSurveys
}) => {
  const { 
    customMetricsUsability,
    customMetricsDesirability,
    customMetricsOpsImpact,
    customMetricsOthers,
    projectMetrics, 
    isLoading, 
    handleAddCustomMetric,
    handleUpdateCustomMetric,
    handleDeleteCustomMetric
  } = useProjectMetrics(
    project, 
    testingType, 
    yearStartDate, 
    yearEndDate, 
    systemSUS, 
    systemCSAT,
    systemCSATScore,
    systemCSATResponseCount,
    systemLookAndFeel,
    systemPerformance,
    systemUserNeeds,
    systemTotalUsers,
    systemTotalSurveys
  );

  // Always show detailed metrics section, even with no testing data
  // This allows users to add custom metrics regardless of testing status
  return (
    <>
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
          <div className="h-32 bg-gray-100 animate-pulse rounded-lg"></div>
        </div>
      ) : (
        <>
          {/* Always show Detailed Metrics Section - even with no testing data */}
          <DetailedMetricsSection
            project={project}
            projectMetrics={projectMetrics || {
              totalTests: 0,
              totalUsers: 0,
              latestSUS: 0,
              latestCSAT: 0,
              latestCSATScore: 0,
              csatResponseCount: 0,
              latestEaseOfUse: 0,
              latestLookAndFeel: 0,
              latestPerformance: 0,
              latestUserNeeds: 0,
              latestNPS: undefined
            }}
            customMetricsUsability={customMetricsUsability}
            customMetricsDesirability={customMetricsDesirability}
            customMetricsOpsImpact={customMetricsOpsImpact}
            customMetricsOthers={customMetricsOthers}
            testingType={testingType}
            onAddCustomMetric={handleAddCustomMetric}
            onUpdateCustomMetric={handleUpdateCustomMetric}
            onDeleteCustomMetric={handleDeleteCustomMetric}
          />
          
          {/* Only show Metric Trends Section if there's testing data */}
          {hasTestingData && projectMetrics && projectMetrics.totalTests > 0 && (
            <div className="mt-8">
              <MetricTrendsSection 
                project={project} 
                testingType={testingType}
                yearStartDate={yearStartDate}
                yearEndDate={yearEndDate}
              />
            </div>
          )}
          
          {/* Show placeholder only if no testing data at all */}
          {!hasTestingData && (
            <div className="mt-8">
              <NoTestingPlaceholder navigate={navigate} />
            </div>
          )}
        </>
      )}
    </>
  );
};

export default ProjectMetricsSection;
