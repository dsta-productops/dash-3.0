
// @ts-nocheck

import React from "react";
import { Info } from "lucide-react";
import LineChartComponent from "@/components/ui/chart/LineChartComponent";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface ChartSectionProps {
  chartData: {
    sus: any[];
    easeOfUse: any[];
    lookAndFeel: any[];
    userNeeds: any[];
    csat: any[];
  };
  csatToPercentage: (score: number) => number;
  isPrototype?: boolean;
}

const ChartSection: React.FC<ChartSectionProps> = ({
  chartData,
  csatToPercentage,
  isPrototype = false
}) => {
  const hasChartData = chartData.sus.length > 0 || 
                        chartData.easeOfUse.length > 0 || 
                        chartData.lookAndFeel.length > 0 || 
                        chartData.userNeeds.length > 0;

  if (!hasChartData) return null;
  
  // Safety: Transform any potential null/undefined values and ensure dates are from start_date
  const safeData = {
    sus: chartData.sus?.filter(Boolean).map(item => ({
      ...item,
      // Ensure we're using the correct date field - should be based on survey start_date
      date: item.date || item.surveyDate || item.start_date
    })) || [],
    easeOfUse: chartData.easeOfUse?.filter(Boolean).map(item => ({
      ...item,
      date: item.date || item.surveyDate || item.start_date
    })) || [],
    lookAndFeel: chartData.lookAndFeel?.filter(Boolean).map(item => ({
      ...item,
      date: item.date || item.surveyDate || item.start_date
    })) || [], 
    userNeeds: chartData.userNeeds?.filter(Boolean).map(item => ({
      ...item,
      date: item.date || item.surveyDate || item.start_date
    })) || [],
    csat: chartData.csat?.filter(Boolean).map(item => ({
      ...item,
      date: item.date || item.surveyDate || item.start_date
    })) || []
  };
  
  // Calculate Y-axis domain based on chart data
  const calculateYAxisDomain = () => {
    return [0, 100];
  };
  
  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-neutral-900">Metric Trends</h2>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-4 w-4 text-gray-400" />
            </TooltipTrigger>
            <TooltipContent>
              <p className="max-w-xs">Shows the trend of metrics over time based on survey start dates.</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        {/* SUS Score Chart */}
        {safeData.sus.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-medium text-neutral-900 mb-4">SUS Score</h3>
            <div className="h-[300px]">
              <LineChartComponent 
                data={safeData.sus} 
                dataKeys={["value"]}
                activeDataKeys={["value"]}
                calculateYAxisDomain={() => [0, 100]}
                yAxisLabel="Score"
              />
            </div>
          </div>
        )}
        
        {/* Usability Metrics Chart */}
        {safeData.easeOfUse.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-medium text-neutral-900 mb-4">Usability Metrics</h3>
            <div className="h-[300px]">
              <LineChartComponent 
                data={safeData.easeOfUse.map(item => ({
                  ...item,
                  name: item.name,
                  type: 'Ease of Use',
                  value: item.value
                }))} 
                dataKeys={["value"]}
                activeDataKeys={["value"]}
                calculateYAxisDomain={() => [0, 5]}
                yAxisLabel="Score"
              />
            </div>
          </div>
        )}
        
        {/* Look and Feel Chart */}
        {safeData.lookAndFeel.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-medium text-neutral-900 mb-4">Look and Feel</h3>
            <div className="h-[300px]">
              <LineChartComponent 
                data={safeData.lookAndFeel} 
                dataKeys={["value"]}
                activeDataKeys={["value"]}
                calculateYAxisDomain={() => [0, 5]}
                yAxisLabel="Score"
              />
            </div>
          </div>
        )}
        
        {/* User Needs Chart */}
        {safeData.userNeeds.length > 0 && (
          <div>
            <h3 className="text-lg font-medium text-neutral-900 mb-4">Meet User Needs</h3>
            <div className="h-[300px]">
              <LineChartComponent 
                data={safeData.userNeeds} 
                dataKeys={["value"]}
                activeDataKeys={["value"]}
                calculateYAxisDomain={() => [0, 5]}
                yAxisLabel="Score"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChartSection;
