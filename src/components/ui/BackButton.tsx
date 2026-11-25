// @ts-nocheck

import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BackButtonProps {
  onClick?: () => void;
  className?: string;
  children?: React.ReactNode;
  variant?: "default" | "outline" | "ghost";
}

const BackButton: React.FC<BackButtonProps> = ({
  onClick,
  className,
  children = "Back",
  variant = "ghost"
}) => {
  const navigate = useNavigate();

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate(-1);
    }
  };

  return (
    <Button
      variant={variant}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center text-gray-700 hover:text-[#1b65f8] p-0 h-auto font-normal",
        className
      )}
    >
      <ArrowLeft className="h-4 w-4 mr-1" />
      <span>{children}</span>
    </Button>
  );
};

export default BackButton;