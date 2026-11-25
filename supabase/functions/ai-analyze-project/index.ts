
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
    const { projectId, analysisType = 'comprehensive' } = await req.json();
    
    if (!projectId) {
      throw new Error('Project ID is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: project, error: projectError } = await supabaseClient
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      throw new Error('Project not found');
    }

    const { data: surveys, error: surveysError } = await supabaseClient
      .from('surveys')
      .select(`
        *,
        survey_responses (
          id,
          responses,
          created_at,
          remarks
        )
      `)
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (surveysError) {
      throw new Error('Failed to fetch survey data');
    }

    const { data: metrics, error: metricsError } = await supabaseClient
      .from('survey_metrics')
      .select('*')
      .eq('project_name', project.name)
      .order('created_at', { ascending: false });

    let projectData = `Project Analysis for: ${project.name}\n`;
    projectData += `Project Type: ${project.project_type}\n`;
    projectData += `Chapter: ${project.chapter_id}\n\n`;

    if (surveys && surveys.length > 0) {
      projectData += `Survey History (${surveys.length} surveys):\n`;
      surveys.forEach((survey, index) => {
        const responseCount = survey.survey_responses?.length || 0;
        projectData += `${index + 1}. ${survey.testing_type} testing (${survey.start_date} to ${survey.end_date})\n`;
        projectData += `   - ${responseCount} responses\n`;
        projectData += `   - Remarks: ${survey.remarks || 'None'}\n`;
      });
    }

    if (metrics && metrics.length > 0) {
      projectData += `\nMetrics Summary:\n`;
      metrics.forEach((metric, index) => {
        projectData += `${index + 1}. ${metric.testing_type} - SUS: ${metric["SUS"] || 'N/A'}, CSAT: ${metric.csat || 'N/A'}%\n`;
        projectData += `   - Look & Feel: ${metric.look_and_feel || 'N/A'}, Performance: ${metric.performance || 'N/A'}\n`;
      });
    }

    if (surveys && surveys.length > 0) {
      projectData += `\nRecent User Feedback:\n`;
      surveys.slice(0, 3).forEach(survey => {
        if (survey.survey_responses && survey.survey_responses.length > 0) {
          projectData += `From ${survey.testing_type} testing (${survey.start_date}):\n`;
          survey.survey_responses.slice(0, 5).forEach((response: any, idx: number) => {
            try {
              const responseData = typeof response.responses === 'string' 
                ? JSON.parse(response.responses) 
                : response.responses;
              
              if (responseData.feedback) {
                projectData += `- User ${idx + 1}: "${responseData.feedback}"\n`;
              }
            } catch (e) {
              // Skip malformed response data
            }
          });
        }
      });
    }

    const systemPrompt = `You are a UX research expert analyzing project data. Provide a comprehensive analysis based on the project data provided.

Analysis Type: ${analysisType}

For comprehensive analysis, include:
1. Overall project health assessment
2. Key trends in user satisfaction (SUS scores, CSAT)
3. Strengths and areas for improvement
4. Actionable recommendations
5. Comparison with typical UX benchmarks (SUS <68 poor, 68-80.2 good, ≥80.3 excellent; CSAT: <50% poor, 50-74% good, ≥75% excellent)

For quick analysis, focus on:
1. Current status summary
2. Top 3 insights
3. Top 3 recommendations

Be specific, data-driven, and actionable in your recommendations.`;

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const openAIResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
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
            content: `Please analyze this project data:\n\n${projectData}`
          }
        ],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    });

    if (!openAIResponse.ok) {
      throw new Error(`AI gateway error: ${openAIResponse.status}`);
    }

    const data = await openAIResponse.json();
    const analysis = data.choices[0]?.message?.content;

    if (!analysis) {
      throw new Error('No analysis from AI');
    }

    return new Response(
      JSON.stringify({
        projectName: project.name,
        analysisType,
        analysis,
        dataPoints: {
          totalSurveys: surveys?.length || 0,
          totalResponses: surveys?.reduce((acc, s) => acc + (s.survey_responses?.length || 0), 0) || 0,
          metricsCount: metrics?.length || 0
        },
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in ai-analyze-project function:', error);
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
