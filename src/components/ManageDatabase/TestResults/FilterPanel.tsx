
import React from "react";
import { fiscalYears, chapters } from "@/lib/data";

interface FilterPanelProps {
  selectedYearId: string;
  setSelectedYearId: (id: string) => void;
  selectedQuarterId: string | null;
  setSelectedQuarterId: (id: string | null) => void;
  selectedChapterId: string | null;
  setSelectedChapterId: (id: string | null) => void;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  selectedYearId,
  setSelectedYearId,
  selectedQuarterId,
  setSelectedQuarterId,
  selectedChapterId,
  setSelectedChapterId
}) => {
  // Find the selected year to get its quarters
  const selectedYear = fiscalYears.find(year => year.id === selectedYearId);
  
  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newYearId = e.target.value;
    setSelectedYearId(newYearId);
    // Reset quarter when year changes
    setSelectedQuarterId(null);
  };
  
  const handleQuarterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const quarterId = e.target.value;
    setSelectedQuarterId(quarterId ? quarterId : null);
  };
  
  const handleChapterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const chapterId = e.target.value;
    setSelectedChapterId(chapterId ? chapterId : null);
  };
  
  return (
    <div className="flex flex-wrap gap-2 sm:gap-4 mb-6">
      <div className="w-1/3 md:w-auto">
        <label htmlFor="year-filter" className="block text-sm font-medium text-gray-700 mb-1">
          Fiscal Year
        </label>
        <select
          id="year-filter"
          className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
          value={selectedYearId}
          onChange={handleYearChange}
        >
          {fiscalYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
      </div>
      
      <div className="w-1/3 md:w-auto">
        <label htmlFor="quarter-filter" className="block text-sm font-medium text-gray-700 mb-1">
          Quarter
        </label>
        <select
          id="quarter-filter"
          className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
          value={selectedQuarterId || ''}
          onChange={handleQuarterChange}
        >
          <option value="">All Quarters</option>
          {selectedYear?.quarters.map((quarter) => (
            <option key={quarter.id} value={quarter.id}>
              {quarter.name}
            </option>
          ))}
        </select>
      </div>
      
      <div className="w-1/3 md:w-auto">
        <label htmlFor="chapter-filter" className="block text-sm font-medium text-gray-700 mb-1">
          Chapter
        </label>
        <select
          id="chapter-filter"
          className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
          value={selectedChapterId || ''}
          onChange={handleChapterChange}
        >
          <option value="">All Chapters</option>
          {chapters.map((chapter) => (
            <option key={chapter.id} value={chapter.id}>
              {chapter.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default FilterPanel;
