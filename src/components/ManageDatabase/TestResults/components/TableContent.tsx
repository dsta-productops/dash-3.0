
import React from "react";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import ResultsTableRow from "./ResultsTableRow";

interface TableContentProps {
  loading: boolean;
  results: any[];
}

const TableContent: React.FC<TableContentProps> = ({ loading, results }) => {
  if (loading) {
    return (
      <TableBody>
        <TableRow>
          <TableCell colSpan={7} className="text-center py-8">
            Loading test results...
          </TableCell>
        </TableRow>
      </TableBody>
    );
  }

  if (results.length === 0) {
    return (
      <TableBody>
        <TableRow>
          <TableCell colSpan={7} className="text-center py-8 text-[16px] font-normal text-[#121212]">
            No test results found matching your filters.
          </TableCell>
        </TableRow>
      </TableBody>
    );
  }

  return (
    <TableBody>
      {results.map(result => (
        <ResultsTableRow key={result.id} result={result} />
      ))}
    </TableBody>
  );
};

export default TableContent;
