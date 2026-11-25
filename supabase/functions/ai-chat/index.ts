
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';
import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message } = await req.json();
    
    if (!message) {
      throw new Error('Message is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: recentSurveys, error: surveysError } = await supabaseClient
      .from('surveys')
      .select(`
        *,
        survey_responses (count)
      `)
      .order('created_at', { ascending: false })
      .limit(10);

    const { data: recentMetrics, error: metricsError } = await supabaseClient
      .from('survey_metrics')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    let contextData = `UX Analytics Database Context:\n\n`;
    
    if (recentSurveys && recentSurveys.length > 0) {
      contextData += `Recent Surveys (${recentSurveys.length}):\n`;
      recentSurveys.forEach(survey => {
        const responseCount = survey.survey_responses?.[0]?.count || 0;
        contextData += `- ${survey.project_name} (${survey.testing_type}): ${responseCount} responses\n`;
      });
      contextData += '\n';
    }

    if (recentMetrics && recentMetrics.length > 0) {
      const avgSUS = recentMetrics.filter(m => m.sus_score).reduce((acc, m) => acc + m.sus_score, 0) / recentMetrics.filter(m => m.sus_score).length;
      const avgCSAT = recentMetrics.filter(m => m.csat).reduce((acc, m) => acc + m.csat, 0) / recentMetrics.filter(m => m.csat).length;
      
      contextData += `Recent Metrics Overview:\n`;
      contextData += `- Average SUS Score: ${avgSUS.toFixed(1)}\n`;
      contextData += `- Average CSAT: ${avgCSAT.toFixed(1)}%\n`;
      contextData += `- Total Recent Surveys: ${recentMetrics.length}\n\n`;
    }

    const systemPrompt = `You are a UX analytics AI assistant with access to a comprehensive database of survey responses, metrics, and project data. Help users understand their UX data, interpret metrics, and provide actionable insights.

Key UX Benchmarks:
- SUS Grading Scale: ≥80.3 = A/A+ (Stretch Target); 68 to <80.3 = B (Base Target — 68 is the official base target); 51 to <68 = C–D; <51 = F
- CSAT: <50% poor, 50-74% good, ≥75% excellent (percentage of users scoring 5+ out of 6)
- Response rates: >30% per survey is good

You can help with:
- Interpreting survey results and metrics
- Identifying trends and patterns
- Providing recommendations for improvement
- Explaining UX concepts and methodologies
- Suggesting next steps for research

Current database context:
${contextData}

Be helpful, informative, and provide specific actionable advice based on UX best practices.`;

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
            content: message
          }
        ],
        temperature: 0.7,
        max_tokens: 800,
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
    const response = data.choices[0]?.message?.content;

    if (!response) {
      throw new Error('No response from AI');
    }

    return new Response(
      JSON.stringify({
        response,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in ai-chat function:', error);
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
