
import React from "react";

interface StepIndicatorProps {
  stepNumber: number;
  currentStep: number;
  isLastStep?: boolean;
  title: string;
  summary?: string | React.ReactNode;
  children?: React.ReactNode;
}

const StepIndicator: React.FC<StepIndicatorProps> = ({
  stepNumber,
  currentStep,
  isLastStep = false,
  title,
  summary,
  children
}) => {
  const isActive = currentStep === stepNumber;
  const isCompleted = currentStep > stepNumber;

  return (
    <div className="flex mb-8">
      <div className="flex items-start mr-4">
        <div 
          className={`flex items-center justify-center w-8 h-8 rounded-full ${
            isCompleted 
              ? "bg-green-100 text-green-700 border-2 border-green-500" 
              : isActive
                ? "bg-blue-100 text-blue-700 border-2 border-blue-500"
                : "bg-gray-200 text-gray-700 border-2 border-gray-300"
          }`}
        >
          {stepNumber}
        </div>
        {!isLastStep && (
          <div className="h-full border-l border-gray-300 ml-4 mt-8"></div>
        )}
      </div>
      <div className={`flex-1 ${isLastStep ? 'ml-4' : 'ml-0'}`}>
        <h3 className="text-sm font-medium mb-2">{title}</h3>
        {isActive ? (
          <div className="text-base">
            {children}
          </div>
        ) : (
          <div className="text-gray-500 text-sm">
            {summary}
          </div>
        )}
      </div>
    </div>
  );
};

export default StepIndicator;
