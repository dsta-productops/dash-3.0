// @ts-nocheck
import React from "react";
import * as Recharts from "recharts";
import { ChartData } from "@/components/ui/chart-types";
import { METRIC_COLORS } from "@/components/ui/chart/ChartConstants";

interface ProjectMetricsChartProps {
  data: ChartData[];
}

const ProjectMetricsChart: React.FC<ProjectMetricsChartProps> = ({ data }) => {
  const formattedData = data.map(item => ({
    name: item.name,
    sus: typeof item.sus === 'number' ? item.sus : 0,
    csat: typeof item.csat === 'number' ? item.csat : 0
  }));

  return (
    <div className="w-full h-[400px] bg-white p-6 rounded-lg shadow-sm">
      <h2 className="text-lg font-medium mb-2">Performance Metrics by Project</h2>
      <p className="text-sm text-gray-500 mb-6">SUS and CSAT for each project</p>
      
      {data.length === 0 ? (
        <div className="h-full flex items-center justify-center">
          <p className="text-gray-500">No data available</p>
        </div>
      ) : (
        <Recharts.ResponsiveContainer width="100%" height={300}>
          <Recharts.BarChart 
            data={formattedData}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <Recharts.CartesianGrid strokeDasharray="3 3" vertical={false} />
            <Recharts.XAxis 
              dataKey="name" 
              tick={{ fontSize: 12 }} 
              axisLine={false}
              tickLine={false}
            />
            <Recharts.YAxis 
              axisLine={false}
              tickLine={false}
              domain={[0, 100]}
              tick={{ fontSize: 12 }}
            />
            <Recharts.Tooltip 
              formatter={(value: number) => [`${value}`, '']}
              labelFormatter={(label) => `Project: ${label}`}
            />
            <Recharts.Legend 
              align="center"
              verticalAlign="bottom"
              iconType="circle"
            />
            <Recharts.Bar 
              dataKey="sus" 
              name="SUS" 
              fill={METRIC_COLORS.SUS}
              radius={[3, 3, 0, 0]} 
              barSize={20}
            />
            <Recharts.Bar 
              dataKey="csat" 
              name="CSAT" 
              fill={METRIC_COLORS["Look and Feel"]}
              radius={[3, 3, 0, 0]} 
              barSize={20}
            />
          </Recharts.BarChart>
        </Recharts.ResponsiveContainer>
      )}
    </div>
  );
};

export default ProjectMetricsChart;
