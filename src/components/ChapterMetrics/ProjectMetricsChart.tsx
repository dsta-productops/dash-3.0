
// @ts-nocheck
import React from "react";
import * as Recharts from "recharts";
import { CHART_COLORS } from "@/components/ui/chart/ChartConstants";

interface ProjectMetricsChartProps {
  data: Array<{
    date: string;
    displayName: string;
    sus: number;
    csatIndex: number;
    testUsers?: number;
    testingType?: string;
  }>;
}

const ProjectMetricsChart: React.FC<ProjectMetricsChartProps> = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-80 flex items-center justify-center bg-gray-50 rounded-md border border-gray-200">
        <p className="text-gray-500">No metrics data available</p>
      </div>
    );
  }

  const hasPrototypeData = data.some(item => item.testingType === 'prototype');

  const renderTooltip = (props: any) => {
    const { active, payload, label } = props;
    
    if (active && payload && payload.length) {
      const dataPoint = payload[0]?.payload;
      const testUsers = dataPoint?.testUsers || 0;
      const isPrototype = dataPoint?.testingType === 'prototype';
      
      return (
        <div className="bg-white p-3 shadow-md border border-gray-200 rounded-md">
          <p className="text-sm font-medium text-gray-800 mb-2">{label}</p>
          <p className="text-sm text-gray-500 mb-2">Test Users: {testUsers}</p>
          <div className="space-y-1">
            {payload.map((item: any, index: number) => {
              let displayName = item.name;
              if (item.dataKey === 'sus') {
                displayName = isPrototype ? 'Projected SUS' : 'SUS';
              }
              
              return (
                <div key={index} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: item.color }} 
                  />
                  <span className="text-sm text-gray-700">
                    <span className="font-medium">{displayName}:</span> {item.value.toFixed(1)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    
    return null;
  };

  const sortedData = [...data].sort((a, b) => {
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  return (
    <div className="h-80">
      <Recharts.ResponsiveContainer width="100%" height="100%">
        <Recharts.LineChart 
          data={sortedData} 
          margin={{
            top: 10,
            right: 30,
            left: 0,
            bottom: 60
          }}
        >
          <Recharts.CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <Recharts.XAxis 
            dataKey="displayName" 
            stroke="#737373" 
            fontSize={12} 
            tickMargin={10} 
            axisLine={{ stroke: '#e5e5e5' }}
            angle={-30}
            textAnchor="end"
            height={50}
          />
          <Recharts.YAxis 
            stroke="#737373" 
            fontSize={12} 
            domain={[0, 100]} 
            axisLine={{ stroke: '#e5e5e5' }}
            ticks={[0, 20, 40, 60, 80, 100]} 
          />
          <Recharts.Tooltip content={renderTooltip} />
          <Recharts.Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '20px' }} iconType="circle" />
          
          <Recharts.Line 
            type="monotone" 
            dataKey="sus" 
            name={hasPrototypeData ? "SUS/Projected SUS" : "SUS"}
            stroke={CHART_COLORS.SUS || "#1b65f8"} 
            strokeWidth={2} 
            dot={{ fill: CHART_COLORS.SUS || "#1b65f8", r: 5 }}
            activeDot={{ fill: CHART_COLORS.SUS || "#1b65f8", r: 7, strokeWidth: 2 }}
          />
        </Recharts.LineChart>
      </Recharts.ResponsiveContainer>
    </div>
  );
};

export default ProjectMetricsChart;
