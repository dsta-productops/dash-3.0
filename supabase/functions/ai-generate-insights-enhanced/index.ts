import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';
import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Data validation helper
const validateAndCleanMetrics = (metrics: any[]) => {
  return metrics.map(metric => ({
    ...metric,
    // Cap CSAT at 100% and ensure it's not negative
    csat_index: metric["CSAT Index"] ? Math.min(100, Math.max(0, metric["CSAT Index"])) : null,
    // Cap SUS at 100 and ensure it's not negative
    sus_score: metric["SUS"] ? Math.min(100, Math.max(0, metric["SUS"])) : null,
    // Ensure response count is valid
    response_count: Math.max(0, metric.response_count || 0)
  }));
};

// Calculate confidence based on sample size
const getConfidenceLevel = (sampleSize: number, totalSurveys: number) => {
  if (sampleSize < 5) return 'Low';
  if (sampleSize < 15) return 'Medium';
  if (totalSurveys < 3) return 'Medium';
  return 'High';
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

    // Get metrics with validation
    let metricsQuery = supabaseClient
      .from('survey_metrics')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .gt('response_count', 0) // Only include surveys with responses
      .order('created_at', { ascending: false });

    if (chapterId) {
      metricsQuery = metricsQuery.eq('chapter_name', chapterId);
    }

    if (testingType !== 'all') {
      metricsQuery = metricsQuery.eq('testing_type', testingType);
    }

    const { data: rawMetrics, error: metricsError } = await metricsQuery;

    if (metricsError) {
      throw new Error('Failed to fetch metrics data');
    }

    // Clean and validate the data
    const metrics = validateAndCleanMetrics(rawMetrics || []);
    
    // Filter out surveys with insufficient responses for meaningful analysis
    const validMetrics = metrics.filter(m => m.response_count >= 2);

    // Get project context
    const { data: projects } = await supabaseClient
      .from('projects')
      .select('name, project_type, chapter_id');

    // Prepare enhanced data summary for AI
    let dataSummary = `Enhanced UX Metrics Analysis\n`;
    dataSummary += `Time Range: ${timeRange}\n`;
    dataSummary += `Chapter Filter: ${chapterId || 'All'}\n`;
    dataSummary += `Testing Type: ${testingType}\n`;
    dataSummary += `Analysis Type: ${insightType}\n\n`;

    // Data Quality Assessment
    const totalSurveys = metrics.length;
    const validSurveys = validMetrics.length;
    const dataQualityIssues = metrics.length - validMetrics.length;
    
    dataSummary += `Data Quality Assessment:\n`;
    dataSummary += `- Total Surveys Found: ${totalSurveys}\n`;
    dataSummary += `- Valid Surveys (≥2 responses): ${validSurveys}\n`;
    dataSummary += `- Surveys with Insufficient Data: ${dataQualityIssues}\n`;
    dataSummary += `- Data Confidence: ${getConfidenceLevel(validSurveys, totalSurveys)}\n\n`;

    if (validMetrics.length > 0) {
      // Calculate robust aggregates
      const susScores = validMetrics.filter(m => m.sus_score && m.sus_score <= 100).map(m => m.sus_score);
      const csatScores = validMetrics.filter(m => m.csat_index && m.csat_index <= 100).map(m => m.csat_index);
      const totalValidResponses = validMetrics.reduce((acc, m) => acc + m.response_count, 0);

      if (susScores.length > 0) {
        const avgSUS = susScores.reduce((a, b) => a + b, 0) / susScores.length;
        const medianSUS = susScores.sort((a, b) => a - b)[Math.floor(susScores.length / 2)];
        dataSummary += `SUS Score Analysis (${susScores.length} surveys):\n`;
        dataSummary += `- Average: ${avgSUS.toFixed(1)}\n`;
        dataSummary += `- Median: ${medianSUS.toFixed(1)}\n`;
        dataSummary += `- Range: ${Math.min(...susScores).toFixed(1)} - ${Math.max(...susScores).toFixed(1)}\n`;
        dataSummary += `- Benchmark: ${avgSUS < 68 ? 'Poor' : avgSUS < 80.3 ? 'Good' : 'Excellent'}\n\n`;
      }

      if (csatScores.length > 0) {
        const avgCSAT = csatScores.reduce((a, b) => a + b, 0) / csatScores.length;
        const medianCSAT = csatScores.sort((a, b) => a - b)[Math.floor(csatScores.length / 2)];
        dataSummary += `CSAT Index Analysis (${csatScores.length} surveys):\n`;
        dataSummary += `- Average: ${avgCSAT.toFixed(1)}%\n`;
        dataSummary += `- Median: ${medianCSAT.toFixed(1)}%\n`;
        dataSummary += `- Range: ${Math.min(...csatScores).toFixed(1)}% - ${Math.max(...csatScores).toFixed(1)}%\n`;
        dataSummary += `- Benchmark: ${avgCSAT < 50 ? 'Poor' : avgCSAT < 75 ? 'Good' : 'Excellent'}\n\n`;
      }

      dataSummary += `Response Quality:\n`;
      dataSummary += `- Total Responses: ${totalValidResponses}\n`;
      dataSummary += `- Average Responses per Survey: ${(totalValidResponses / validMetrics.length).toFixed(1)}\n`;
      dataSummary += `- Response Rate Assessment: ${totalValidResponses / validMetrics.length >= 10 ? 'Good' : 'Needs Improvement'}\n\n`;

      // Enhanced project analysis with trends
      const projectMetrics = validMetrics.reduce((acc, metric) => {
        if (!acc[metric.project_name]) {
          acc[metric.project_name] = [];
        }
        acc[metric.project_name].push(metric);
        return acc;
      }, {});

      dataSummary += `Detailed Project Performance:\n`;
      Object.entries(projectMetrics).forEach(([projectName, projectData]) => {
        const typedProjectData = projectData as any[];
        const projectSUS = typedProjectData.filter(m => m.sus_score && m.sus_score <= 100).map(m => m.sus_score);
        const projectCSAT = typedProjectData.filter(m => m.csat_index && m.csat_index <= 100).map(m => m.csat_index);
        const totalProjectResponses = typedProjectData.reduce((acc, m) => acc + m.response_count, 0);
        
        dataSummary += `\n- ${projectName}:\n`;
        dataSummary += `  * Surveys: ${typedProjectData.length}\n`;
        dataSummary += `  * Total Responses: ${totalProjectResponses}\n`;
        dataSummary += `  * Data Quality: ${getConfidenceLevel(totalProjectResponses, typedProjectData.length)}\n`;
        
        if (projectSUS.length > 0) {
          const avgSUS = projectSUS.reduce((a: number, b: number) => a + b, 0) / projectSUS.length;
          dataSummary += `  * SUS: ${avgSUS.toFixed(1)} (${avgSUS < 68 ? 'Poor' : avgSUS < 80.3 ? 'Good' : 'Excellent'})\n`;
        }
        
        if (projectCSAT.length > 0) {
          const avgCSAT = projectCSAT.reduce((a: number, b: number) => a + b, 0) / projectCSAT.length;
          dataSummary += `  * CSAT: ${avgCSAT.toFixed(1)}% (${avgCSAT < 50 ? 'Poor' : avgCSAT < 75 ? 'Good' : 'Excellent'})\n`;
        }
      });
    } else {
      dataSummary += `⚠️ No valid metrics data found for the specified criteria.\n`;
      dataSummary += `Possible issues:\n`;
      dataSummary += `- Insufficient survey responses (need ≥2 per survey)\n`;
      dataSummary += `- Data calculation errors requiring investigation\n`;
      dataSummary += `- No surveys conducted in the selected time range\n`;
    }

    // Enhanced system prompt with data validation awareness
    let systemPrompt = `You are a senior UX analytics expert with expertise in data quality and statistical analysis. You understand the importance of data reliability and always consider sample sizes and confidence levels when making recommendations.

IMPORTANT: This analysis includes data quality validation. Pay attention to:
- Sample sizes and confidence levels
- Data quality warnings
- Statistical significance

Based on the insight type requested:

TRENDS: 
- Identify patterns over time with statistical confidence
- Flag where sample sizes are too small for reliable trends
- Look for consistent patterns across multiple projects
- Consider seasonal or project lifecycle effects

PERFORMANCE: 
- Compare against industry benchmarks with confidence intervals
- Account for sample size when comparing projects
- Highlight statistically significant differences
- Note where more data is needed for reliable assessment

RECOMMENDATIONS: 
- Provide specific, actionable suggestions based on reliable data
- Prioritize recommendations by data confidence level
- Include data collection improvements where needed
- Focus on projects with sufficient data for meaningful insights

SUMMARY: 
- High-level overview emphasizing most reliable findings
- Clear confidence indicators for each insight
- Key data quality considerations for stakeholders

Industry Benchmarks (for statistically significant samples):
- SUS scores: <68 poor, 68-80.2 good, ≥80.3 excellent
- CSAT Index: <50% poor, 50-74% good, ≥75% excellent  
- Sample sizes: <5 unreliable, 5-14 cautionary, ≥15 reliable
- Response rates: ≥10 responses per survey preferred

Always include confidence levels in your analysis and flag data quality issues that affect reliability.`;

    // Call Lovable AI Gateway
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: `Generate ${insightType} insights from this validated UX metrics data:\n\n${dataSummary}`
          }
        ],
        temperature: 0.2,
        max_tokens: 1500,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add funds to your Lovable workspace.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await aiResponse.text();
      console.error('AI gateway error:', aiResponse.status, errorText);
      throw new Error(`AI gateway error: ${aiResponse.status}`);
    }

    const data = await aiResponse.json();
    const insights = data.choices[0]?.message?.content;

    if (!insights) {
      throw new Error('No insights generated');
    }

    return new Response(
      JSON.stringify({
        insights,
        dataQuality: {
          totalSurveys,
          validSurveys,
          confidence: getConfidenceLevel(validSurveys, totalSurveys),
          issues: dataQualityIssues,
          recommendedMinimumResponses: 5
        },
        filters: {
          timeRange,
          chapterId,
          testingType,
          insightType
        },
        dataPoints: {
          metricsCount: validMetrics.length,
          totalResponses: validMetrics.reduce((acc, m) => acc + m.response_count, 0),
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
    console.error('Error in ai-generate-insights-enhanced function:', error);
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