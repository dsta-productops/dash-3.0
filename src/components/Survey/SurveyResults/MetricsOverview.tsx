
import React from "react";
import MetricSummaryCard from "../MetricSummaryCard";
import { getTotalUsers } from "../utils/metricUtils";
import { calculateSUS } from "../utils/susCalculations";

interface MetricsOverviewProps {
  results: any[];
  testingType: "prototype" | "system" | "baseline";
}

const MetricsOverview: React.FC<MetricsOverviewProps> = ({ results, testingType }) => {
  // Calculate CSAT: percentage of users who scored 5 or above out of 6
  const calculateCSATScore = () => {
    if (results.length === 0) return '-';
    let highScorers = 0;
    let total = 0;
    results.forEach((result: any) => {
      const csatVal = result.responses?.csat;
      if (csatVal !== undefined && csatVal !== null) {
        total++;
        if (Number(csatVal) >= 5) highScorers++;
      }
    });
    if (total === 0) return '-';
    return `${((highScorers / total) * 100).toFixed(1)}%`;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <MetricSummaryCard
        title="Total Responses"
        value={getTotalUsers(results)}
        description="Based on the stated period"
        centerAlignment={true}
      />
      
      <MetricSummaryCard
        title={testingType === 'system' || testingType === 'baseline' ? 'SUS' : 'Projected SUS'}
        description={testingType === 'system' || testingType === 'baseline' ? 'System Usability Scale' : 'Based on available metrics'}
        value={calculateSUS(results, testingType)}
        centerAlignment={true}
      />

      <MetricSummaryCard
        title="CSAT"
        description="% of users rating 5 or above out of 6"
        value={calculateCSATScore()}
        centerAlignment={true}
      />
    </div>
  );
};

export default MetricsOverview;
