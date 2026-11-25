
// @ts-nocheck
import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface ChartTooltipProps {
  children: React.ReactNode;
  content: React.ReactNode;
}

export function ChartTooltip({ children, content }: ChartTooltipProps) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const handleMouseLeave = () => setOpen(false);
    document.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  // ChartTooltip with fixed positioning to avoid layout shifting
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent 
          side="top" 
          align="center"
          sideOffset={5}
        >
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Custom tooltip component for Recharts
export const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-neutral-200 shadow-md rounded-md">
        <p className="text-sm font-medium">{payload[0].payload.displayName}</p>
        {payload.map((entry: any, index: number) => {
          // Don't show test users entries in tooltip
          if (entry.dataKey && entry.dataKey.includes('TestUsers')) return null;
          
          const testUsersKey = `${entry.dataKey}TestUsers`;
          const testUsers = payload[0].payload[testUsersKey];
          
          return (
            <div key={`tooltip-${index}`}>
              <p className="text-sm text-neutral-700" style={{ color: entry.stroke || entry.fill }}>
                {entry.name || entry.dataKey}: {typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value}
              </p>
              {testUsers && (
                <p className="text-xs text-neutral-500">
                  Test Users: {testUsers}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};
