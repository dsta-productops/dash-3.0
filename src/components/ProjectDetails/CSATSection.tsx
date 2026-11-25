
// @ts-nocheck

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import TooltipHelper from "@/components/ui/TooltipHelper";

interface CSATSectionProps {
  csatScore: number;
  totalUsers: number;
}

const CSAT_TOOLTIP = "CSAT Index is a holistic measure based on the collective suite of survey questions administered to the user. In adherence to SNDGO's benchmark, a good CSAT Index is pegged to a score of 5 and above out of 6 for at least 75% of the surveyed users.";

const CSATSection: React.FC<CSATSectionProps> = ({ csatScore, totalUsers }) => {
  // Convert CSAT score (0-5) to percentage and calculate users with 5+ rating
  const csatPercentage = Math.round(csatScore * 20);
  const usersWithHighRating = Math.round(totalUsers * (csatPercentage / 100));
  
  return (
    <Card className="border border-gray-200">
      <CardContent className="p-6">
        <div className="flex items-center mb-4">
          <h3 className="text-xl font-bold text-neutral-900">CSAT Index</h3>
          <TooltipHelper content={CSAT_TOOLTIP} className="ml-2" />
        </div>
        
        <div className="grid grid-cols-3 gap-6">
          <div>
            <h4 className="text-4xl font-bold text-[#1b65f8]">{csatScore.toFixed(1)}</h4>
            <p className="text-sm text-gray-500 mt-1">Current CSAT Index</p>
          </div>
          
          <div>
            <h4 className="text-4xl font-bold text-[#1b65f8]">{csatPercentage}%</h4>
            <p className="text-sm text-gray-500 mt-1">Users with 5+ rating</p>
          </div>
          
          <div>
            <h4 className="text-4xl font-bold text-[#1b65f8]">{totalUsers}</h4>
            <p className="text-sm text-gray-500 mt-1">Total Respondents</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CSATSection;
