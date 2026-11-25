
import React from "react";
import { Project, CustomMetric } from "@/lib/types";
import UsabilityCard from "./cards/UsabilityCard";
import DesirabilityCard from "./cards/DesirabilityCard";
import UtilityCard from "./cards/UtilityCard";
import OthersCard from "./cards/OthersCard";

interface MetricCardsProps {
  project: Project;
  projectMetrics: any;
  testingType: 'all' | 'prototype' | 'system';
  customMetricsUsability: CustomMetric[];
  customMetricsDesirability: CustomMetric[];
  customMetricsOpsImpact: CustomMetric[];
  customMetricsOthers: CustomMetric[];
  onAddCustomMetric: (category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => void;
  onUpdateCustomMetric: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => void;
  onDeleteCustomMetric: (id: string, metricType: 'usability' | 'desirability' | 'ops_impact' | 'others') => void;
}

const MetricCards: React.FC<MetricCardsProps> = ({
  project,
  projectMetrics,
  testingType,
  customMetricsUsability,
  customMetricsDesirability,
  customMetricsOpsImpact,
  customMetricsOthers,
  onAddCustomMetric,
  onUpdateCustomMetric,
  onDeleteCustomMetric
}) => {
  return (
    <>
      <UtilityCard 
        project={project}
        projectMetrics={projectMetrics} 
        customMetrics={customMetricsOpsImpact}
        testingType={testingType}
        onAddCustomMetric={(category, value, testing_type, validated, lastValidatedDate) => 
          onAddCustomMetric(category, value, testing_type, 'ops_impact', validated, lastValidatedDate)}
        onUpdateCustomMetric={(id, category, value, testing_type, validated, lastValidatedDate) => 
          onUpdateCustomMetric(id, category, value, testing_type, 'ops_impact', validated, lastValidatedDate)}
        onDeleteCustomMetric={(id) => 
          onDeleteCustomMetric(id, 'ops_impact')}
      />
      <UsabilityCard 
        project={project} 
        projectMetrics={projectMetrics} 
        testingType={testingType}
        customMetrics={customMetricsUsability}
        onAddCustomMetric={(category, value, testing_type, validated, lastValidatedDate) => 
          onAddCustomMetric(category, value, testing_type, 'usability', validated, lastValidatedDate)}
        onUpdateCustomMetric={(id, category, value, testing_type, validated, lastValidatedDate) => 
          onUpdateCustomMetric(id, category, value, testing_type, 'usability', validated, lastValidatedDate)}
        onDeleteCustomMetric={(id) => 
          onDeleteCustomMetric(id, 'usability')}
      />
      <DesirabilityCard 
        project={project} 
        projectMetrics={projectMetrics}
        testingType={testingType}
        customMetrics={customMetricsDesirability}
        onAddCustomMetric={(category, value, testing_type, validated, lastValidatedDate) => 
          onAddCustomMetric(category, value, testing_type, 'desirability', validated, lastValidatedDate)}
        onUpdateCustomMetric={(id, category, value, testing_type, validated, lastValidatedDate) => 
          onUpdateCustomMetric(id, category, value, testing_type, 'desirability', validated, lastValidatedDate)}
        onDeleteCustomMetric={(id) => 
          onDeleteCustomMetric(id, 'desirability')}
      />
      <OthersCard 
        project={project}
        projectMetrics={projectMetrics}
        testingType={testingType}
        customMetrics={customMetricsOthers}
        onAddCustomMetric={(category, value, testing_type) => 
          onAddCustomMetric(category, value, testing_type, 'others')}
        onUpdateCustomMetric={(id, category, value, testing_type) => 
          onUpdateCustomMetric(id, category, value, testing_type, 'others')}
        onDeleteCustomMetric={(id) => 
          onDeleteCustomMetric(id, 'others')}
      />
    </>
  );
};

export default MetricCards;
