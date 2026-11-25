import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const { projectName, testingType, projectType, metrics, okrSummary, baselineMetrics } = await req.json();

    const isNonDigital = projectType === 'non-digital';

    let metricsDescription: string;
    let systemPrompt: string;

    if (isNonDigital) {
      metricsDescription = [
        `Project: ${projectName}`,
        `Project Type: Non-Digital`,
        `CSAT: ${metrics.csat ?? 'N/A'}% (percentage of users rating 5 or 6 out of 6)`,
        `Test Sessions: ${metrics.totalTests ?? 0}`,
        `Test Users: ${metrics.totalUsers ?? 0}`,
        metrics.customMetrics ? `Additional Question Metrics: ${metrics.customMetrics}` : null,
      ].filter(Boolean).join("\n");

      systemPrompt = `You are a UX analyst providing concise, actionable insights for a non-digital (physical product or service) project. This project does NOT have digital testing metrics like SUS, Look & Feel, Ease of Use, System Performance, or User Needs scores.

The only standard metric is CSAT — the percentage of users who rated their experience 5 or 6 out of 6. Use this benchmark:
- CSAT benchmark: 75% and above is considered good
- Minimum 5 users per test session (e.g. 4 sessions should have at least 20 total users). Compare total users against test sessions × 5 to check adequacy.

If additional question metrics are provided (from survey questions added by the team), analyze them as supplementary data points. These are typically rated on a 6-point scale where 5+ is considered good. Comment on their values, identify any that are below target (5/6), and highlight strengths. These additional metrics provide important context about specific aspects of the non-digital product/service being tested.

If OKR (Objectives & Key Results) data is provided, incorporate it into your analysis. Flag objectives or key results that are 'at risk', 'paused', or 'dropped'. Correlate testing metrics with OKR progress where relevant.

Provide exactly 3-5 bullet points. Each bullet should be a single sentence. Flag metrics below benchmarks and highlight strengths. Use plain language. Do not use headers or sub-bullets. Start each bullet with a relevant emoji. Do NOT reference SUS, Look & Feel, System Performance, Ease of Use, or User Needs — these do not apply to non-digital projects. If baseline test metrics are provided, ALWAYS include at least one bullet that explicitly compares current results to the baseline (CSAT delta, improvements, regressions, or parity). Use British English.`;
    } else {
      metricsDescription = [
        `Project: ${projectName}`,
        `Testing Type: ${testingType}`,
        `SUS Score: ${metrics.sus ?? 'N/A'} / 100`,
        `CSAT: ${metrics.csat ?? 'N/A'}%`,
        `Test Sessions: ${metrics.totalTests ?? 0}`,
        `Test Users: ${metrics.totalUsers ?? 0}`,
        metrics.lookAndFeel != null ? `Look & Feel (Desirability): ${metrics.lookAndFeel}/6` : null,
        metrics.performance != null ? `System Performance (Usability): ${metrics.performance}/6` : null,
        metrics.easeOfUse != null ? `Ease of Use (Usability): ${metrics.easeOfUse}/6` : null,
        metrics.userNeeds != null ? `User Needs (Ops Impact): ${metrics.userNeeds}/6` : null,
        metrics.nps != null ? `Net Promoter Score (Desirability): ${metrics.nps}` : null,
        metrics.customMetrics ? `Custom Metrics: ${metrics.customMetrics}` : null,
      ].filter(Boolean).join("\n");

      systemPrompt = `You are a UX analyst providing concise, actionable insights based on project testing metrics. Use these benchmarks when evaluating:\n- SUS benchmark: 68 and above is acceptable\n- CSAT benchmark: 75% and above (percentage of satisfied users rating 5 out of 6 or higher)\n- Minimum 5 users per test session (e.g. 4 sessions should have at least 20 total users). Compare total users against test sessions × 5 to check adequacy.\n- All sub-metrics (Look & Feel, Performance, Ease of Use, User Needs) are on a 6-point scale where 5+ is the target\n\nIf OKR (Objectives & Key Results) data is provided, incorporate it into your analysis. Flag objectives or key results that are 'at risk', 'paused', or 'dropped'. Correlate testing metrics with OKR progress where relevant.\n\nIf baseline test metrics are provided, ALWAYS include at least one bullet that explicitly compares the current ${testingType} testing results against the baseline (e.g. SUS, CSAT, sub-metric deltas — note improvements, regressions, or parity). If baseline data is not provided, do not invent it.\n\nProvide exactly 3-5 bullet points. Each bullet should be a single sentence. Flag metrics below benchmarks and highlight strengths. Use plain language. Do not use headers or sub-bullets. Start each bullet with a relevant emoji. Use British English.`;
    }

    if (baselineMetrics) {
      const b = baselineMetrics;
      const baselineLines = [
        `\n\nBaseline Test Metrics (for comparison):`,
        b.sus != null ? `Baseline SUS: ${Number(b.sus).toFixed(1)} / 100` : null,
        b.csat != null ? `Baseline CSAT: ${Number(b.csat).toFixed(1)}%` : null,
        b.totalTests != null ? `Baseline Test Sessions: ${b.totalTests}` : null,
        b.totalUsers != null ? `Baseline Test Users: ${b.totalUsers}` : null,
        b.lookAndFeel != null ? `Baseline Look & Feel: ${Number(b.lookAndFeel).toFixed(1)}/6` : null,
        b.performance != null ? `Baseline System Performance: ${Number(b.performance).toFixed(1)}/6` : null,
        b.easeOfUse != null ? `Baseline Ease of Use: ${Number(b.easeOfUse).toFixed(1)}/6` : null,
        b.userNeeds != null ? `Baseline User Needs: ${Number(b.userNeeds).toFixed(1)}/6` : null,
      ].filter(Boolean).join("\n");
      metricsDescription += baselineLines;
    }

    if (okrSummary) {
      metricsDescription += `\n\nOKR (Objectives & Key Results):\n${okrSummary}`;
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Analyze these UX testing metrics and provide insights:\n\n${metricsDescription}`
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const insights = data.choices?.[0]?.message?.content || "Unable to generate insights.";

    return new Response(JSON.stringify({ insights }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-project-insights error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
