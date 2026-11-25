
// @ts-nocheck

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Lightbulb, Filter } from 'lucide-react';

const InsightsGenerator: React.FC = () => {
  const [insights, setInsights] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [timeRange, setTimeRange] = useState<string>('30days');
  const [testingType, setTestingType] = useState<string>('all');
  const [insightType, setInsightType] = useState<string>('trends');
  const { toast } = useToast();

  const generateInsights = async () => {
    setIsLoading(true);
    setInsights('');

    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-insights-enhanced', {
        body: {
          timeRange,
          testingType,
          insightType
        }
      });

      if (error) throw error;

      setInsights(data.insights);
      
      toast({
        title: "Insights Generated",
        description: `Generated ${insightType} insights for ${timeRange}`,
      });
    } catch (error) {
      console.error('Error generating insights:', error);
      toast({
        title: "Error",
        description: "Failed to generate insights. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5" />
          AI Insights Generator
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Time Range</label>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7days">Last 7 days</SelectItem>
                <SelectItem value="30days">Last 30 days</SelectItem>
                <SelectItem value="90days">Last 90 days</SelectItem>
                <SelectItem value="1year">Last year</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Testing Type</label>
            <Select value={testingType} onValueChange={setTestingType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="system">System Testing</SelectItem>
                <SelectItem value="prototype">Prototype Testing</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Insight Type</label>
            <Select value={insightType} onValueChange={setInsightType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="trends">Trends Analysis</SelectItem>
                <SelectItem value="performance">Performance Review</SelectItem>
                <SelectItem value="recommendations">Recommendations</SelectItem>
                <SelectItem value="summary">Executive Summary</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button 
          onClick={generateInsights} 
          disabled={isLoading}
          className="w-full flex items-center gap-2"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Filter className="h-4 w-4" />
          )}
          Generate Insights
        </Button>

        {insights && (
          <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h3 className="font-semibold mb-3 text-blue-900">AI-Generated Insights:</h3>
            <div className="prose prose-sm max-w-none">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-blue-800">
                {insights}
              </div>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
              <p className="text-sm text-gray-600">Analyzing your UX data...</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default InsightsGenerator;
