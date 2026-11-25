// @ts-nocheck
import React, { useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import aiIllustration from "@/assets/ai-insights-illustration.png";

interface AIInsightsCardProps {
  projectName: string;
  testingType: 'all' | 'prototype' | 'system';
  projectType?: string;
  okrSummary?: string;
  baselineMetrics?: {
    sus?: number;
    csat?: number;
    totalTests?: number;
    totalUsers?: number;
    lookAndFeel?: number;
    performance?: number;
    easeOfUse?: number;
    userNeeds?: number;
    csatResponseCount?: number;
  };
  metrics: {
    sus: number;
    csat: number;
    totalTests: number;
    totalUsers: number;
    lookAndFeel?: number;
    performance?: number;
    easeOfUse?: number;
    userNeeds?: number;
    nps?: number;
    customMetrics?: string;
  };
}

const AIInsightsCard: React.FC<AIInsightsCardProps> = ({ projectName, testingType, projectType, okrSummary, baselineMetrics, metrics }) => {
  const [insights, setInsights] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const generateInsights = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-project-insights", {
        body: { projectName, testingType, projectType, metrics, okrSummary, baselineMetrics }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setInsights(data.insights);
    } catch (err: any) {
      console.error("Failed to generate insights:", err);
      toast({
        title: "Error",
        description: err.message || "Failed to generate insights. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-50 p-4 rounded-lg h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-foreground text-base font-medium">AI Insights</h3>
        </div>
        <div className="flex items-center gap-2">
          {!insights && !loading &&
          <button
            className="ai-pill flex items-center justify-center gap-2 px-4 py-1 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-gray-700 transition-colors text-sm"
            onClick={generateInsights}>
            
              <Sparkles className="h-3 w-3" />
              Generate Insights
            </button>
          }
          {insights &&
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={generateInsights}
            disabled={loading}>
            
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          }
        </div>
      </div>

      {!insights && !loading &&
      <div className="flex-1 flex flex-col items-center justify-center gap-2 -mt-[15px]">
          <img src={aiIllustration} alt="AI Insights illustration" className="h-24 w-auto opacity-80" />
          <p className="text-muted-foreground text-center max-w-[280px] leading-relaxed text-xs -mt-[10px]">
            Get an automated summary of findings, risks, and recommended actions based on test results and OKR progress.
          </p>
        </div>
      }

      {loading &&
      <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
          <Skeleton className="h-4 w-full" />
        </div>
      }

      {insights && !loading &&
      <div className="text-xs text-muted-foreground leading-relaxed prose prose-sm max-w-none [&_p]:mb-1 [&_ul]:my-0 [&_li]:my-0.5 overflow-y-auto flex-1 min-h-0">
          <ReactMarkdown>{insights}</ReactMarkdown>
        </div>
      }
    </div>);

};

export default AIInsightsCard;