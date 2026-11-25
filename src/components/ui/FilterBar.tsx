
// @ts-nocheck
import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { FiscalYear, Quarter, SortOption, TestingType } from "@/lib/types";
import CustomButton from "./CustomButton";
import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface FilterBarProps {
  fiscalYears: FiscalYear[];
  onYearChange: (yearId: string) => void;
  onQuarterChange: (quarterId: string | null) => void;
  onSortChange?: (sortOption: SortOption) => void;
  onTestingTypeChange?: (testingType: TestingType) => void;
  showTestingTypeFilter?: boolean;
  selectedYearId?: string;
  selectedQuarterId?: string | null;
  className?: string;
}

const FilterBar: React.FC<FilterBarProps> = ({
  fiscalYears,
  onYearChange,
  onQuarterChange,
  onSortChange,
  onTestingTypeChange,
  showTestingTypeFilter = false,
  selectedYearId: propSelectedYearId,
  selectedQuarterId: propSelectedQuarterId,
  className,
}) => {
  const [selectedYear, setSelectedYear] = useState<string>(propSelectedYearId || fiscalYears[0]?.id || '');
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(propSelectedQuarterId || null);
  const [selectedSort, setSelectedSort] = useState<SortOption>('recent');
  const [selectedTestingType, setSelectedTestingType] = useState<TestingType>('all');
  
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  
  const handleYearChange = (yearId: string) => {
    setSelectedYear(yearId);
    setSelectedQuarter(null);
    onYearChange(yearId);
    onQuarterChange(null);
  };
  
  const handleQuarterChange = (quarterId: string | null) => {
    setSelectedQuarter(quarterId);
    onQuarterChange(quarterId);
  };
  
  const handleSortChange = (sortOption: SortOption) => {
    setSelectedSort(sortOption);
    if (onSortChange) onSortChange(sortOption);
    setSortDropdownOpen(false);
  };
  
  const handleTestingTypeChange = (testingType: TestingType) => {
    setSelectedTestingType(testingType);
    if (onTestingTypeChange) onTestingTypeChange(testingType);
  };
  
  const selectedYearObj = fiscalYears.find(y => y.id === selectedYear);
  
  return (
    <div className={cn("p-4 grid grid-cols-2 gap-4", className)}>
      {/* Fiscal Year Select */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Financial Year</label>
        <Select value={selectedYear} onValueChange={handleYearChange}>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {fiscalYears.map(year => (
              <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      
      {/* Quarter Select */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Quarter</label>
        <Select value={selectedQuarter || 'all'} onValueChange={value => handleQuarterChange(value === 'all' ? null : value)} disabled={selectedYear === 'all-time'}>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue placeholder={selectedYear === 'all-time' ? 'N/A' : undefined} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Quarters</SelectItem>
            {selectedYearObj?.quarters.map(quarter => (
              <SelectItem key={quarter.id} value={quarter.id}>
                {quarter.name.replace("Q1", "Q1 (Apr-Jun)")
                  .replace("Q2", "Q2 (Jul-Sep)")
                  .replace("Q3", "Q3 (Oct-Dec)")
                  .replace("Q4", "Q4 (Jan-Mar)")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      
      {/* Sort Dropdown */}
      {onSortChange && (
        <div className="relative md:col-span-2">
          <button 
            onClick={() => setSortDropdownOpen(!sortDropdownOpen)}
            className="flex items-center justify-between min-w-[170px] px-4 py-2 bg-white border border-neutral-200 rounded-md text-sm font-medium text-neutral-700 hover:bg-neutral-50 focus:outline-none ml-auto"
          >
            {selectedSort === 'recent' ? 'Most Recent' : 
             selectedSort === 'csatAsc' ? 'CSAT Index (Low to High)' : 
             'CSAT Index (High to Low)'} 
            <ChevronDown className="ml-2 h-4 w-4" />
          </button>
          
          {sortDropdownOpen && (
            <div className="absolute right-0 z-10 mt-1 w-[220px] bg-white border border-neutral-200 rounded-md shadow-lg animate-fade-in">
              <button
                onClick={() => handleSortChange('recent')}
                className={cn(
                  "block w-full text-left px-4 py-2 text-sm hover:bg-neutral-50",
                  selectedSort === 'recent' ? "bg-blue-50 text-blue-DEFAULT" : "text-neutral-700"
                )}
              >
                Most Recent
              </button>
              <button
                onClick={() => handleSortChange('csatAsc')}
                className={cn(
                  "block w-full text-left px-4 py-2 text-sm hover:bg-neutral-50",
                  selectedSort === 'csatAsc' ? "bg-blue-50 text-blue-DEFAULT" : "text-neutral-700"
                )}
              >
                CSAT Index (Low to High)
              </button>
              <button
                onClick={() => handleSortChange('csatDesc')}
                className={cn(
                  "block w-full text-left px-4 py-2 text-sm hover:bg-neutral-50",
                  selectedSort === 'csatDesc' ? "bg-blue-50 text-blue-DEFAULT" : "text-neutral-700"
                )}
              >
                CSAT Index (High to Low)
              </button>
            </div>
          )}
        </div>
      )}
      
      {/* Testing Type Filter */}
      {showTestingTypeFilter && onTestingTypeChange && (
        <div className="flex mt-2 md:mt-0 space-x-2 md:col-span-2">
          <CustomButton
            variant={selectedTestingType === 'all' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleTestingTypeChange('all')}
          >
            All Testing
          </CustomButton>
          <CustomButton
            variant={selectedTestingType === 'prototype' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleTestingTypeChange('prototype')}
          >
            Prototype Testing
          </CustomButton>
          <CustomButton
            variant={selectedTestingType === 'system' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleTestingTypeChange('system')}
          >
            System Testing
          </CustomButton>
        </div>
      )}
    </div>
  );
};

export default FilterBar;
