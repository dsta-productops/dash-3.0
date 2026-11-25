
// @ts-nocheck
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import * as LucideReact from 'lucide-react';
import { recalculateAllCSATIndexValues } from '@/utils/recalculateCSATIndex';
import * as Sonner from 'sonner';

const { useState } = React;
const { RefreshCw, CheckCircle, AlertCircle } = LucideReact;
const { toast } = Sonner;

const CSATRecalculator: React.FC = () => {
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [lastResult, setLastResult] = useState<{ success: boolean; message: string; updated: number } | null>(null);

  const handleRecalculateCSAT = async () => {
    setIsRecalculating(true);
    setLastResult(null);
    
    try {
      const result = await recalculateAllCSATIndexValues();
      setLastResult(result);
      
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setLastResult({
        success: false,
        message: errorMessage,
        updated: 0
      });
      toast.error(`Recalculation failed: ${errorMessage}`);
    } finally {
      setIsRecalculating(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5" />
          CSAT Index Recalculator
        </CardTitle>
        <CardDescription>
          Recalculate all CSAT Index values using the new methodology:
          <br />
          <strong>Prototype:</strong> Average of 3 questions ≥5/6 = 100%, &lt;5/6 = 0%
          <br />
          <strong>System:</strong> Average of 3 components (SUS-6pt, Look&Feel, Performance) ≥5/6 = 100%, &lt;5/6 = 0%
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          onClick={handleRecalculateCSAT}
          disabled={isRecalculating}
          className="w-full"
        >
          {isRecalculating ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Recalculating CSAT Index...
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 h-4 w-4" />
              Recalculate All CSAT Index Values
            </>
          )}
        </Button>
        
        {lastResult && (
          <div className={`p-4 rounded-lg border ${
            lastResult.success 
              ? 'bg-green-50 border-green-200 text-green-800' 
              : 'bg-red-50 border-red-200 text-red-800'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {lastResult.success ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-600" />
              )}
              <span className="font-medium">
                {lastResult.success ? 'Success' : 'Error'}
              </span>
            </div>
            <p className="text-sm">{lastResult.message}</p>
            {lastResult.success && lastResult.updated > 0 && (
              <p className="text-sm mt-1">
                Updated {lastResult.updated} survey CSAT Index values
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CSATRecalculator;
