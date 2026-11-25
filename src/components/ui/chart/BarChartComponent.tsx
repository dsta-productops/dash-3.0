
// @ts-nocheck

import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { CustomTooltip } from "./CustomTooltip";
import { CHART_COLORS, DEFAULT_COLORS } from "./ChartConstants";

interface BarChartComponentProps {
  data: any[];
  dataKeys: string[];
  activeDataKeys: string[];
  yAxisLabel?: string;
  metricLabels?: Record<string, string>;
  showLegend?: boolean;
  calculateYAxisDomain: () => [string | number, string | number];
}

const BarChartComponent: React.FC<BarChartComponentProps> = ({
  data,
  dataKeys,
  activeDataKeys,
  yAxisLabel,
  metricLabels,
  showLegend = true,
  calculateYAxisDomain
}) => {
  console.log("BarChartComponent data:", data);
  console.log("BarChartComponent dataKeys:", dataKeys);
  console.log("BarChartComponent activeDataKeys:", activeDataKeys);
  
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
    <BarChart data={data} margin={{ top: 5, right: 20, bottom: 25, left: 20 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
      <XAxis 
        dataKey="displayName" 
        stroke="#737373" 
        fontSize={12}
        tickMargin={10} 
        axisLine={{ stroke: '#e5e5e5' }}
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
          <Bar 
            key={dataKey}
            dataKey={dataKey} 
            name={metricLabels ? metricLabels[dataKey] : dataKey}
            fill={getColorForDataKey(dataKey, index)} 
            radius={[4, 4, 0, 0]} 
            barSize={30}
          />
        )
      ))}
      {showLegend && <Legend />}
    </BarChart>
  );
};

export default BarChartComponent;
