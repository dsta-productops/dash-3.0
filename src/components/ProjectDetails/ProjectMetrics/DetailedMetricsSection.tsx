
import React from "react";
import { Project, CustomMetric } from "@/lib/types";
import MetricCards from "@/components/ProjectDetails/MetricCards";

interface DetailedMetricsSectionProps {
  project: Project;
  projectMetrics: any;
  customMetrics: CustomMetric[];
  testingType: 'all' | 'prototype' | 'system';
  onAddCustomMetric: (category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onUpdateCustomMetric: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all') => void;
  onDeleteCustomMetric: (id: string) => void;
}

const DetailedMetricsSection: React.FC<DetailedMetricsSectionProps> = ({
  project,
  projectMetrics,
  customMetrics,
  testingType,
  onAddCustomMetric,
  onUpdateCustomMetric,
  onDeleteCustomMetric
}) => {
  // Format number to display with one decimal place
  const formatScore = (score: number): string => {
    if (!score && score !== 0) return '0.0';
    return score.toFixed(1);
  };

  // Format CSAT percentage with one decimal place
  const formatCSAT = (value: number): string => {
    if (!value && value !== 0) return '0.0%';
    return `${value.toFixed(1)}%`;
  };
  
  // Get the correct CSAT value based on special case or normal calculation
  const getCSATValue = () => {
    console.log(`Formatting CSAT value: ${projectMetrics.latestCSAT}`);
    return formatCSAT(projectMetrics.latestCSAT);
  };
  
  // Debug log for all metrics
  React.useEffect(() => {
    if (projectMetrics) {
      console.log(`DetailedMetricsSection - Current metrics for ${testingType} testing:`, {
        totalTests: projectMetrics.totalTests,
        totalUsers: projectMetrics.totalUsers,
        latestSUS: projectMetrics.latestSUS,
        latestCSAT: projectMetrics.latestCSAT,
        latestEaseOfUse: projectMetrics.latestEaseOfUse,
        latestLookAndFeel: projectMetrics.latestLookAndFeel,
        latestPerformance: projectMetrics.latestPerformance,
        latestUserNeeds: projectMetrics.latestUserNeeds
      });
    }
  }, [projectMetrics, testingType]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-neutral-900 text-left">Detailed Metrics</h2>
      
      {/* Summary Statistics */}
      <div className="flex flex-wrap gap-4 mb-6 text-center">
        <div className="bg-white border border-gray-200 p-4 rounded-lg flex-1">
          <div className="text-3xl font-bold text-neutral-900">{projectMetrics.totalTests}</div>
          <div className="text-neutral-600 mt-1">{testingType === 'all' ? 'Total Tests' : `${testingType[0].toUpperCase() + testingType.slice(1)} Tests`}</div>
        </div>
        <div className="bg-white border border-gray-200 p-4 rounded-lg flex-1">
          <div className="text-3xl font-bold text-neutral-900">{projectMetrics.totalUsers}</div>
          <div className="text-neutral-600 mt-1">Test Users</div>
        </div>
        <div className="bg-white border border-gray-200 p-4 rounded-lg flex-1">
          <div className="text-3xl font-bold text-neutral-900">
            {getCSATValue()}
          </div>
          <div className="text-neutral-600 mt-1">CSAT Index</div>
        </div>
      </div>
      
      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricCards 
          project={project} 
          projectMetrics={projectMetrics}
          testingType={testingType} 
          customMetrics={customMetrics} 
          onAddCustomMetric={onAddCustomMetric}
          onUpdateCustomMetric={onUpdateCustomMetric}
          onDeleteCustomMetric={onDeleteCustomMetric}
        />
      </div>
    </div>
  );
};

export default DetailedMetricsSection;
