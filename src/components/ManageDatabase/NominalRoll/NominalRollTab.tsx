// @ts-nocheck
import React from 'react';
import NominalRollTable from './NominalRollTable';
import { useNominalRoll } from './useNominalRoll';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
const NominalRollTab: React.FC = () => {
  const {
    data,
    isLoading,
    error,
    refetch
  } = useNominalRoll();
  if (error) {
    return <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold">Nominal Roll</h2>
          <Button variant="outline" size="sm" onClick={refetch}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </div>
        <div className="text-center py-10 text-red-600 bg-red-50 rounded-md">
          Error loading nominal roll data: {error}
        </div>
      </div>;
  }
  return <div className="space-y-6">
      <NominalRollTable data={data} isLoading={isLoading} onRefetch={refetch} />
    </div>;
};
export default NominalRollTab;