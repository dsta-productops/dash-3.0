
// @ts-nocheck

import React from "react";
import { OkrStatus } from "@/services/okrService";
import { Badge } from "@/components/ui/badge";

interface OKRStatusBadgeProps {
  status: OkrStatus;
}

export const OKRStatusBadge: React.FC<OKRStatusBadgeProps> = ({ status }) => {
  const getVariant = () => {
    switch (status) {
      case "on track":
        return "bg-green-100 text-green-800 border-green-300";
      case "at risk":
        return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "paused":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "achieved":
        return "bg-purple-100 text-purple-800 border-purple-300";
      case "dropped":
        return "bg-gray-100 text-gray-800 border-gray-300";
      case "not met":
        return "bg-red-100 text-red-800 border-red-300";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300";
    }
  };

  return (
    <Badge 
      className={`font-normal rounded-full border px-2 py-1 whitespace-nowrap ${getVariant()}`}
      variant="outline"
    >
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
};
