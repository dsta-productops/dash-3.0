// @ts-nocheck
import React, { useEffect, useState } from "react";
import { fetchProjectTestingSessions } from "./TestingSessions/services/testingSessionsService";
import { TestingSession } from "./TestingSessions/types/testingSessions";
import SessionCard from "./TestingSessions/SessionCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Info } from "lucide-react";
import DetailedMetricsSection from "./DetailedMetricsSection";

interface BaselineTestTabProps {
  projectId: string;
  projectType?: string;
  yearStartDate?: string;
  yearEndDate?: string;
}

const BaselineTestTab: React.FC<BaselineTestTabProps> = ({ projectId, projectType, yearStartDate, yearEndDate }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [sessions, setSessions] = useState<TestingSession[]>([]);

  useEffect(() => {
    const loadBaselineSessions = async () => {
      if (!projectId) return;
      setIsLoading(true);
      try {
        const { pastSessions, ongoingSessions } = await fetchProjectTestingSessions(projectId, yearStartDate, yearEndDate);

        const allSessions = [...ongoingSessions, ...pastSessions]
          .filter(s => s.testing_type === 'baseline')
          .sort((a, b) => {
            if ((a.status === 'active' || a.isActive) && !(b.status === 'active' || b.isActive)) return -1;
            if (!(a.status === 'active' || a.isActive) && (b.status === 'active' || b.isActive)) return 1;
            return new Date(b.startDate || b.date).getTime() - new Date(a.startDate || a.date).getTime();
          });

        setSessions(allSessions);
      } catch (error) {
        console.error("BaselineTestTab - Error loading sessions:", error);
        setSessions([]);
      } finally {
        setIsLoading(false);
      }
    };
    loadBaselineSessions();
  }, [projectId, projectType, yearStartDate, yearEndDate]);

  // Compute aggregate metrics from baseline sessions
  const aggregateMetrics = React.useMemo(() => {
    if (sessions.length === 0) return null;

    let totalUsers = 0;
    let totalSUS = 0;
    let susUserCount = 0;
    let totalCSAT = 0;
    let csatUserCount = 0;
    let totalLookAndFeel = 0;
    let lfCount = 0;
    let totalPerformance = 0;
    let perfCount = 0;
    let totalUserNeeds = 0;
    let unCount = 0;
    let totalEaseOfUse = 0;
    let eouCount = 0;

    sessions.forEach(session => {
      const users = session.testUsers || session.participantCount || 0;
      totalUsers += users;

      if (session.metrics?.sus !== undefined && session.metrics.sus !== null && users > 0) {
        totalSUS += session.metrics.sus * users;
        susUserCount += users;
      }
      if (session.metrics?.csatPercent !== undefined && session.metrics.csatPercent !== null && users > 0) {
        totalCSAT += session.metrics.csatPercent * users;
        csatUserCount += users;
      }
      if (session.metrics?.lookAndFeel > 0) {
        totalLookAndFeel += session.metrics.lookAndFeel;
        lfCount++;
      }
      if (session.metrics?.performance > 0) {
        totalPerformance += session.metrics.performance;
        perfCount++;
      }
      if (session.metrics?.userNeeds > 0) {
        totalUserNeeds += session.metrics.userNeeds;
        unCount++;
      }
      if (session.metrics?.easeOfUse > 0) {
        totalEaseOfUse += session.metrics.easeOfUse;
        eouCount++;
      }
    });

    return {
      totalTests: sessions.length,
      totalUsers,
      latestSUS: susUserCount > 0 ? totalSUS / susUserCount : 0,
      latestCSAT: csatUserCount > 0 ? totalCSAT / csatUserCount : 0,
      latestCSATScore: csatUserCount > 0 ? totalCSAT / csatUserCount : 0,
      csatResponseCount: csatUserCount,
      latestLookAndFeel: lfCount > 0 ? totalLookAndFeel / lfCount : 0,
      latestPerformance: perfCount > 0 ? totalPerformance / perfCount : 0,
      latestUserNeeds: unCount > 0 ? totalUserNeeds / unCount : 0,
      latestEaseOfUse: eouCount > 0 ? totalEaseOfUse / eouCount : 0,
      latestNPS: undefined,
    };
  }, [sessions]);

  // Aggregate additional questions across all baseline sessions
  // Aggregate additional questions by metricType for correct card placement
  const categorizedAdditionalQuestions = React.useMemo(() => {
    const questionMap: Record<string, { label: string; scale: number; totalValue: number; count: number; metricType: string }> = {};

    sessions.forEach(session => {
      if (session.additionalQuestions && Array.isArray(session.additionalQuestions)) {
        session.additionalQuestions.forEach((q: any) => {
          if (q.metrics === 'NPS' || q.id === 'NPS') return;
          
          const key = q.metrics || q.text || q.id;
          if (!key) return;
          
          if (q.average !== undefined && q.average !== null) {
            if (!questionMap[key]) {
              questionMap[key] = {
                label: key,
                scale: q.scale || 6,
                totalValue: 0,
                count: 0,
                metricType: q.metricType || q.metric_type || 'others',
              };
            }
            questionMap[key].totalValue += q.average;
            questionMap[key].count += 1;
          }
        });
      }
    });

    const all = Object.values(questionMap).map(q => ({
      label: q.label,
      scale: q.scale,
      average: q.count > 0 ? q.totalValue / q.count : 0,
      metricType: q.metricType,
    }));

    const toCustomMetric = (items: typeof all) => items.map((q, idx) => ({
      id: `baseline-aq-${q.metricType}-${idx}`,
      category: q.label,
      value: `${q.average.toFixed(1)}/${q.scale}`,
      testing_type: 'system' as string,
      project_id: projectId,
    }));

    return {
      usability: toCustomMetric(all.filter(q => q.metricType === 'usability')),
      desirability: toCustomMetric(all.filter(q => q.metricType === 'desirability')),
      opsImpact: toCustomMetric(all.filter(q => q.metricType === 'ops_impact')),
      others: toCustomMetric(all.filter(q => !['usability', 'desirability', 'ops_impact'].includes(q.metricType))),
    };
  }, [sessions, projectId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const emptyMetrics = {
    totalTests: 0,
    totalUsers: 0,
    latestSUS: 0,
    latestCSAT: 0,
    latestCSATScore: 0,
    latestLookAndFeel: 0,
    latestPerformance: 0,
    latestUserNeeds: 0,
    latestEaseOfUse: 0,
    latestNPS: undefined,
  };

  return (
    <div className="space-y-6">
      {/* Info banner */}
      <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
        <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-amber-800">Baseline Test Results</p>
          <p className="text-sm text-amber-700">
            For benchmarking only. Results are not included in any metric calculations.
          </p>
        </div>
      </div>

      {/* Metrics cards - aligned with prototype/system test tabs */}
      <DetailedMetricsSection
        project={{ id: projectId, project_type: projectType } as any}
        projectMetrics={aggregateMetrics || emptyMetrics}
        customMetricsUsability={categorizedAdditionalQuestions.usability}
        customMetricsDesirability={categorizedAdditionalQuestions.desirability}
        customMetricsOpsImpact={categorizedAdditionalQuestions.opsImpact}
        customMetricsOthers={categorizedAdditionalQuestions.others}
        testingType="system"
        isBaselineTab
        onAddCustomMetric={() => {}}
        onUpdateCustomMetric={() => {}}
        onDeleteCustomMetric={() => {}}
      />

      {/* Session cards */}
      <div className="space-y-6">
        {sessions.map(session => (
          <SessionCard
            key={session.id}
            session={session}
            projectType={projectType}
            isOngoing={session.status === 'active' || session.isActive}
          />
        ))}
      </div>
    </div>
  );
};

export default BaselineTestTab;
