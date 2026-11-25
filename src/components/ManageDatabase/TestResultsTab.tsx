// @ts-nocheck
import React, { useState, useMemo, useEffect } from "react";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus } from "lucide-react";
import ResultsTable from "./TestResults/ResultsTable";
import { useTestResults } from "./TestResults/useTestResults";
import { useSortedResults } from "./TestResults/hooks/useSortedResults";
import BulkUploadDialog from "./BulkUploadDialog";
import CustomButton from "@/components/ui/CustomButton";
import { fiscalYears } from "@/lib/data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
const TestResultsTab: React.FC = () => {
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedYearId, setSelectedYearId] = useState<string>(fiscalYears[0]?.id || '');
  const [selectedQuarterId, setSelectedQuarterId] = useState<string | null>(null);
  const {
    filteredResults,
    loading,
    refreshData
  } = useTestResults();

  // Apply sorting to all filtered results
  const {
    sortField,
    sortedResults,
    handleSort
  } = useSortedResults(filteredResults);

  // Refresh data when filters change
  useEffect(() => {
    refreshData(selectedYearId, selectedQuarterId);
  }, [selectedYearId, selectedQuarterId, refreshData]);

  // Calculate total pages based on sorted results
  const totalPages = useMemo(() => Math.max(1, Math.ceil(sortedResults.length / itemsPerPage)), [sortedResults, itemsPerPage]);

  // Apply pagination to sorted results
  const paginatedResults = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedResults.slice(start, start + itemsPerPage);
  }, [sortedResults, currentPage, itemsPerPage]);

  // Reset to page 1 when filters change, items per page changes, or sorting changes
  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, selectedYearId, selectedQuarterId, sortField]);
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };
  const handleItemsPerPageChange = (value: number) => {
    setItemsPerPage(value);
  };
  const handleYearChange = (yearId: string) => {
    setSelectedYearId(yearId);
  };
  const handleQuarterChange = (quarterId: string | null) => {
    setSelectedQuarterId(quarterId);
  };
  return <div className="space-y-6">
      {/* Add Button - Mobile Only */}
      <div className="flex justify-end md:hidden">
        <AlertDialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <AlertDialogTrigger asChild>
            <CustomButton variant="text" size="sm" icon={<Plus className="h-4 w-4" />} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none">
              Add Test Result
            </CustomButton>
          </AlertDialogTrigger>
          <BulkUploadDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} currentStep={currentStep} setCurrentStep={setCurrentStep} refreshData={() => refreshData(selectedYearId, selectedQuarterId)} />
        </AlertDialog>
      </div>

      {/* Filters and Add Button */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-row gap-2 sm:gap-4">
          <div className="w-1/2 sm:w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Financial Year</label>
            <Select value={selectedYearId} onValueChange={handleYearChange}>
              <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {fiscalYears.map(year => <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          
          <div className="w-1/2 sm:w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Quarter</label>
            <Select value={selectedQuarterId || 'all'} onValueChange={value => handleQuarterChange(value === 'all' ? null : value)} disabled={selectedYearId === 'all-time'}>
              <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
                <SelectValue placeholder={selectedYearId === 'all-time' ? 'N/A' : undefined} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Quarters</SelectItem>
                {fiscalYears.find(y => y.id === selectedYearId)?.quarters.map(quarter => <SelectItem key={quarter.id} value={quarter.id}>
                    {quarter.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}
                  </SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        {/* Add Button - Desktop/Tablet Only */}
        <div className="hidden md:block">
          <AlertDialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <AlertDialogTrigger asChild>
              <CustomButton variant="text" size="sm" icon={<Plus className="h-4 w-4" />} className="text-blue-600 font-normal text-sm hover:bg-gray-200 bg-transparent border-none hover:text-blue-800">
                Add Test Result
              </CustomButton>
            </AlertDialogTrigger>
            <BulkUploadDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} currentStep={currentStep} setCurrentStep={setCurrentStep} refreshData={() => refreshData(selectedYearId, selectedQuarterId)} />
          </AlertDialog>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <ResultsTable results={paginatedResults} loading={loading} currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} itemsPerPage={itemsPerPage} onItemsPerPageChange={handleItemsPerPageChange} sortField={sortField} onSort={handleSort} />
      </div>
    </div>;
};
export default TestResultsTab;