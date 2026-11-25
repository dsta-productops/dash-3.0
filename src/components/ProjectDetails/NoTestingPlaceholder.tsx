// @ts-nocheck
import React from "react";
import { NavigateFunction } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
interface NoTestingPlaceholderProps {
  navigate: NavigateFunction;
}
const NoTestingPlaceholder: React.FC<NoTestingPlaceholderProps> = ({
  navigate
}) => {
  return <div className="bg-white border border-gray-200 p-16 text-center rounded-lg">
      <h3 className="text-xl font-medium text-neutral-900 mb-4">No testing conducted yet</h3>
      <p className="text-neutral-600 mb-8">Get started by creating a survey to collect user feedback.</p>
      
    </div>;
};
export default NoTestingPlaceholder;