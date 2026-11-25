
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';
import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      timeRange = '30days', 
      chapterId = null, 
      testingType = 'all',
      insightType = 'trends'
    } = await req.json();

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Calculate date range
    const now = new Date();
    let startDate = new Date();
    
    switch (timeRange) {
      case '7days':
        startDate.setDate(now.getDate() - 7);
        break;
      case '30days':
        startDate.setDate(now.getDate() - 30);
        break;
      case '90days':
        startDate.setDate(now.getDate() - 90);
        break;
      case '1year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setDate(now.getDate() - 30);
    }

    // Build query based on filters
    let metricsQuery = supabaseClient
      .from('survey_metrics')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });

    if (chapterId) {
      metricsQuery = metricsQuery.eq('chapter_name', chapterId);
    }

    if (testingType !== 'all') {
      metricsQuery = metricsQuery.eq('testing_type', testingType);
    }

    const { data: metrics, error: metricsError } = await metricsQuery;

    if (metricsError) {
      throw new Error('Failed to fetch metrics data');
    }

    // Get corresponding surveys for context
    let surveysQuery = supabaseClient
      .from('surveys')
      .select('id, project_name, chapter_name, testing_type, start_date, end_date, remarks')
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });

    if (chapterId) {
      surveysQuery = surveysQuery.eq('chapter_name', chapterId);
    }

    if (testingType !== 'all') {
      surveysQuery = surveysQuery.eq('testing_type', testingType);
    }

    const { data: surveys, error: surveysError } = await surveysQuery;

    // Prepare data summary for AI
    let dataSummary = `UX Metrics Analysis\n`;
    dataSummary += `Time Range: ${timeRange}\n`;
    dataSummary += `Chapter Filter: ${chapterId || 'All'}\n`;
    dataSummary += `Testing Type: ${testingType}\n`;
    dataSummary += `Analysis Type: ${insightType}\n\n`;

    if (metrics && metrics.length > 0) {
      // Calculate aggregates
      const avgSUS = metrics.filter(m => m.sus_score).reduce((acc, m) => acc + m.sus_score, 0) / metrics.filter(m => m.sus_score).length;
      const avgCSAT = metrics.filter(m => m.csat_index).reduce((acc, m) => acc + m.csat_index, 0) / metrics.filter(m => m.csat_index).length;
      const totalResponses = metrics.reduce((acc, m) => acc + (m.response_count || 0), 0);

      dataSummary += `Aggregate Metrics (${metrics.length} surveys):\n`;
      dataSummary += `- Average SUS Score: ${avgSUS.toFixed(1)}\n`;
      dataSummary += `- Average CSAT Index: ${avgCSAT.toFixed(1)}%\n`;
      dataSummary += `- Total Responses: ${totalResponses}\n\n`;

      // Group by project for trends
      const projectMetrics = metrics.reduce((acc, metric) => {
        if (!acc[metric.project_name]) {
          acc[metric.project_name] = [];
        }
        acc[metric.project_name].push(metric);
        return acc;
      }, {});

      dataSummary += `Project Performance:\n`;
      Object.entries(projectMetrics).forEach(([projectName, projectData]) => {
        const typedProjectData = projectData as any[];
        const projectSUS = typedProjectData.filter((m: any) => m.sus_score).map((m: any) => m.sus_score);
        const projectCSAT = typedProjectData.filter((m: any) => m.csat_index).map((m: any) => m.csat_index);
        
        dataSummary += `- ${projectName}: `;
        if (projectSUS.length > 0) {
          dataSummary += `SUS ${(projectSUS.reduce((a: number, b: number) => a + b, 0) / projectSUS.length).toFixed(1)}`;
        }
        if (projectCSAT.length > 0) {
          dataSummary += `, CSAT ${(projectCSAT.reduce((a: number, b: number) => a + b, 0) / projectCSAT.length).toFixed(1)}%`;
        }
        dataSummary += ` (${typedProjectData.length} surveys)\n`;
      });
    } else {
      dataSummary += `No metrics data found for the specified criteria.\n`;
    }

    // Add survey context
    if (surveys && surveys.length > 0) {
      dataSummary += `\nRecent Survey Activity:\n`;
      surveys.slice(0, 10).forEach(survey => {
        dataSummary += `- ${survey.project_name} (${survey.testing_type}): ${survey.start_date}\n`;
      });
    }

    let systemPrompt = `You are a UX analytics expert. Analyze the provided metrics data and generate actionable insights.

Based on the insight type requested:

TRENDS: Focus on patterns over time, identify improving/declining metrics, seasonal patterns
PERFORMANCE: Compare against industry benchmarks (SUS <68 poor, 68-80.2 good, ≥80.3 excellent; CSAT Index: <50% poor, 50-74% good, ≥75% excellent)
RECOMMENDATIONS: Provide specific, actionable suggestions for improvement
SUMMARY: High-level overview with key takeaways

Industry Context:
- SUS scores: <68 poor, 68-80.2 good, ≥80.3 excellent
- CSAT Index: <50% poor, 50-74% good, ≥75% excellent
- Response rates: >30% per survey is good

Provide specific, data-driven insights with clear recommendations.`;

    // Call OpenAI API
    const openAIResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: `Generate ${insightType} insights from this UX metrics data:\n\n${dataSummary}`
          }
        ],
        temperature: 0.3,
        max_tokens: 1200,
      }),
    });

    if (!openAIResponse.ok) {
      throw new Error(`OpenAI API error: ${openAIResponse.status}`);
    }

    const data = await openAIResponse.json();
    const insights = data.choices[0]?.message?.content;

    if (!insights) {
      throw new Error('No insights generated');
    }

    return new Response(
      JSON.stringify({
        insights,
        filters: {
          timeRange,
          chapterId,
          testingType,
          insightType
        },
        dataPoints: {
          metricsCount: metrics?.length || 0,
          surveysCount: surveys?.length || 0,
          dateRange: {
            start: startDate.toISOString(),
            end: now.toISOString()
          }
        },
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in ai-generate-insights function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'An unexpected error occurred',
        timestamp: new Date().toISOString()
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
