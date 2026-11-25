import React from "react";
import { TableHead, TableHeader as UITableHeader, TableRow } from "@/components/ui/table";
import SortIcon from "@/components/ui/SortIcon";
type SortField = 'start_date' | 'chapter_name' | 'project_name' | 'testing_type' | 'sus_score' | 'csat' | 'csat_index';
interface ResultsTableHeaderProps {
  sortField: SortField | null;
  onSort: (field: SortField) => void;
}
const ResultsTableHeader: React.FC<ResultsTableHeaderProps> = ({
  sortField,
  onSort
}) => {
  return <UITableHeader>
      <TableRow>
        <TableHead onClick={() => onSort('start_date')} className="min-w-[150px] cursor-pointer bg-gray-200">
          <div className="flex items-center font-semibold">
            Date
            <SortIcon active={sortField === 'start_date'} />
          </div>
        </TableHead>
        <TableHead onClick={() => onSort('chapter_name')} className="cursor-pointer bg-gray-200">
          <div className="flex items-center font-semibold">
            Chapter
            <SortIcon active={sortField === 'chapter_name'} />
          </div>
        </TableHead>
        <TableHead onClick={() => onSort('project_name')} className="cursor-pointer bg-gray-200">
          <div className="flex items-center py-[8px] font-semibold">
            Project
            <SortIcon active={sortField === 'project_name'} />
          </div>
        </TableHead>
        <TableHead onClick={() => onSort('testing_type')} className="text-left cursor-pointer bg-gray-200">
          <div className="flex items-center font-semibold">
            Test Type
            <SortIcon active={sortField === 'testing_type'} />
          </div>
        </TableHead>
        <TableHead onClick={() => onSort('sus_score')} className="text-left cursor-pointer bg-gray-200">
          <div className="flex items-center font-semibold">
            SUS
            <SortIcon active={sortField === 'sus_score'} />
          </div>
        </TableHead>
        <TableHead onClick={() => onSort('csat')} className="text-left cursor-pointer bg-gray-200">
          <div className="flex items-center font-semibold">
            CSAT
            <SortIcon active={sortField === 'csat'} />
          </div>
        </TableHead>
        <TableHead className="text-left bg-gray-200 font-semibold">Users</TableHead>
      </TableRow>
    </UITableHeader>;
};
export default ResultsTableHeader;