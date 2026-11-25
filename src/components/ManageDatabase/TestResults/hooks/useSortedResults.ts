
// @ts-nocheck

import { useState, useMemo } from 'react';

type SortField = 'start_date' | 'chapter_name' | 'project_name' | 'testing_type' | 'sus_score' | 'csat' | 'csat_index';
type SortOrder = 'asc' | 'desc';

export const useSortedResults = (results: any[]) => {
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedResults = useMemo(() => {
    if (!sortField) return results;

    return [...results].sort((a, b) => {
      if (sortField === 'testing_type' || sortField === 'chapter_name' || sortField === 'project_name') {
        const comparison = a[sortField].localeCompare(b[sortField]);
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      
      if (sortField === 'start_date') {
        const dateA = new Date(a.start_date);
        const dateB = new Date(b.start_date);
        const comparison = dateA.getTime() - dateB.getTime();
        return sortOrder === 'asc' ? comparison : -comparison;
      }

      if (sortField === 'sus_score') {
        // Calculate SUS scores for comparison
        const getSUSScore = (result: any) => {
          const responsesList = result.survey_responses || [];
          if (responsesList.length === 0) return 0;
          
          // Use the same calculation logic as in ResultsTableRow
          let totalSUS = 0;
          let validResponses = 0;
          
          responsesList.forEach((response: any) => {
            const r = typeof response.responses === 'string' 
              ? JSON.parse(response.responses) 
              : response.responses;
            
            if (result.testing_type === 'system') {
              const q1 = parseInt(r.q1) || 0;
              const q2 = parseInt(r.q2) || 0;
              const q3 = parseInt(r.q3) || 0;
              const q4 = parseInt(r.q4) || 0;
              const q5 = parseInt(r.q5) || 0;
              const q6 = parseInt(r.q6) || 0;
              const q7 = parseInt(r.q7) || 0;
              const q8 = parseInt(r.q8) || 0;
              const q9 = parseInt(r.q9) || 0;
              const q10 = parseInt(r.q10) || 0;
              
              if (q1 && q2 && q3 && q4 && q5 && q6 && q7 && q8 && q9 && q10) {
                const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
                const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
                const susScore = (oddSum + evenSum) * 2.5;
                totalSUS += susScore;
                validResponses++;
              }
            } else {
              const easeOfUse = parseInt(r.easeOfUse) || 0;
              const needs = parseInt(r.needs) || 0;
              if (easeOfUse && needs) {
                const avgRating = (easeOfUse + needs) / 2;
                const susScore = (avgRating - 1) * 20;
                totalSUS += susScore;
                validResponses++;
              }
            }
          });
          
          return validResponses > 0 ? totalSUS / validResponses : 0;
        };

        const susA = getSUSScore(a);
        const susB = getSUSScore(b);
        const comparison = susA - susB;
        return sortOrder === 'asc' ? comparison : -comparison;
      }

      if (sortField === 'csat') {
        const getCSATScore = (result: any) => {
          const responsesList = result.survey_responses || [];
          if (responsesList.length === 0) return 0;
          let highScorers = 0;
          let total = 0;
          responsesList.forEach((response: any) => {
            const r = typeof response.responses === 'string' ? JSON.parse(response.responses) : response.responses;
            const csatVal = r?.csat;
            if (csatVal !== undefined && csatVal !== null) {
              total++;
              if (Number(csatVal) >= 5) highScorers++;
            }
          });
          return total > 0 ? (highScorers / total) * 100 : 0;
        };
        const csatA = getCSATScore(a);
        const csatB = getCSATScore(b);
        const comparison = csatA - csatB;
        return sortOrder === 'asc' ? comparison : -comparison;
      }

      if (sortField === 'csat_index') {
        // Calculate CSAT Index for comparison
        const getCSATIndex = (result: any) => {
          const responsesList = result.survey_responses || [];
          if (responsesList.length === 0) return 0;
          
          let highRatings = 0;
          let totalComponents = 0;
          
          responsesList.forEach((response: any) => {
            const r = typeof response.responses === 'string' 
              ? JSON.parse(response.responses) 
              : response.responses;
            
            if (result.testing_type === 'system') {
              // SUS converted to 6-point scale
              const q1 = parseInt(r.q1) || 0;
              const q2 = parseInt(r.q2) || 0;
              const q3 = parseInt(r.q3) || 0;
              const q4 = parseInt(r.q4) || 0;
              const q5 = parseInt(r.q5) || 0;
              const q6 = parseInt(r.q6) || 0;
              const q7 = parseInt(r.q7) || 0;
              const q8 = parseInt(r.q8) || 0;
              const q9 = parseInt(r.q9) || 0;
              const q10 = parseInt(r.q10) || 0;
              
              if (q1 && q2 && q3 && q4 && q5 && q6 && q7 && q8 && q9 && q10) {
                const oddSum = q1 + q3 + q5 + q7 + q9 - 5;
                const evenSum = 25 - (q2 + q4 + q6 + q8 + q10);
                const susScore = (oddSum + evenSum) * 2.5;
                const susOn6Point = (susScore * 5 / 100) + 1;
                totalComponents++;
                if (susOn6Point >= 5) highRatings++;
              }
              
              // Look and Feel
              const lookAndFeel = parseInt(r.lookAndFeel) || 0;
              if (lookAndFeel) {
                totalComponents++;
                if (lookAndFeel >= 5) highRatings++;
              }
              
              // Performance
              const performance = parseInt(r.performance) || 0;
              if (performance) {
                totalComponents++;
                if (performance >= 5) highRatings++;
              }
            } else {
              // Prototype testing
              const lookAndFeel = parseInt(r.lookAndFeel) || 0;
              const easeOfUse = parseInt(r.easeOfUse) || 0;
              const needs = parseInt(r.needs) || 0;
              
              if (lookAndFeel) {
                totalComponents++;
                if (lookAndFeel >= 5) highRatings++;
              }
              if (easeOfUse) {
                totalComponents++;
                if (easeOfUse >= 5) highRatings++;
              }
              if (needs) {
                totalComponents++;
                if (needs >= 5) highRatings++;
              }
            }
          });
          
          return totalComponents > 0 ? (highRatings / totalComponents) * 100 : 0;
        };

        const csatA = getCSATIndex(a);
        const csatB = getCSATIndex(b);
        const comparison = csatA - csatB;
        return sortOrder === 'asc' ? comparison : -comparison;
      }

      return 0;
    });
  }, [results, sortField, sortOrder]);

  return {
    sortField,
    sortOrder,
    sortedResults,
    handleSort
  };
};
