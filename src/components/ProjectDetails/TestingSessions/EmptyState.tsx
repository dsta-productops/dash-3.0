
// @ts-nocheck

import React from 'react';
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface EmptyStateProps {
  message?: string;
  buttonText?: string;
  navigateTo?: string;
}

const EmptyState: React.FC<EmptyStateProps> = ({ 
  message = "No testing sessions recorded yet.", 
  buttonText = "Create First Testing Session",
  navigateTo = "/surveys"
}) => {
  const navigate = useNavigate();
  
  return (
    <div className="bg-white border border-gray-200 p-12 text-center rounded-lg">
      <p className="text-neutral-600 mb-4">{message}</p>
      <Button 
        variant="default"
        onClick={() => navigate(navigateTo)}
      >
        {buttonText}
      </Button>
    </div>
  );
};

export default EmptyState;
