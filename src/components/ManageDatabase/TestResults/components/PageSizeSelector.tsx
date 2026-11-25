
// @ts-nocheck

import React from "react";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface PageSizeSelectorProps {
  itemsPerPage: number;
  onItemsPerPageChange: (value: number) => void;
}

const PageSizeSelector: React.FC<PageSizeSelectorProps> = ({ 
  itemsPerPage, 
  onItemsPerPageChange 
}) => {
  const pageSizeOptions = [5, 10, 15, 20, 25];

  return (
    <div className="flex items-center text-sm text-gray-700">
      <span className="text-xs text-gray-500">Display items per page: </span> 
      <DropdownMenu>
        <DropdownMenuTrigger className="mx-2 inline-flex items-center justify-between border border-gray-300 rounded-md py-1 px-2 bg-white text-sm hover:bg-gray-50">
          {itemsPerPage}
          <ChevronDown className="h-4 w-4 ml-2" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="bg-white">
          {pageSizeOptions.map(size => (
            <DropdownMenuItem 
              key={size} 
              onClick={() => onItemsPerPageChange(size)} 
              className={`${itemsPerPage === size ? 'bg-gray-100' : ''} cursor-pointer`}
            >
              {size}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default PageSizeSelector;
