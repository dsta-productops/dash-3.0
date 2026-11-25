// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Project, CustomMetric } from "@/lib/types";
import MetricCards from "@/components/ProjectDetails/MetricCards";
import AIInsightsCard from "@/components/ProjectDetails/AIInsightsCard";
import { useToast } from "@/hooks/use-toast";
import { fetchObjectives, Objective } from "@/services/okrService";
import { fetchProjectTestingSessions } from "./TestingSessions/services/testingSessionsService";

interface DetailedMetricsSectionProps {
  project: Project;
  projectMetrics: any;
  customMetricsUsability: CustomMetric[];
  customMetricsDesirability: CustomMetric[];
  customMetricsOpsImpact: CustomMetric[];
  customMetricsOthers: CustomMetric[];
  testingType: 'all' | 'prototype' | 'system';
  isBaselineTab?: boolean;
  onAddCustomMetric: (category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => void;
  onUpdateCustomMetric: (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => void;
  onDeleteCustomMetric: (id: string, metricType: 'usability' | 'desirability' | 'ops_impact' | 'others') => void;
}

const DetailedMetricsSection: React.FC<DetailedMetricsSectionProps> = ({
  project,
  projectMetrics,
  customMetricsUsability,
  customMetricsDesirability,
  customMetricsOpsImpact,
  customMetricsOthers,
  testingType,
  isBaselineTab = false,
  onAddCustomMetric,
  onUpdateCustomMetric,
  onDeleteCustomMetric
}) => {
  const { toast } = useToast();

  const [okrSummary, setOkrSummary] = useState<string | undefined>(undefined);
  const [baselineMetrics, setBaselineMetrics] = useState<any | undefined>(undefined);

  useEffect(() => {
    if (isBaselineTab || !project?.id) return;
    const loadBaseline = async () => {
      try {
        const { pastSessions, ongoingSessions } = await fetchProjectTestingSessions(project.id);
        const baselineSessions = [...ongoingSessions, ...pastSessions].filter(s => s.testing_type === 'baseline');
        if (baselineSessions.length === 0) {
          setBaselineMetrics(undefined);
          return;
        }
        let totalUsers = 0, totalSUS = 0, susUsers = 0, totalCSAT = 0, csatUsers = 0;
        let lf = 0, lfC = 0, perf = 0, perfC = 0, un = 0, unC = 0, eou = 0, eouC = 0;
        baselineSessions.forEach(s => {
          const u = s.testUsers || s.participantCount || 0;
          totalUsers += u;
          if (s.metrics?.sus != null && u > 0) { totalSUS += s.metrics.sus * u; susUsers += u; }
          if (s.metrics?.csatPercent != null && u > 0) { totalCSAT += s.metrics.csatPercent * u; csatUsers += u; }
          if (s.metrics?.lookAndFeel > 0) { lf += s.metrics.lookAndFeel; lfC++; }
          if (s.metrics?.performance > 0) { perf += s.metrics.performance; perfC++; }
          if (s.metrics?.userNeeds > 0) { un += s.metrics.userNeeds; unC++; }
          if (s.metrics?.easeOfUse > 0) { eou += s.metrics.easeOfUse; eouC++; }
        });
        setBaselineMetrics({
          totalTests: baselineSessions.length,
          totalUsers,
          sus: susUsers > 0 ? totalSUS / susUsers : undefined,
          csat: csatUsers > 0 ? totalCSAT / csatUsers : undefined,
          csatResponseCount: csatUsers,
          lookAndFeel: lfC > 0 ? lf / lfC : undefined,
          performance: perfC > 0 ? perf / perfC : undefined,
          userNeeds: unC > 0 ? un / unC : undefined,
          easeOfUse: eouC > 0 ? eou / eouC : undefined,
        });
      } catch (e) {
        console.error("Failed to load baseline metrics for AI comparison:", e);
        setBaselineMetrics(undefined);
      }
    };
    loadBaseline();
  }, [project?.id, isBaselineTab]);


  useEffect(() => {
    const loadOkrData = async () => {
      const objectives = await fetchObjectives(project.id);
      if (objectives.length > 0) {
        const summary = objectives.map((obj: Objective) => {
          const krList = obj.key_results?.map(kr => 
            `  - KR: ${kr.title} | Status: ${kr.status} | Confidence: ${kr.confidence}`
          ).join('\n') || '';
          return `Objective: ${obj.title} | Status: ${obj.status} | Confidence: ${obj.confidence}${obj.due_date ? ` | Due: ${new Date(obj.due_date).toLocaleDateString()}` : ''}${krList ? '\n' + krList : ''}`;
        }).join('\n');
        setOkrSummary(summary);
      }
    };
    loadOkrData();
  }, [project.id]);

  const formatScore = (score: number): string => {
    if (!score && score !== 0) return '0.0';
    return score.toFixed(1);
  };

  const formatCSAT = (value: number): string => {
    if (!value && value !== 0) return '0.0%';
    return `${value.toFixed(1)}%`;
  };

  const getCSATValue = () => {
    return formatCSAT(projectMetrics.latestCSAT);
  };

  const handleAddCustomMetric = async (category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => {
    try {
      await onAddCustomMetric(category, value, testingType, metricType, validated, lastValidatedDate);
      toast({
        title: "Success",
        description: `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} metric "${category}" added successfully.`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add custom metric. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleUpdateCustomMetric = async (id: string, category: string, value: string, testingType: 'prototype' | 'system' | 'all', metricType: 'usability' | 'desirability' | 'ops_impact' | 'others', validated?: boolean, lastValidatedDate?: Date) => {
    try {
      await onUpdateCustomMetric(id, category, value, testingType, metricType, validated, lastValidatedDate);
      toast({
        title: "Success",
        description: `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} metric "${category}" updated successfully.`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update custom metric. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleDeleteCustomMetric = async (id: string, metricType: 'usability' | 'desirability' | 'ops_impact' | 'others') => {
    try {
      await onDeleteCustomMetric(id, metricType);
      toast({
        title: "Success",
        description: `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} metric deleted successfully.`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete custom metric. Please try again.",
        variant: "destructive"
      });
    }
  };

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
        latestUserNeeds: projectMetrics.latestUserNeeds,
        latestNPS: projectMetrics.latestNPS
      });
    }
  }, [projectMetrics, testingType]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-neutral-900 text-left">Detailed Test Metrics</h2>
      
      {/* Row 1: Summary Stats + AI Insights side by side */}
      <div className="grid grid-cols-1 md:grid-cols-8 gap-6" style={{ minHeight: '200px' }}>
        {/* Summary Statistics Card - 3/8 width */}
        <div className="md:col-span-3 bg-gray-50 p-6 rounded-lg flex flex-col justify-start h-[200px]">
          {/* Top metrics row */}
          {project.project_type === 'non-digital' ? (
            <div className="grid grid-cols-1 gap-4 mb-4">
              <div className="text-center bg-white rounded-md p-3">
                <div className="text-2xl font-bold text-primary">
                  {projectMetrics.csatResponseCount > 0 
                    ? `${projectMetrics.latestCSATScore.toFixed(1)}%` 
                    : '-'}
                </div>
                <div className="text-muted-foreground text-xs mt-1">CSAT</div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="text-center bg-white rounded-md p-4 py-6">
                <div className="text-2xl font-bold text-primary">
                  {formatScore(projectMetrics.latestSUS)}
                </div>
                <div className="text-muted-foreground text-xs mt-2">
                  {testingType === 'prototype' ? 'Projected SUS' : 'SUS'}
                </div>
              </div>
              <div className="text-center bg-white rounded-md p-4 py-6">
              <div className="text-2xl font-bold text-primary">
                {projectMetrics.csatResponseCount > 0 
                  ? `${projectMetrics.latestCSATScore.toFixed(1)}%` 
                  : '-'}
              </div>
                <div className="text-muted-foreground text-xs mt-2">CSAT</div>
              </div>
            </div>
          )}
          
          {/* Bottom stats row */}
          <div className="border-t border-border pt-3 pb-3 flex items-center justify-evenly mt-auto">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-sm">Test Sessions</span>
              <span className="font-bold text-foreground">{projectMetrics.totalTests}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-sm">Users</span>
              <span className="font-bold text-foreground">{projectMetrics.totalUsers}</span>
            </div>
          </div>
        </div>

        {/* AI Insights Card - 5/8 width */}
        <div className="md:col-span-5 h-[200px]">
          <AIInsightsCard
            projectName={project.name}
            testingType={testingType}
            projectType={project.project_type}
            okrSummary={okrSummary}
            baselineMetrics={baselineMetrics}
            metrics={{
              sus: project.project_type !== 'non-digital' ? projectMetrics.latestSUS : undefined,
              csat: projectMetrics.latestCSATScore,
              totalTests: projectMetrics.totalTests,
              totalUsers: projectMetrics.totalUsers,
              lookAndFeel: project.project_type !== 'non-digital' ? projectMetrics.latestLookAndFeel : undefined,
              performance: testingType === 'system' && project.project_type !== 'non-digital' ? projectMetrics.latestPerformance : undefined,
              easeOfUse: testingType === 'prototype' && project.project_type !== 'non-digital' ? projectMetrics.latestEaseOfUse : undefined,
              userNeeds: project.project_type !== 'non-digital' ? projectMetrics.latestUserNeeds : undefined,
              nps: project.project_type !== 'non-digital' ? projectMetrics.latestNPS : undefined,
              customMetrics: (() => {
                const allCustom = [
                  ...customMetricsUsability.map(m => `${m.category}: ${m.value}/6 (Usability)`),
                  ...customMetricsDesirability.map(m => `${m.category}: ${m.value}/6 (Desirability)`),
                  ...customMetricsOpsImpact.map(m => `${m.category}: ${m.value} (Ops Impact)`),
                  ...customMetricsOthers.map(m => `${m.category}: ${m.value} (Others)`),
                ];
                return allCustom.length > 0 ? allCustom.join('; ') : undefined;
              })(),
            }}
          />
        </div>
      </div>

      {/* Row 2: All 4 metric cards in a single row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCards 
          project={project} 
          projectMetrics={projectMetrics} 
          testingType={testingType} 
          customMetricsUsability={customMetricsUsability} 
          customMetricsDesirability={customMetricsDesirability} 
          customMetricsOpsImpact={customMetricsOpsImpact}
          customMetricsOthers={customMetricsOthers}
          onAddCustomMetric={handleAddCustomMetric} 
          onUpdateCustomMetric={handleUpdateCustomMetric} 
          onDeleteCustomMetric={handleDeleteCustomMetric} 
        />
      </div>
    </div>
  );
};

export default DetailedMetricsSection;
