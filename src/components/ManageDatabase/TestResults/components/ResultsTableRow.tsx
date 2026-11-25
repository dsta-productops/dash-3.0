
// @ts-nocheck

import React from "react";
import { Link } from "react-router-dom";
import { TableCell, TableRow } from "@/components/ui/table";
import TestTypeBadge from "./TestTypeBadge";
import { calculateSUS } from "@/components/Survey/utils/metricCalculations";

interface ResultsTableRowProps {
  result: any;
}

const ResultsTableRow: React.FC<ResultsTableRowProps> = ({ result }) => {
  const responsesList = result.survey_responses || [];
  const susScore = responsesList.length > 0 ? calculateSUS(responsesList, result.testing_type) : '-';
  const testUsers = responsesList.length || 0;

  // Calculate CSAT: percentage of users who scored 5 or above out of 6
  const calculateCSATScore = () => {
    if (responsesList.length === 0) return '-';
    let highScorers = 0;
    let total = 0;
    responsesList.forEach((response: any) => {
      const csatVal = response.responses?.csat;
      if (csatVal !== undefined && csatVal !== null) {
        total++;
        if (Number(csatVal) >= 5) highScorers++;
      }
    });
    if (total === 0) return '-';
    return `${((highScorers / total) * 100).toFixed(1)}%`;
  };

  const csatScore = calculateCSATScore();

  return (
    <TableRow>
      <TableCell className="font-medium text-[16px] font-normal text-[#121212] text-left">
        {new Date(result.start_date).toLocaleDateString()}
      </TableCell>
      <TableCell className="text-[16px] font-normal text-[#121212] text-left">
        {result.chapter_name}
      </TableCell>
      <TableCell className="text-[16px] font-normal text-[#121212] text-left">
        <Link to={`/project/${result.project_id}`} className="text-[#1b65f8] hover:underline">
          {result.project_name}
        </Link>
      </TableCell>
      <TableCell className="text-[16px] font-normal text-left">
        <TestTypeBadge testType={result.testing_type} />
      </TableCell>
      <TableCell className="text-[16px] font-normal text-[#121212] text-left">{susScore}</TableCell>
      <TableCell className="text-[16px] font-normal text-[#121212] text-left">{csatScore}</TableCell>
      <TableCell className="text-left text-[16px] font-normal text-[#121212]">{testUsers}</TableCell>
    </TableRow>
  );
};

export default ResultsTableRow;
