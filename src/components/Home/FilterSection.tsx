
import React from "react";
import { fiscalYears } from "@/lib/data";
import { TestingType } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface FilterSectionProps {
  selectedYearId: string;
  setSelectedYearId: (value: string) => void;
  selectedQuarterId: string | null;
  setSelectedQuarterId: (value: string | null) => void;
  selectedTestingType: TestingType;
  setSelectedTestingType: (value: TestingType) => void;
}

const FilterSection: React.FC<FilterSectionProps> = ({
  selectedYearId,
  setSelectedYearId,
  selectedQuarterId,
  setSelectedQuarterId,
  selectedTestingType,
  setSelectedTestingType
}) => {
  const selectedYear = fiscalYears.find(y => y.id === selectedYearId);

  return (
    <div className="flex flex-row gap-2 sm:gap-4 mb-8">
      <div className="w-1/2 sm:w-48">
        <label className="block text-sm font-medium mb-1 text-left text-gray-400">Financial Year</label>
        <Select value={selectedYearId} onValueChange={setSelectedYearId}>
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
      <div className="w-1/2 sm:w-48">
        <label className="block text-sm font-medium mb-1 text-left text-gray-400">Quarter</label>
        <Select value={selectedQuarterId || 'all'} onValueChange={value => setSelectedQuarterId(value === 'all' ? null : value)} disabled={selectedYearId === 'all-time'}>
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue placeholder={selectedYearId === 'all-time' ? 'N/A' : undefined} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Quarters</SelectItem>
            {selectedYear?.quarters.map(quarter => (
              <SelectItem key={quarter.id} value={quarter.id}>
                {quarter.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default FilterSection;
