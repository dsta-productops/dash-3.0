
import React from "react";
import { fiscalYears } from "@/lib/data";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const FilterSection: React.FC = () => {
  return (
    <div className="grid grid-cols-3 gap-4 bg-white p-4 border border-gray-200 rounded-lg">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Financial Year</label>
        <Select defaultValue={fiscalYears[0]?.id}>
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
        <Select defaultValue="all">
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Quarters</SelectItem>
            {fiscalYears[0]?.quarters.map(quarter => (
              <SelectItem key={quarter.id} value={quarter.id}>
                {quarter.name.replace("Q1", "Q1 (Apr-Jun)")
                  .replace("Q2", "Q2 (Jul-Sep)")
                  .replace("Q3", "Q3 (Oct-Dec)")
                  .replace("Q4", "Q4 (Jan-Mar)")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1 text-left">Test Type</label>
        <Select defaultValue="all">
          <SelectTrigger className="w-full border border-gray-300 rounded px-4 py-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tests</SelectItem>
            <SelectItem value="prototype">Prototype Testing</SelectItem>
            <SelectItem value="system">System Testing</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default FilterSection;
