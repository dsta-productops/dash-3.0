
import React from "react";
import { cn } from "@/lib/utils";
import { CHART_COLORS, DEFAULT_COLORS } from "./ChartConstants";

interface ChartLegendToggleProps {
  dataKeys: string[];
  activeDataKeys: string[];
  toggleDataKey: (dataKey: string) => void;
  metricLabels?: Record<string, string>;
}

const ChartLegendToggle: React.FC<ChartLegendToggleProps> = ({
  dataKeys,
  activeDataKeys,
  toggleDataKey,
  metricLabels
}) => {
  // Helper function to get color for a data key
  const getColorForDataKey = (dataKey: string, index: number): string => {
    // First check if the dataKey exists in CHART_COLORS
    if (CHART_COLORS[dataKey]) {
      return CHART_COLORS[dataKey];
    }
    
    // If not, use the default colors array with index
    return DEFAULT_COLORS[index % DEFAULT_COLORS.length];
  };

  return (
    <div className="flex flex-wrap gap-3 mt-4">
      {dataKeys.map((dataKey, index) => (
        <button
          key={dataKey}
          onClick={() => toggleDataKey(dataKey)}
          className={cn(
            "inline-flex items-center px-2.5 py-1.5 rounded-md text-xs font-medium",
            activeDataKeys.includes(dataKey)
              ? "bg-gray-100 text-gray-800"
              : "bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-800"
          )}
        >
          <span 
            className="w-3 h-3 rounded-full mr-1.5" 
            style={{ backgroundColor: getColorForDataKey(dataKey, index) }}
          ></span>
          {metricLabels && metricLabels[dataKey] ? metricLabels[dataKey] : dataKey}
        </button>
      ))}
    </div>
  );
};

export default ChartLegendToggle;
