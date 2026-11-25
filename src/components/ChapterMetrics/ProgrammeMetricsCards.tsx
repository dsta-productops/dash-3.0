// @ts-nocheck
import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalYears } from "@/lib/data";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";

interface ProgrammeMetricsCardsProps {
  programmeId: string;
  selectedYearId: string;
  selectedQuarterId: string | null;
}

interface ProgrammeStats {
  testCount: number;
  userCount: number;
  csatIndex: number;
  avgSUS: number;
  csatScore: number;
}

const ProgrammeMetricsCards: React.FC<ProgrammeMetricsCardsProps> = ({
  programmeId,
  selectedYearId,
  selectedQuarterId
}) => {
  const [stats, setStats] = useState<ProgrammeStats>({
    testCount: 0, userCount: 0, csatIndex: 0, avgSUS: 0, csatScore: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);

        const selectedYear = fiscalYears.find(y => y.id === selectedYearId);
        if (!selectedYear) { setStats({ testCount: 0, userCount: 0, csatIndex: 0, avgSUS: 0, csatScore: 0 }); return; }

        let startDate = selectedYear.startDate;
        let endDate = selectedYear.endDate;
        if (selectedQuarterId) {
          const sq = selectedYear.quarters.find(q => q.id === selectedQuarterId);
          if (sq) { startDate = sq.startDate; endDate = sq.endDate; }
        }

        // Get projects under this programme
        const { data: projects } = await supabase
          .from('projects').select('id').eq('programme_id', programmeId);
        if (!projects || projects.length === 0) { setStats({ testCount: 0, userCount: 0, csatIndex: 0, avgSUS: 0, csatScore: 0 }); return; }
        const projectIds = projects.map(p => p.id);

        // System surveys
        const { data: systemSurveys } = await supabase
          .from('surveys').select('id').in('project_id', projectIds)
          .eq('testing_type', 'system').gte('start_date', startDate).lte('start_date', endDate);

        // Non-digital surveys
        const { data: ndSurveys } = await supabase
          .from('surveys').select('id').in('project_id', projectIds)
          .eq('testing_type', 'non-digital').gte('start_date', startDate).lte('start_date', endDate);

        const allSurveys = [...(systemSurveys || []), ...(ndSurveys || [])];
        if (allSurveys.length === 0) { setStats({ testCount: 0, userCount: 0, csatIndex: 0, avgSUS: 0, csatScore: 0 }); return; }

        const surveyIds = allSurveys.map(s => s.id);
        const { data: responses } = await supabase
          .from('survey_responses').select('id, responses, survey_id').in('survey_id', surveyIds);
        const allResponses = responses || [];

        const systemSurveyIds = new Set((systemSurveys || []).map(s => s.id));
        const systemResponses = allResponses.filter(r => systemSurveyIds.has(r.survey_id));

        const testCount = allSurveys.length;
        const userCount = allResponses.length;
        if (userCount === 0) { setStats({ testCount, userCount, csatIndex: 0, avgSUS: 0, csatScore: 0 }); return; }

        // CSAT Index from system responses
        const csatIndex = systemResponses.length > 0 ? calculateSystemCSATIndex(systemResponses) : 0;

        // SUS from system responses
        let totalSUS = 0, validSUSCount = 0;
        systemResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r && r.q1 !== undefined && r.q10 !== undefined) {
            const qs = [r.q1, r.q2, r.q3, r.q4, r.q5, r.q6, r.q7, r.q8, r.q9, r.q10].map(v => parseInt(String(v)));
            if (qs.every(v => !isNaN(v))) {
              const oddSum = qs[0] + qs[2] + qs[4] + qs[6] + qs[8] - 5;
              const evenSum = 25 - (qs[1] + qs[3] + qs[5] + qs[7] + qs[9]);
              totalSUS += (oddSum + evenSum) * 2.5;
              validSUSCount++;
            }
          }
        });
        const avgSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;

        // CSAT score from all responses
        let csatHigh = 0, csatTotal = 0;
        allResponses.forEach(response => {
          const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
          if (r && r.csat !== undefined) {
            const v = parseFloat(String(r.csat));
            if (!isNaN(v)) { csatTotal++; if (v >= 5) csatHigh++; }
          }
        });
        const csatScore = csatTotal > 0 ? (csatHigh / csatTotal) * 100 : 0;

        setStats({
          testCount,
          userCount,
          csatIndex: parseFloat(csatIndex.toFixed(1)),
          avgSUS: parseFloat(avgSUS.toFixed(1)),
          csatScore: parseFloat(csatScore.toFixed(1))
        });
      } catch (error) {
        console.error("Error fetching programme stats:", error);
        setStats({ testCount: 0, userCount: 0, csatIndex: 0, avgSUS: 0, csatScore: 0 });
      } finally {
        setIsLoading(false);
      }
    };
    fetchStats();
  }, [programmeId, selectedYearId, selectedQuarterId]);

  if (isLoading) {
    return <div className="mb-6"><div className="bg-gray-100 animate-pulse rounded-lg h-24"></div></div>;
  }

  return (
    <div className="mb-6">
      <div className="p-5 flex bg-gray-50 rounded-none">
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-muted-foreground text-left">{stats.testCount}</h3>
          <p className="sm:text-sm text-xs text-muted-foreground text-left">System Test Sessions</p>
        </div>
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-muted-foreground text-left">{stats.userCount}</h3>
          <p className="sm:text-sm text-xs text-muted-foreground text-left">Users Engaged</p>
        </div>
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-muted-foreground text-left">{stats.avgSUS.toFixed(1)}</h3>
          <p className="sm:text-sm text-xs text-muted-foreground text-left">Average SUS</p>
        </div>
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-muted-foreground text-left">{stats.csatScore.toFixed(1)}%</h3>
          <p className="sm:text-sm text-xs text-muted-foreground text-left">CSAT</p>
        </div>
      </div>
    </div>
  );
};

export default ProgrammeMetricsCards;