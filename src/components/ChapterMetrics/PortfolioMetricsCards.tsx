// @ts-nocheck
import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fiscalYears } from "@/lib/data";
import { calculateSystemCSATIndex } from "@/utils/calculations/systemCSAT";
interface PortfolioMetricsCardsProps {
  portfolioName: string;
  chapterId: string;
  selectedYearId: string;
  selectedQuarterId: string | null;
}
interface PortfolioStats {
  testCount: number;
  userCount: number;
  csatIndex: number;
  avgSUS: number;
  csatScore: number;
}
const PortfolioMetricsCards: React.FC<PortfolioMetricsCardsProps> = ({
  portfolioName,
  chapterId,
  selectedYearId,
  selectedQuarterId
}) => {
  const [stats, setStats] = useState<PortfolioStats>({
    testCount: 0,
    userCount: 0,
    csatIndex: 0,
    avgSUS: 0,
    csatScore: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const fetchPortfolioStats = async () => {
      try {
        setIsLoading(true);

        // Fetch current period stats
        const currentStats = await fetchStatsForPeriod(selectedYearId, selectedQuarterId);
        setStats(currentStats);
      } catch (error) {
        console.error("Error fetching portfolio stats:", error);
        setStats({
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        });
      } finally {
        setIsLoading(false);
      }
    };
    const fetchStatsForPeriod = async (yearId: string, quarterId: string | null): Promise<PortfolioStats> => {
      // Find selected year and quarter dates for filtering
      const selectedYear = fiscalYears.find(y => y.id === yearId);
      if (!selectedYear) {
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }
      let startDate = selectedYear.startDate;
      let endDate = selectedYear.endDate;

      // If quarter is selected, adjust the date range
      if (quarterId) {
        const selectedQuarter = selectedYear.quarters.find(q => q.id === quarterId);
        if (selectedQuarter) {
          startDate = selectedQuarter.startDate;
          endDate = selectedQuarter.endDate;
        }
      }

      // Get portfolio ID first
      const {
        data: portfolio,
        error: portfolioError
      } = await supabase.from('portfolios').select('id').eq('name', portfolioName).eq('chapter_id', chapterId).single();
      if (portfolioError || !portfolio) {
        console.log(`Portfolio ${portfolioName} not found`);
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }

      // Get all projects under this portfolio
      const {
        data: projects,
        error: projectsError
      } = await supabase.from('projects').select('id').eq('portfolio_id', portfolio.id).eq('is_archived', false).eq('project_status', 'active');
      if (projectsError || !projects || projects.length === 0) {
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }
      const projectIds = projects.map(p => p.id);

      // Build the query to get system testing surveys within the date range for all projects
      let systemQuery = supabase.from('surveys').select('id, project_id').in('project_id', projectIds).eq('testing_type', 'system').gte('start_date', startDate).lte('start_date', endDate);
      const {
        data: systemSurveys,
        error: systemSurveyError
      } = await systemQuery;
      if (systemSurveyError) throw systemSurveyError;

      // Also get non-digital surveys
      let ndQuery = supabase.from('surveys').select('id, project_id').in('project_id', projectIds).eq('testing_type', 'non-digital').gte('start_date', startDate).lte('start_date', endDate);
      const {
        data: ndSurveys,
        error: ndSurveyError
      } = await ndQuery;
      if (ndSurveyError) throw ndSurveyError;

      const allSurveys = [...(systemSurveys || []), ...(ndSurveys || [])];
      
      if (allSurveys.length === 0) {
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }

      // Get the survey IDs for fetching responses
      const surveyIds = allSurveys.map(survey => survey.id);

      // Fetch responses for these surveys
      const {
        data: responses,
        error: responsesError
      } = await supabase.from('survey_responses').select('id, responses, survey_id').in('survey_id', surveyIds);
      if (responsesError) {
        console.error('Error fetching responses:', responsesError);
        return {
          testCount: 0,
          userCount: 0,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }
      const filteredResponses = responses || [];

      // Split responses by survey type
      const systemSurveyIds = new Set((systemSurveys || []).map(s => s.id));
      const systemResponses = filteredResponses.filter(r => systemSurveyIds.has(r.survey_id));

      // Calculate statistics
      const testCount = allSurveys.length;
      const userCount = filteredResponses.length;
      if (userCount === 0) {
        return {
          testCount,
          userCount,
          csatIndex: 0,
          avgSUS: 0,
          csatScore: 0
        };
      }
      console.log(`Portfolio: Processing ${systemResponses.length} system + ${filteredResponses.length - systemResponses.length} non-digital responses`);

      // CSAT Index only from system responses
      const csatIndex = systemResponses.length > 0 ? calculateSystemCSATIndex(systemResponses) : 0;
      console.log(`Portfolio: CSAT Index from system tests: ${csatIndex}%`);

      // Calculate total SUS score (system only)
      let totalSUS = 0;
      let validSUSCount = 0;
      systemResponses.forEach(response => {
        const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
        if (r && typeof r === 'object' && r.q1 !== undefined && r.q2 !== undefined && r.q3 !== undefined && r.q4 !== undefined && r.q5 !== undefined && r.q6 !== undefined && r.q7 !== undefined && r.q8 !== undefined && r.q9 !== undefined && r.q10 !== undefined) {
          const q1 = parseInt(String(r.q1));
          const q2 = parseInt(String(r.q2));
          const q3 = parseInt(String(r.q3));
          const q4 = parseInt(String(r.q4));
          const q5 = parseInt(String(r.q5));
          const q6 = parseInt(String(r.q6));
          const q7 = parseInt(String(r.q7));
          const q8 = parseInt(String(r.q8));
          const q9 = parseInt(String(r.q9));
          const q10 = parseInt(String(r.q10));

          if (!isNaN(q1) && !isNaN(q2) && !isNaN(q3) && !isNaN(q4) && !isNaN(q5) && !isNaN(q6) && !isNaN(q7) && !isNaN(q8) && !isNaN(q9) && !isNaN(q10)) {
            const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
            const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
            const susScore = (oddSum + evenSum) * 2.5;
            totalSUS += susScore;
            validSUSCount++;
          }
        }
      });

      const avgSystemSUS = validSUSCount > 0 ? totalSUS / validSUSCount : 0;

      // Calculate CSAT score from ALL responses including non-digital (% of users who rated csat field >= 5 out of 6)
      let csatHighScorers = 0;
      let csatValidCount = 0;
      filteredResponses.forEach(response => {
        const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
        if (r && r.csat !== undefined) {
          const csatVal = parseFloat(String(r.csat));
          if (!isNaN(csatVal)) {
            csatValidCount++;
            if (csatVal >= 5) {
              csatHighScorers++;
            }
          }
        }
      });
      const csatScore = csatValidCount > 0 ? (csatHighScorers / csatValidCount) * 100 : 0;

      console.log(`Portfolio: Final CSAT Index: ${csatIndex}% (now aligned with ChapterMetrics)`);
      return {
        testCount,
        userCount,
        csatIndex: parseFloat(csatIndex.toFixed(1)),
        avgSUS: parseFloat(avgSystemSUS.toFixed(1)),
        csatScore: parseFloat(csatScore.toFixed(1))
      };
    };
    fetchPortfolioStats();
  }, [portfolioName, chapterId, selectedYearId, selectedQuarterId]);
  if (isLoading) {
    return <div className="mb-6">
        <div className="bg-gray-100 animate-pulse rounded-lg h-24"></div>
      </div>;
  }
  return <div className="mb-6">
      <div className=" p-5 flex bg-gray-50 rounded-none">
        {/* System Test Sessions */}
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-gray-500 text-left">
            {stats.testCount}
          </h3>
          <p className="sm:text-sm text-xs text-gray-500 text-left">System Test Sessions</p>
        </div>

        {/* Divider */}
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>

        {/* Users Engaged */}
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-gray-500 text-left">
            {stats.userCount}
          </h3>
          <p className="sm:text-sm text-xs text-gray-500 text-left">Users Engaged</p>
        </div>

        {/* Divider */}
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>

        {/* Average SUS */}
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-gray-500 text-left">
            {stats.avgSUS.toFixed(1)}
          </h3>
          <p className="sm:text-sm text-xs text-gray-500 text-left">Average SUS</p>
        </div>

        {/* Divider */}
        <div className="w-px bg-gray-200 sm:mx-4 mx-2"></div>

        {/* CSAT */}
        <div className="flex-1 text-center">
          <h3 className="sm:text-2xl text-lg font-bold text-gray-500 text-left">
            {stats.csatScore.toFixed(1)}%
          </h3>
          <p className="sm:text-sm text-xs text-gray-500 text-left">CSAT</p>
        </div>
      </div>
    </div>;
};
export default PortfolioMetricsCards;