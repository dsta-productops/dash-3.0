
// @ts-nocheck

import React from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { CustomTooltip } from "./CustomTooltip";
import { CHART_COLORS, DEFAULT_COLORS } from "./ChartConstants";

interface LineChartComponentProps {
  data: any[];
  dataKeys: string[];
  activeDataKeys: string[];
  yAxisLabel?: string;
  metricLabels?: Record<string, string>;
  showLegend?: boolean;
  calculateYAxisDomain: () => [number | string, number | string];
}

const LineChartComponent: React.FC<LineChartComponentProps> = ({
  data,
  dataKeys,
  activeDataKeys,
  yAxisLabel,
  metricLabels,
  showLegend = true,
  calculateYAxisDomain
}) => {
  // Add console logging to debug data
  console.log("LineChartComponent data:", data);
  console.log("LineChartComponent dataKeys:", dataKeys);
  console.log("LineChartComponent activeDataKeys:", activeDataKeys);
  
  // Sort data by date to ensure consistent rendering
  const sortedData = [...data].sort((a, b) => {
    if (a.date && b.date) {
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    }
    return 0;
  });
  
  // Helper function to get color for a data key
  const getColorForDataKey = (dataKey: string, index: number): string => {
    // First check if the dataKey exists in CHART_COLORS
    if (CHART_COLORS[dataKey]) {
      return CHART_COLORS[dataKey];
    }
    
    // If not, use the default colors array with index
    return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
  };
  
  // Check for empty data
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-500">No data available</p>
      </div>
    );
  }
  
  // Ensure domain is a tuple
  const domain = calculateYAxisDomain();
  
  return (
    <LineChart data={sortedData} margin={{ top: 5, right: 20, bottom: 60, left: 20 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
      <XAxis 
        dataKey="displayName" 
        stroke="#737373" 
        fontSize={12}
        tickMargin={10} 
        axisLine={{ stroke: '#e5e5e5' }}
        angle={-30} 
        textAnchor="end"
        height={50}
      />
      <YAxis 
        stroke="#737373" 
        fontSize={12}
        label={yAxisLabel ? { 
          value: yAxisLabel, 
          angle: -90, 
          position: 'insideLeft', 
          style: { textAnchor: 'middle', fontSize: 12, fill: '#737373' } 
        } : undefined}
        axisLine={{ stroke: '#e5e5e5' }}
        domain={domain}
      />
      <Tooltip content={<CustomTooltip />} />
      
      {dataKeys.map((dataKey, index) => (
        activeDataKeys.includes(dataKey) && (
          <Line 
            key={dataKey}
            type="monotone" 
            dataKey={dataKey} 
            name={metricLabels ? metricLabels[dataKey] : dataKey}
            stroke={getColorForDataKey(dataKey, index)} 
            strokeWidth={2}
            dot={{ fill: getColorForDataKey(dataKey, index), r: 5 }}
            activeDot={{ fill: getColorForDataKey(dataKey, index), r: 7, strokeWidth: 2 }}
          />
        )
      ))}
      {showLegend && <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '20px' }} />}
    </LineChart>
  );
};

export default LineChartComponent;
