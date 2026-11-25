
// @ts-nocheck
import React, { useState } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";
import LineChartComponent from "./chart/LineChartComponent";
import BarChartComponent from "./chart/BarChartComponent";
import ChartLegendToggle from "./chart/ChartLegendToggle";
import { DEFAULT_COLORS } from "./chart/ChartConstants";
import { ChartData } from "@/components/ui/chart-types";

interface ChartContainerProps {
  title: string;
  description?: string;
  data: ChartData[];
  type?: "bar" | "line";
  yAxisLabel?: string;
  className?: string;
  height?: number;
  colors?: {
    primary: string;
    secondary?: string;
  };
  metrics?: string[]; // Metrics to display
  metricLabels?: Record<string, string>; // Label mapping for metrics
  showLegend?: boolean; 
}

const ChartContainer: React.FC<ChartContainerProps> = ({
  title,
  description,
  data,
  type = "bar",
  yAxisLabel,
  className,
  height = 300,
  colors = { primary: "#1b65f8", secondary: "#93c5fd" },
  metrics,
  metricLabels,
  showLegend = true
}) => {
  const [visibleDataKeys, setVisibleDataKeys] = useState<string[]>([]);
  
  // Extract all dataKeys from the data
  const getDataKeys = () => {
    if (metrics && metrics.length > 0) {
      return metrics;
    }
    
    const dataKeys = new Set<string>();
    data.forEach(item => {
      if (item.dataKey) {
        dataKeys.add(item.dataKey);
      }
    });
    return Array.from(dataKeys);
  };
  
  const dataKeys = getDataKeys();
  const isMultiLine = dataKeys.length > 1;
  
  // If no keys are selected, show all
  const activeDataKeys = visibleDataKeys.length > 0 ? visibleDataKeys : dataKeys;
  
  const toggleDataKey = (dataKey: string) => {
    setVisibleDataKeys(prev => {
      if (prev.includes(dataKey)) {
        // If it's the only visible key, don't remove it
        if (prev.length === 1) return prev;
        return prev.filter(key => key !== dataKey);
      } else {
        return [...prev, dataKey];
      }
    });
  };
  
  // Format chart data with displayName property
  const chartData = data.map(item => ({
    ...item,
    displayName: item.date 
      ? new Date(item.date).toLocaleDateString("en-US", { month: "short", year: "2-digit" })
      : item.name
  }));

  // Domain calculation for Y axis - fixed to return a tuple
  const calculateYAxisDomain = (): [number | string, number | string] => {
    if (dataKeys.includes('nps') || dataKeys.includes('NPS')) {
      return [-100, 100];
    }
    return ['auto', 'auto'];
  };

  return (
    <div className={cn("bg-white border border-gray-200 rounded-lg p-6", className)}>
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-neutral-900 text-left">{title}</h3>
        {description && <p className="text-sm text-neutral-500 mt-1 text-left">{description}</p>}
        
        {/* Legend for multi-line charts that allows toggling */}
        {isMultiLine && showLegend && (
          <ChartLegendToggle
            dataKeys={dataKeys}
            activeDataKeys={activeDataKeys}
            toggleDataKey={toggleDataKey}
            metricLabels={metricLabels}
          />
        )}
      </div>

      <div style={{ height: `${height}px` }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          {type === "bar" ? (
            <BarChartComponent
              data={chartData}
              dataKeys={dataKeys}
              activeDataKeys={activeDataKeys}
              yAxisLabel={yAxisLabel}
              metricLabels={metricLabels}
              showLegend={isMultiLine && showLegend}
              calculateYAxisDomain={calculateYAxisDomain}
            />
          ) : (
            <LineChartComponent
              data={chartData}
              dataKeys={dataKeys}
              activeDataKeys={activeDataKeys}
              yAxisLabel={yAxisLabel}
              metricLabels={metricLabels}
              showLegend={isMultiLine && showLegend}
              calculateYAxisDomain={calculateYAxisDomain}
            />
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ChartContainer;
