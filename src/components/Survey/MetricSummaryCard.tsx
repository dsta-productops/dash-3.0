// @ts-nocheck

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import TooltipHelper from "@/components/ui/TooltipHelper";
import { InfoIcon } from "lucide-react";
interface MetricSummaryCardProps {
  title: string;
  value: string | number;
  description?: string;
  tooltip?: string;
  centerAlignment?: boolean;
}
const MetricSummaryCard: React.FC<MetricSummaryCardProps> = ({
  title,
  value,
  description,
  tooltip,
  centerAlignment = false
}) => {
  return <Card>
      <CardHeader className="pb-2 text-center">
        <CardTitle className="font-medium flex justify-center items-center text-base">
          {title}
          {tooltip && <TooltipHelper content={tooltip} icon={<InfoIcon className="h-4 w-4 text-gray-400 ml-1" />} />}
        </CardTitle>
        {description && <CardDescription className="text-center">{description}</CardDescription>}
      </CardHeader>
      <CardContent className="text-center">
        <p className="text-2xl font-bold text-blue-600">{value}</p>
      </CardContent>
    </Card>;
};
export default MetricSummaryCard;