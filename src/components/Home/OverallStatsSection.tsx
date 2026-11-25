
import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useOverallStats } from "./hooks/useOverallStats";
import { useUserProjectIds } from "./hooks/useUserProjectIds";
import { fiscalYears } from "@/lib/data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import InfoIcon from "lucide-react/dist/esm/icons/info";
import TooltipHelper from "@/components/ui/TooltipHelper";

interface OverallStatsSectionProps {
  selectedYearId: string;
  setSelectedYearId: (value: string) => void;
  selectedQuarterId: string | null;
  setSelectedQuarterId: (value: string | null) => void;
}

const CSAT_SCORE_TOOLTIP = "CSAT indicates the percentage of highly satisfied users who rated the system 5 and above, out of 6.";
const SUS_TOOLTIP = "System Usability Scale (SUS) is an industry measure where a score of 68 and above is considered above average and usable.";

const OverallStatsSection: React.FC<OverallStatsSectionProps> = ({
  selectedYearId,
  setSelectedYearId,
  selectedQuarterId,
  setSelectedQuarterId
}) => {
  const { isSuperAdmin, isUXSC, activeRole, supabaseUser } = useAuth();
  const isDstaStaff = activeRole === 'user_non_di' || activeRole === 'dsta_user';
  const isVendor = activeRole === 'user_vendor';
  const isRegularOrDsta = !isUXSC && !isSuperAdmin;

  // Fetch user's tagged projects from both onboarding_project and project_team_members
  const { userProjectIds } = useUserProjectIds(supabaseUser, isRegularOrDsta);

  const {
    totalProjects,
    totalTests,
    totalUsers,
    avgSUS,
    avgCSATScore,
    isLoading
  } = useOverallStats(selectedYearId, selectedQuarterId, isRegularOrDsta ? (userProjectIds ?? []) : undefined);

  const selectedYear = fiscalYears.find((y) => y.id === selectedYearId);

  const formattedSUS = avgSUS > 0 ? avgSUS.toFixed(1) : "0.0";
  const formattedCSATScore = avgCSATScore > 0 ? `${avgCSATScore.toFixed(1)}%` : "0.0%";

  const [isTooltipOpen, setIsTooltipOpen] = React.useState(false);

  return (
    <div className="h-full flex flex-col">
      {/* Header with inline filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4 min-h-8">
        <h2 className="text-xl font-semibold text-neutral-900">Overall Statistics</h2>
        <Tooltip open={isTooltipOpen} onOpenChange={setIsTooltipOpen}>
          <TooltipTrigger asChild>
            <span className="cursor-pointer" onClick={(e) => {e.preventDefault();e.stopPropagation();setIsTooltipOpen(!isTooltipOpen);}}>
              <InfoIcon className="h-4 w-4 text-gray-400" />
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p>The overall statistics is based on the average of System Test session results across all the projects.</p>
          </TooltipContent>
        </Tooltip>
        <div className="flex gap-2 ml-auto">
          <Select value={selectedYearId} onValueChange={setSelectedYearId}>
            <SelectTrigger className="w-[100px] h-8 text-xs border border-gray-300 rounded">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fiscalYears.map((year) =>
              <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
              )}
            </SelectContent>
          </Select>
          <Select value={selectedQuarterId || 'all'} onValueChange={(value) => setSelectedQuarterId(value === 'all' ? null : value)} disabled={selectedYearId === 'all-time'}>
            <SelectTrigger className="w-[120px] h-8 text-xs border border-gray-300 rounded">
              <SelectValue placeholder={selectedYearId === 'all-time' ? 'N/A' : undefined} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Quarters</SelectItem>
              {selectedYear?.quarters.map((quarter) =>
              <SelectItem key={quarter.id} value={quarter.id}>
                  {quarter.name.replace("Q1", "Q1 (Apr-Jun)").replace("Q2", "Q2 (Jul-Sep)").replace("Q3", "Q3 (Oct-Dec)").replace("Q4", "Q4 (Jan-Mar)")}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Big metric cards row */}
      <div className="grid grid-cols-2 gap-2 mb-2 flex-1">
        <div className="rounded-lg p-3 flex flex-col items-center justify-center" style={{ backgroundColor: '#f9fafb' }}>
          <span className="text-4xl font-bold" style={{ color: isSuperAdmin ? '#FF9B4E' : isUXSC ? '#BF69F8' : (isDstaStaff || isVendor) ? '#09AF20' : '#1b65f8' }}>
            {isLoading ? '–' : formattedSUS}
          </span>
          <div className="flex items-center gap-1 mt-1">
            <span className="text-xs text-gray-600">SUS</span>
            <TooltipHelper content={SUS_TOOLTIP} className="cursor-help" />
          </div>
        </div>
        <div className="rounded-lg p-3 flex flex-col items-center justify-center" style={{ backgroundColor: '#f9fafb' }}>
          <span className="text-4xl font-bold" style={{ color: isSuperAdmin ? '#FF9B4E' : isUXSC ? '#BF69F8' : (isDstaStaff || isVendor) ? '#09AF20' : '#1b65f8' }}>
            {isLoading ? '–' : formattedCSATScore}
          </span>
          <div className="flex items-center gap-1 mt-1">
            <span className="text-xs text-gray-600">CSAT</span>
            <TooltipHelper content={CSAT_SCORE_TOOLTIP} className="cursor-help" />
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-2">
      {/* Small count cards row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-[#f9fafb] rounded-lg p-3 flex items-center justify-between">
          <span className="text-xs text-gray-500 leading-tight">Total<br />Active Projects</span>
          <span className="text-xl font-bold text-neutral-900">{isLoading ? '–' : totalProjects}</span>
        </div>
        <div className="bg-[#f9fafb] rounded-lg p-3 flex items-center justify-between">
          <span className="text-xs text-gray-500 leading-tight">Total Test<br />Sessions</span>
          <span className="text-xl font-bold text-neutral-900">{isLoading ? '–' : totalTests}</span>
        </div>
        <div className="bg-[#f9fafb] rounded-lg p-3 flex items-center justify-between">
          <span className="text-xs text-gray-500 leading-tight">Total Test<br />Users</span>
          <span className="text-xl font-bold text-neutral-900">{isLoading ? '–' : totalUsers}</span>
        </div>
      </div>

      </div>
    </div>);

};

export default OverallStatsSection;