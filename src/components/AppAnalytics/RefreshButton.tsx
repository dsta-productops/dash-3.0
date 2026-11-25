// @ts-nocheck
import React, { useState } from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface RefreshButtonProps {
  onRefresh: () => Promise<any>;
}

const RefreshButton: React.FC<RefreshButtonProps> = ({ onRefresh }) => {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <button
      onClick={handleRefresh}
      disabled={refreshing}
      className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
      title="Refresh data"
    >
      <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
    </button>
  );
};

export default RefreshButton;
