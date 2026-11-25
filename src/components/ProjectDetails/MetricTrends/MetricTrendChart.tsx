// @ts-nocheck
import React from "react";
import * as Recharts from "recharts";
import { METRIC_COLORS } from "@/components/ui/chart/ChartConstants";

interface MetricTrendChartProps {
  data: any[];
  dataKeys: string[];
  activeDataKeys: string[];
  chartType: "line" | "bar";
  yAxisDomain: [number | 'auto', number | 'auto'];
  yAxisLabel?: string;
  formatAs?: "percentage" | "rating" | "number";
}

const MetricTrendChart: React.FC<MetricTrendChartProps> = ({
  data,
  dataKeys,
  activeDataKeys,
  chartType = "line",
  yAxisDomain,
  yAxisLabel,
  formatAs = "number"
}) => {
  // Format the tooltip value based on the type
  const formatTooltipValue = (value: number, formatType: string, metricName: string) => {
    if (formatType === "percentage" && !metricName.toLowerCase().includes('sus')) {
      return `${value.toFixed(1)}%`;
    } else if (formatType === "rating") {
      return value.toFixed(1);
    }
    return value.toFixed(1);
  };

  const renderTooltip = (props: any) => {
    const { active, payload, label } = props;
    
    if (active && payload && payload.length) {
      // Extract test users from the payload data - check the original data point
      const dataPoint = payload[0]?.payload;
      
      // Look for test users in various possible field names
      let testUsers = 0;
      if (dataPoint) {
        testUsers = dataPoint.testUsers || 
                   dataPoint.users || 
                   dataPoint.totalUsers || 
                   dataPoint.participantCount ||
                   dataPoint.response_count ||
                   0;
      }
      
      console.log("Full tooltip payload:", payload);
      console.log("Tooltip data point:", dataPoint);
      console.log("Test users found:", testUsers);
      
      return (
        <div className="bg-white p-3 shadow-md border border-gray-200 rounded-md">
          <p className="text-sm font-medium text-gray-800 mb-2">{label}</p>
          <p className="text-sm text-gray-500 mb-2">Test Users: {testUsers}</p>
          <div className="space-y-1">
            {payload.map((item: any, index: number) => (
              <div key={index} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: item.color }} 
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium">{item.name}:</span> {formatTooltipValue(item.value, formatAs, item.name)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    
    return null;
  };
  
  // Sort data by date
  const sortedData = React.useMemo(() => {
    if (!data || data.length === 0) return [];
    
    return [...data]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [data]);
  
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-500">No data available</p>
      </div>
    );
  }

  console.log("Rendering chart with data:", sortedData);
  console.log("Chart type:", chartType);
  console.log("Data keys:", dataKeys);
  console.log("Active data keys:", activeDataKeys);

  if (chartType === "line") {
    return (
      <Recharts.ResponsiveContainer width="100%" height="100%">
        <Recharts.LineChart data={sortedData} margin={{ top: 5, right: 20, left: 10, bottom: 30 }}>
          <Recharts.CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <Recharts.XAxis 
            dataKey="displayName" 
            tick={{ fontSize: 12 }} 
            stroke="#737373"
            angle={-30}
            textAnchor="end"
            height={70}
            interval={0} // Force display all x-axis ticks
          />
          <Recharts.YAxis 
            domain={yAxisDomain}
            label={
              yAxisLabel ? {
                value: yAxisLabel,
                angle: -90,
                position: 'insideLeft',
                style: { textAnchor: 'middle', fontSize: 12 }
              } : undefined
            }
            tick={{ fontSize: 12 }}
            stroke="#737373"
          />
          <Recharts.Tooltip content={renderTooltip} />
          <Recharts.Legend />
          {dataKeys.map((key) => (
            <Recharts.Line
              key={key}
              type="monotone"
              dataKey={key}
              name={key}
              stroke={METRIC_COLORS[key] || '#94a3b8'}
              strokeWidth={2}
              dot={{ r: 4, fill: METRIC_COLORS[key] || '#94a3b8' }}
              activeDot={{ r: 6 }}
              hide={!activeDataKeys.includes(key)}
            />
          ))}
        </Recharts.LineChart>
      </Recharts.ResponsiveContainer>
    );
  } else {
    return (
      <Recharts.ResponsiveContainer width="100%" height="100%">
        <Recharts.BarChart data={sortedData} margin={{ top: 5, right: 20, left: 10, bottom: 30 }}>
          <Recharts.CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <Recharts.XAxis 
            dataKey="displayName" 
            tick={{ fontSize: 12 }} 
            stroke="#737373"
            angle={-30}
            textAnchor="end"
            height={70}
            interval={0} // Force display all x-axis ticks
          />
          <Recharts.YAxis 
            domain={yAxisDomain}
            label={
              yAxisLabel ? {
                value: yAxisLabel,
                angle: -90,
                position: 'insideLeft',
                style: { textAnchor: 'middle', fontSize: 12 }
              } : undefined
            }
            tick={{ fontSize: 12 }}
            stroke="#737373"
          />
          <Recharts.Tooltip content={renderTooltip} />
          <Recharts.Legend />
          {dataKeys.map((key) => (
            <Recharts.Bar
              key={key}
              dataKey={key}
              name={key}
              fill={METRIC_COLORS[key] || '#94a3b8'}
              radius={[4, 4, 0, 0]}
              barSize={30}
              hide={!activeDataKeys.includes(key)}
            />
          ))}
        </Recharts.BarChart>
      </Recharts.ResponsiveContainer>
    );
  }
};

export default MetricTrendChart;
