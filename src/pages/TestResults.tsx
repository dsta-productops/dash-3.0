// @ts-nocheck
import React, { useState, useMemo, useEffect } from "react";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus } from "lucide-react";
import ResultsTable from "@/components/ManageDatabase/TestResults/ResultsTable";
import { useTestResults } from "@/components/ManageDatabase/TestResults/useTestResults";
import { useSortedResults } from "@/components/ManageDatabase/TestResults/hooks/useSortedResults";
import BulkUploadDialog from "@/components/ManageDatabase/BulkUploadDialog";
import CustomButton from "@/components/ui/CustomButton";
import { fiscalYears } from "@/lib/data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const TestResults: React.FC = () => {
  const { isUXSC, isSuperAdmin, supabaseUser } = useAuth();
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;

  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedYearId, setSelectedYearId] = useState<string>(fiscalYears[0]?.id || '');
  const [selectedQuarterId, setSelectedQuarterId] = useState<string | null>(null);
  
  const [userProjects, setUserProjects] = useState<string[]>([]);

  const { filteredResults, loading, refreshData } = useTestResults();

  // Fetch user's tagged projects from both onboarding_project and project_team_members
  useEffect(() => {
    const fetchUserProjects = async () => {
      if (!isRegularOrDsta || !supabaseUser) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_project, work_email, email, display_name')
        .eq('id', supabaseUser.id)
        .maybeSingle();

      const onboardingIds: string[] = profile?.onboarding_project || [];

      const userEmail = profile?.work_email || profile?.email || supabaseUser.email;
      const displayName = profile?.display_name;
      let teamProjectIds: string[] = [];

      if (userEmail || displayName) {
        const orFilters: string[] = [];
        if (userEmail) orFilters.push(`email_address.eq.${userEmail}`);
        if (displayName) orFilters.push(`name.eq.${displayName}`);

        const { data: nominalData } = await supabase
          .from('nominal_roll')
          .select('id')
          .or(orFilters.join(','))
          .eq('is_archived', false);

        if (nominalData && nominalData.length > 0) {
          const memberIds = nominalData.map(n => n.id);
          const { data: teamData } = await supabase
            .from('project_team_members')
            .select('project_id')
            .in('team_member_id', memberIds);

          teamProjectIds = (teamData || []).map(t => t.project_id);
        }
      }

      setUserProjects([...new Set([...onboardingIds, ...teamProjectIds])]);
    };
    fetchUserProjects();
  }, [supabaseUser, isRegularOrDsta]);

  // Split results into my projects and other projects
  const myResults = useMemo(() => {
    if (!isRegularOrDsta || userProjects.length === 0) return filteredResults;
    return filteredResults.filter(r => userProjects.includes(r.project_id));
  }, [filteredResults, userProjects, isRegularOrDsta]);

  const currentResults = isRegularOrDsta ? myResults : filteredResults;

  const { sortField, sortedResults, handleSort } = useSortedResults(currentResults);

  useEffect(() => {
    refreshData(selectedYearId, selectedQuarterId);
  }, [selectedYearId, selectedQuarterId, refreshData]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(sortedResults.length / itemsPerPage)), [sortedResults, itemsPerPage]);

  const paginatedResults = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedResults.slice(start, start + itemsPerPage);
  }, [sortedResults, currentPage, itemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, selectedYearId, selectedQuarterId, sortField]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filtersAndButton = (
    <>
      {/* Mobile Add Button */}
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

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-row gap-2 sm:gap-4 items-end">
          <div className="w-auto">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Financial Year</label>
            <Select value={selectedYearId} onValueChange={setSelectedYearId}>
              <SelectTrigger className="w-full sm:w-48 border border-gray-300 rounded px-4 py-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {fiscalYears.map(year => <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="w-auto">
            <label className="block text-sm font-medium mb-1 text-left text-gray-400">Quarter</label>
            <Select value={selectedQuarterId || 'all'} onValueChange={value => setSelectedQuarterId(value === 'all' ? null : value)} disabled={selectedYearId === 'all-time'}>
              <SelectTrigger className="w-full sm:w-48 border border-gray-300 rounded px-4 py-2">
                <SelectValue placeholder={selectedYearId === 'all-time' ? 'N/A' : undefined} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Quarters</SelectItem>
                {fiscalYears.find(y => y.id === selectedYearId)?.quarters.map(quarter => (
                  <SelectItem key={quarter.id} value={quarter.id}>
                    {quarter.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Desktop Add Button */}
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
    </>
  );

  const resultsTable = (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <ResultsTable
        results={paginatedResults}
        loading={loading}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        onItemsPerPageChange={setItemsPerPage}
        sortField={sortField}
        onSort={handleSort}
      />
    </div>
  );

  return (
    <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="mb-1 text-left text-3xl font-semibold">Test Results</h1>
        <p className="text-gray-600 text-left">View and manage test results across your projects</p>
      </div>

      <div className="space-y-6">
        {filtersAndButton}
        {resultsTable}
      </div>
    </div>
  );
};

export default TestResults;
