
import React from "react";
import { Table } from "@/components/ui/table";
import ResultsTableHeader from "./components/TableHeader";
import TableContent from "./components/TableContent";
import TablePagination from "./components/TablePagination";

type SortField = 'start_date' | 'chapter_name' | 'project_name' | 'testing_type' | 'sus_score' | 'csat_index';

interface ResultsTableProps {
  results: any[];
  loading: boolean;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  itemsPerPage: number;
  onItemsPerPageChange?: (value: number) => void;
  sortField?: SortField | null;
  onSort?: (field: SortField) => void;
}

const ResultsTable: React.FC<ResultsTableProps> = ({
  results,
  loading,
  currentPage,
  totalPages,
  onPageChange,
  itemsPerPage,
  onItemsPerPageChange,
  sortField,
  onSort
}) => {
  const handleItemsPerPageChange = (value: number) => {
    if (onItemsPerPageChange) {
      onItemsPerPageChange(value);
    }
  };

  return (
    <div className="flex flex-col">
      <div className="overflow-x-auto">
        <Table>
          <ResultsTableHeader 
            sortField={sortField || null}
            onSort={onSort || (() => {})}
          />
          <TableContent 
            loading={loading} 
            results={results}
          />
        </Table>
      </div>
      
      {!loading && results.length > 0 && totalPages > 1 && (
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
          itemsPerPage={itemsPerPage}
          onItemsPerPageChange={handleItemsPerPageChange}
        />
      )}
    </div>
  );
};

export default ResultsTable;
