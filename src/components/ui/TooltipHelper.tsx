
// @ts-nocheck
import React, { useState } from "react";
import { Info } from "lucide-react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface TooltipHelperProps {
  content: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

const TooltipHelper: React.FC<TooltipHelperProps> = ({
  content,
  icon = <Info className="h-4 w-4 text-gray-400 cursor-pointer" />,
  className,
  children
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const touchStartRef = React.useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    touchStartRef.current = true;
    setIsOpen(!isOpen);
  };

  const handleClick = (e: React.MouseEvent) => {
    // Prevent click from firing after touch event
    if (touchStartRef.current) {
      touchStartRef.current = false;
      e.preventDefault();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip open={isOpen} onOpenChange={setIsOpen}>
        <TooltipTrigger asChild>
          <span 
            className={`cursor-pointer inline-flex ${className}`}
            onClick={handleClick}
            onTouchStart={handleTouchStart}
            onMouseEnter={() => setIsOpen(true)}
            onMouseLeave={() => setIsOpen(false)}
          >
            {children || icon}
          </span>
        </TooltipTrigger>
        <TooltipPrimitive.Portal>
          <TooltipContent className="max-w-xs whitespace-pre-wrap break-words overflow-wrap-anywhere z-[100]" side="top" align="end">
            <div className="text-sm leading-relaxed">{content}</div>
          </TooltipContent>
        </TooltipPrimitive.Portal>
      </Tooltip>
    </TooltipProvider>
  );
};

export default TooltipHelper;
