
import React from 'react';

interface TooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  formatter?: (value: any, name: string, props: any) => [string | number, string];
}

export const CustomTooltip: React.FC<TooltipProps> = ({ 
  active, 
  payload, 
  label,
  formatter
}) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  // Use displayName from payload if available, otherwise use label
  const displayLabel = payload[0]?.payload?.displayName || label;
  
  // Find test users from payload - only need to show it once
  const testUsers = payload[0]?.payload?.testUsers;
  
  return (
    <div className="bg-white p-4 border border-gray-200 shadow-md rounded-md">
      <p className="font-medium text-gray-800 mb-2">{displayLabel}</p>
      
      {/* Show test users once at the top if available */}
      {testUsers && (
        <p className="text-sm text-gray-500 mb-2">Test Users: {testUsers}</p>
      )}
      
      <div className="space-y-1">
        {payload.map((entry, index) => {
          let displayValue = entry.value;
          let displayName = entry.name;
          
          // Use formatter if provided
          if (formatter) {
            const [formattedValue, formattedName] = formatter(entry.value, entry.name, entry.payload);
            displayValue = formattedValue;
            displayName = formattedName;
          }
          
          // Check if this is a manual entry
          const isManualEntry = entry.payload && entry.payload[`${entry.name}IsManual`];
          
          return (
            <div key={`item-${index}`} className="flex items-center">
              <div 
                className="w-3 h-3 rounded-full mr-2" 
                style={{ backgroundColor: entry.color }} 
              />
              <span className="text-gray-700">
                {displayName}: <span className="font-medium">{displayValue}</span>
                {isManualEntry && <span className="text-xs ml-1 text-blue-600">(manual)</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
