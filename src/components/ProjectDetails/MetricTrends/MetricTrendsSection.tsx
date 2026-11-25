
// @ts-nocheck
import React from "react";
import { Project } from "@/lib/types";
import SectionTitle from "@/components/ui/SectionTitle";
import MetricTrend from "./MetricTrend";
import { useTrendData } from "./useTrendData";

interface MetricTrendsSectionProps {
  project: Project;
  testingType: 'all' | 'prototype' | 'system';
  yearStartDate?: string;
  yearEndDate?: string;
}

const MetricTrendsSection: React.FC<MetricTrendsSectionProps> = ({ 
  project, 
  testingType,
  yearStartDate,
  yearEndDate
}) => {
  const { trendData, isLoading } = useTrendData(project.id, testingType, yearStartDate, yearEndDate);
  
  if (isLoading) {
    return (
      <div>
        <SectionTitle title="Metric Trends" />
        <div className="grid grid-cols-1 gap-6">
          <div className="h-64 bg-gray-100 animate-pulse rounded-lg"></div>
          <div className="h-64 bg-gray-100 animate-pulse rounded-lg"></div>
        </div>
      </div>
    );
  }
  
  // Check if there is any data at all
  if (!trendData || Object.values(trendData).every(arr => !arr || arr.length === 0)) {
    return (
      <div>
        <SectionTitle title="Metric Trends" />
        <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
          <p className="text-neutral-600">No trend data available for the selected period</p>
        </div>
      </div>
    );
  }
  
  // Prepare data for Key Performance Indicators chart - only SUS and CSAT Index
  const kpiMetrics = testingType === 'prototype' ? ["Projected SUS", "CSAT"] : ["SUS", "CSAT"];
  
  // Get all data for KPI chart and rename SUS to Projected SUS for prototype testing
  let kpiData = [];
  if (testingType === 'prototype') {
    // For prototype testing, rename SUS to Projected SUS
    kpiData = [
      ...(trendData.sus?.map(item => ({
        ...item,
        dataKey: "Projected SUS"
      })) || []), 
      ...(trendData.csat || [])
    ];
  } else {
    kpiData = [
      ...(trendData.sus || []), 
      ...(trendData.csat || [])
    ];
  }
  
  // Check if there's KPI data
  const hasKpiData = kpiData.length > 0;
  
  // Prepare data for Experience Metrics chart based on testing type
  let experienceData: any[] = [];
  let experienceMetrics: string[] = [];
  
  if (testingType === 'system') {
    experienceData = [
      ...(trendData.userNeeds || []),
      ...(trendData.systemPerformance || []),
      ...(trendData.lookAndFeel || [])
    ];
    experienceMetrics = ["Meet User Needs", "System Performance", "Look and Feel"];
  } else {
    experienceData = [
      ...(trendData.userNeeds || []),
      ...(trendData.easeOfUse || []),
      ...(trendData.lookAndFeel || [])
    ];
    experienceMetrics = ["Meet User Needs", "Ease of Use", "Look and Feel"];
  }
  
  // Check if there's experience data
  const hasExperienceData = experienceData.length > 0;
  
  // If neither chart has data, show no data message
  if (!hasKpiData && !hasExperienceData) {
    return (
      <div>
        <SectionTitle title="Metric Trends" />
        <div className="p-6 bg-gray-50 border border-gray-200 rounded-lg text-center">
          <p className="text-neutral-600">No trend data available for the selected period</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle title="Metric Trends" />
      <div className="grid grid-cols-1 gap-6">
        {hasKpiData && (
          <MetricTrend
            title="Key Performance Indicators"
            data={kpiData}
            metrics={kpiMetrics}
            formatAs="percentage"
            type="line"
            maxYValue={100} // Set max Y value to 100
          />
        )}
        
        {hasExperienceData && (
          <MetricTrend
            title="User Experience Metrics"
            data={experienceData}
            metrics={experienceMetrics}
            formatAs="rating"
            type="bar"
          />
        )}
      </div>
    </div>
  );
};

export default MetricTrendsSection;
