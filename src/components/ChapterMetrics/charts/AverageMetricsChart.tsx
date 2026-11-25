
import React from "react";
import ChartContainer from "@/components/ui/ChartContainer";
import { ChartData } from "@/components/ui/chart-types";

interface AverageMetricsChartProps {
  data: ChartData[];
}

const AverageMetricsChart: React.FC<AverageMetricsChartProps> = ({ data }) => {
  return (
    <ChartContainer 
      title="Average Metrics Over Time"
      description="SUS and CSAT across all projects"
      data={data}
      type="line"
      metrics={["sus", "csat"]}
      metricLabels={{
        sus: "SUS",
        csat: "CSAT"
      }}
      colors={{
        primary: "#1b65f8",
        secondary: "#64748b"
      }}
      showLegend={false}
    />
  );
};

export default AverageMetricsChart;
