
import React from "react";
import { TestingType } from "@/lib/types";
import { fiscalYears } from "@/lib/data/fiscalYears";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ChapterFilterTabsProps {
  selectedYearId: string;
  setSelectedYearId: (id: string) => void;
  selectedQuarterId: string | null;
  setSelectedQuarterId: (id: string | null) => void;
  selectedTestingType: TestingType;
  setSelectedTestingType: (type: TestingType) => void;
  activeTab: 'projects' | 'chart' | 'rawData';
  setActiveTab: (tab: 'projects' | 'chart' | 'rawData') => void;
}

const ChapterFilterTabs: React.FC<ChapterFilterTabsProps> = ({
  selectedYearId,
  setSelectedYearId,
  selectedQuarterId,
  setSelectedQuarterId,
  selectedTestingType,
  setSelectedTestingType
}) => {
  const selectedYear = fiscalYears.find(y => y.id === selectedYearId);

  return (
    <>
      {/* Filter Section */}
      <div className="mb-6">
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Financial Year</label>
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Quarter</label>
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
      </div>
    </>
  );
};

export default ChapterFilterTabs;
