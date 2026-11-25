
import React from "react";
import { cn } from "@/lib/utils";
import TooltipHelper from "./TooltipHelper";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  description?: string;
  trend?: string;
  trendLabel?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  className?: string;
  valueClassName?: string;
  showTooltip?: boolean;
}

const CSAT_TOOLTIP = "CSAT Index indicates the percentage of highly satisfied users who rated the system 5 and above, out of 6.";

const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  icon,
  description,
  trend,
  trendLabel,
  trendDirection = 'neutral',
  className,
  valueClassName,
  showTooltip = false
}) => {
  // Replace titles with more descriptive versions
  let displayTitle = title;
  if (title === "Test Sessions") {
    displayTitle = "System Test Sessions";
  } else if (title === "System SUS") {
    displayTitle = "Average SUS";
  }
  
  return <div className={cn("bg-white border border-gray-200 rounded-lg p-5", className)}>
      <div className="flex flex-col">
        <h3 className="text-left text-4xl font-bold text-blue-600">
          {value}
        </h3>
        
        <div className="flex items-center">
          <p className="text-sm text-gray-500">{displayTitle}</p>
          
          {showTooltip && displayTitle.toLowerCase().includes("csat index") && <TooltipHelper content={CSAT_TOOLTIP} className="ml-1 cursor-help" />}
        </div>
        
        {description && <p className="mt-1 text-xs text-gray-500">{description}</p>}
        
        {trend && <div className="mt-2 flex items-center ">
            <span className={cn("inline-flex items-center text-xs font-medium", trendDirection === 'up' ? "text-green-600" : trendDirection === 'down' ? "text-red-600" : "text-gray-600")}>
              {trendDirection === 'up' ? "↑" : trendDirection === 'down' ? "↓" : "→"} {trend}
            </span>
            {trendLabel && <span className="ml-1 text-xs text-gray-500">{trendLabel}</span>}
          </div>}
      </div>
    </div>;
};

export default StatsCard;
