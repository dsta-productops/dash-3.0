// @ts-nocheck
import React, { useState } from "react";
import { CheckCircle, AlertCircle, ChevronDown, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import TooltipHelper from "@/components/ui/TooltipHelper";
interface ReviewStepProps {
  validationResults: {
    totalRecords: number;
    validRecords: number;
    hasErrors: boolean;
    errorMessages?: string[];
    fileContent?: string;
    responses?: any[];
  };
  fileName?: string;
  testingType: 'prototype' | 'system';
}
const ReviewStep: React.FC<ReviewStepProps> = ({
  validationResults,
  fileName = "validation_results.csv",
  testingType
}) => {
  // Treat empty files (no records) as an error condition
  const hasError = validationResults.hasErrors || validationResults.totalRecords === 0;
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Get column headers based on testing type
  const getColumnHeaders = () => {
    const standardHeaders = testingType === 'prototype'
      ? ['User Needs', 'Ease of Use', 'L&F', 'CSAT']
      : ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9', 'Q10', 'L&F', 'Sys Perf', 'Needs', 'CSAT'];
    
    // Detect extra columns from responses beyond standard fields
    if (validationResults.responses && validationResults.responses.length > 0) {
      const standardKeys = testingType === 'prototype'
        ? ['needs', 'easeOfUse', 'lookAndFeel', 'csat']
        : ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','lookAndFeel','performance','needs','csat'];
      
      const firstResponse = validationResults.responses[0];
      const extraKeys = Object.keys(firstResponse).filter(k => !standardKeys.includes(k));
      return [...standardHeaders, ...extraKeys];
    }
    
    return standardHeaders;
  };
  return <div className="text-base">
      <p className="text-gray-600 mb-4">
        Review the validation results for your uploaded file:
      </p>
      
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <div className="bg-gray-100 p-4">
          <div className="font-semibold">Result</div>
        </div>
        
        <div className="p-4 items-center">
          <div className="flex items-center">
            {hasError ? <>
                <AlertCircle className="h-5 w-5 text-red-500 mr-2 flex-shrink-0" />
                <span className="text-base">
                  {validationResults.totalRecords === 0 ? `No data found in "${fileName}"` : validationResults.errorMessages && validationResults.errorMessages.length > 0 ? `${validationResults.errorMessages.length} error(s) found in "${fileName}"` : `Erroneous data found in "${fileName}"`}
                </span>
              </> : <>
                <CheckCircle className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                <span className="text-base">
                  {`All ${validationResults.totalRecords} records in "${fileName}" are valid`}
                </span>
              </>}
          </div>
        </div>
      </div>
      
      {validationResults.hasErrors && validationResults.errorMessages && <div className="mt-4">
          <p className="text-red-500 text-sm mb-2 font-medium">
            Error summary for "{fileName}":
          </p>
          <div className="max-h-60 overflow-y-auto border border-red-200 rounded-md p-3 bg-red-50">
            {validationResults.errorMessages.map((error, index) => <p key={index} className="text-sm text-red-600 mb-1">{error}</p>)}
          </div>
          <p className="mt-2 text-sm text-gray-600">
            Please fix the issues in your file and re-upload to continue.
          </p>
        </div>}
      
      {!validationResults.hasErrors && validationResults.totalRecords > 0 && <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-700 text-sm">
            All {validationResults.totalRecords} records in "{fileName}" successfully validated. You can proceed to add this data.
          </p>
        </div>}

      {validationResults.totalRecords === 0 && <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-700 text-sm">
            No data records found in "{fileName}". Please ensure your file contains data rows in addition to headers.
            Data should start from row 2 (immediately after headers) with one respondent per row.
          </p>
        </div>}

      {/* Data Preview Section - Only show if validation is successful */}
      {!validationResults.hasErrors && validationResults.totalRecords > 0 && validationResults.responses && validationResults.responses.length > 0 && <div className="mt-4">
          <Collapsible open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
            <CollapsibleTrigger className="flex items-center justify-between w-full p-3 bg-gray-50 hover:bg-gray-100 rounded-md border border-gray-200 text-left">
              <span className="font-medium text-gray-700">Preview Data ({validationResults.responses.length} responses)</span>
              {isPreviewOpen ? <ChevronDown className="h-4 w-4 text-gray-500" /> : <ChevronRight className="h-4 w-4 text-gray-500" />}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="border border-gray-200 rounded-md">
                <ScrollArea className="w-full whitespace-nowrap rounded-md">
                  <div className="max-h-96 min-w-max">
                    <table className="w-max min-w-full caption-bottom text-base">
                      <thead className="sticky top-0 bg-white [&_tr]:border-b">
                        <tr className="border-b transition-colors">
                          <th className="h-12 whitespace-nowrap px-1 py-2 text-left align-middle text-xs font-semibold text-black">S/N</th>
                          {getColumnHeaders().map((header, index) => <th key={index} className="h-12 whitespace-nowrap px-1 py-2 text-left align-middle text-xs font-semibold text-black">
                              {header}
                            </th>)}
                        </tr>
                      </thead>
                      <tbody className="[&_tr:last-child]:border-0">
                        {validationResults.responses.map((response, index) => <tr key={index} className="border-b transition-colors">
                            <td className="whitespace-nowrap px-1 py-2 align-middle text-xs font-bold text-[#121212]">
                              {index + 1}
                            </td>
                            {Object.values(response).map((value: any, valueIndex) => {
                        const displayValue = value !== null && value !== undefined ? String(value) : '-';
                        if (displayValue.length > 20) {
                          const truncatedValue = displayValue.substring(0, 20) + '...';
                          return <td key={valueIndex} className="whitespace-nowrap px-1 py-2 align-middle text-xs font-normal text-[#121212]">
                                     <TooltipHelper content={displayValue}>
                                       <span className="cursor-help">{truncatedValue}</span>
                                     </TooltipHelper>
                                   </td>;
                        }
                        return <td key={valueIndex} className="whitespace-nowrap px-1 py-2 align-middle text-xs font-normal text-[#121212]">
                                   {displayValue}
                                 </td>;
                      })}
                          </tr>)}
                      </tbody>
                    </table>
                  </div>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>}
    </div>;
};
export default ReviewStep;