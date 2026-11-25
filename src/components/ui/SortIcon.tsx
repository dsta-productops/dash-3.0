
// @ts-nocheck
import React from 'react';
import { ArrowUpDown } from 'lucide-react';

interface SortIconProps {
  active?: boolean;
  className?: string;
}

const SortIcon: React.FC<SortIconProps> = ({ active, className }) => (
  <ArrowUpDown
    className={`inline h-4 w-4 ml-1 hover:text-neutral-900 transition-colors ${
      active ? 'text-neutral-900' : 'text-neutral-500'
    } ${className || ''}`}
    size={16}
  />
);

export default SortIcon;
