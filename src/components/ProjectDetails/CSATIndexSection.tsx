
// @ts-nocheck

import React from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CSATIndexSectionProps {
  totalTests: number;
  totalUsers: number;
  csatIndex?: number;
}

const CSATIndexSection: React.FC<CSATIndexSectionProps> = ({
  totalTests,
  totalUsers,
  csatIndex
}) => {
  // Format score with one decimal place
  const formatScore = (score?: number): string => {
    if (score === undefined) return 'N/A';
    // Always display as percentage with one decimal place
    return `${score.toFixed(1)}%`;
  };

  return <div className="bg-white border border-gray-200 p-6 rounded-lg mb-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex flex-col items-start">
          <span className="text-4xl font-bold text-[#1b65f8]">{totalTests}</span>
          <div className="flex items-center">
            <span className="text-sm text-gray-500">Total Test Sessions</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">Total number of testing sessions conducted for this project.</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
        
        <div className="flex flex-col items-start">
          <span className="text-4xl font-bold text-[#1b65f8]">{totalUsers}</span>
          <span className="text-sm text-gray-500">Total Respondents</span>
        </div>

        <div className="flex flex-col items-start">
          <span className="text-4xl font-bold text-[#1b65f8]">
            {formatScore(csatIndex)}
          </span>
          <div className="flex items-center">
            <span className="text-sm text-gray-500">CSAT Index</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-4 w-4 ml-1 text-gray-400" />
                </TooltipTrigger>
                <TooltipContent>
                  <div className="max-w-xs text-xs p-1">
                    <p>CSAT Index indicates the percentage of highly satisfied users who rated the system 5 and above, out of 6.</p>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </div>
    </div>;
};

export default CSATIndexSection;
