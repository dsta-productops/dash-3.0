
// @ts-nocheck
import React from "react";
import ChartContainer from "@/components/ui/ChartContainer";
import { METRIC_COLORS } from "@/components/ui/chart/ChartConstants";

interface ChartSectionProps {
  chartData: {
    sus: any[];
    easeOfUse: any[];
    lookAndFeel: any[];
    userNeeds: any[];
  };
  csatToPercentage: (score: number) => number;
}

const ChartSection: React.FC<ChartSectionProps> = ({ 
  chartData,
  csatToPercentage
}) => {
  // Sort the chart data by date to ensure consistent display
  const sortedSusData = [...chartData.sus]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8">
        {/* Key Performance Metrics chart */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-neutral-900">Key Performance Metrics</h3>
          </div>
          <p className="text-sm text-gray-500 mb-6">Trend of SUS over time (system testing only)</p>
          
          <ChartContainer 
            title=""
            description=""
            data={[
              ...sortedSusData.map(item => ({
                ...item,
                dataKey: 'SUS'
              }))
            ]}
            type="line"
            yAxisLabel="Score"
            metrics={["SUS"]}
            metricLabels={{
              SUS: "SUS"
            }}
            colors={{
              primary: METRIC_COLORS.SUS
            }}
            showLegend={true}
          />
        </div>
      </div>
    </div>
  );
};

export default ChartSection;
