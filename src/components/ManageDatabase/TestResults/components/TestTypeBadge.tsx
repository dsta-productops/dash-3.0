
// @ts-nocheck

import React from "react";
import { Badge } from "@/components/ui/badge";

interface TestTypeBadgeProps {
  testType: string;
  projectType?: string;
}

const TestTypeBadge: React.FC<TestTypeBadgeProps> = ({ testType, projectType }) => {
  const type = testType.toLowerCase();
  
  if (projectType === 'non-digital') {
    return (
      <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs font-medium">
        Non-digital
      </Badge>
    );
  }

  if (type === 'baseline') {
    return (
      <Badge variant="baseline" className="rounded-full px-3 py-1 text-xs font-medium">
        Baseline
      </Badge>
    );
  }
  
  return (
    <Badge 
      variant={type === 'prototype' ? 'prototype' : 'system'} 
      className="rounded-full px-3 py-1 text-xs font-medium"
    >
      {type === 'prototype' ? 'Prototype' : 'System'}
    </Badge>
  );
};

export default TestTypeBadge;
