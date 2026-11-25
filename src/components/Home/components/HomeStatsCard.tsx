
import React from "react";
import { Card } from "@/components/ui/card";
import TooltipHelper from "@/components/ui/TooltipHelper";

interface HomeStatsCardProps {
  value: string | number;
  label: string;
  showTooltip?: boolean;
  tooltipContent?: string;
  isLoading: boolean;
}

const HomeStatsCard: React.FC<HomeStatsCardProps> = ({
  value,
  label,
  showTooltip = false,
  tooltipContent,
  isLoading
}) => {
  return (
    <Card className="p-6 bg-white border-none shadow-none">
      <div className="flex items-start h-full flex-col">
        <span className="text-4xl font-bold text-[#1b65f8]">
          {isLoading ? '–' : value}
        </span>
        <div className="flex items-center">
          <span className="text-sm text-gray-500">{label}</span>
          
          {showTooltip && tooltipContent && (
            <TooltipHelper content={tooltipContent} className="ml-1 cursor-help" />
          )}
        </div>
      </div>
    </Card>
  );
};

export default HomeStatsCard;
