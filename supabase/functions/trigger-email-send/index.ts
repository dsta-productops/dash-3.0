import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Matches PulseCheck.tsx getTestingFrequency exactly
function getTestingFrequency(modality: string, testType: "prototype" | "system"): number | null {
  const frequencies: Record<string, { prototype: number | null; system: number | null }> = {
    "Strategic (Design Innovation)": { prototype: null, system: null },
    "High (Dedicated UX Support)": { prototype: 2, system: 12 },
    "Medium (Design Management)": { prototype: 2, system: 12 },
    "Low (User Interface QA)": { prototype: 6, system: 12 },
    "Very Low (Ad-hoc Support)": { prototype: null, system: 12 },
  };
  return frequencies[modality]?.[testType] ?? null;
}

function getStrictestFrequency(modalities: string[], testType: "prototype" | "system"): number | null {
  const freqs = modalities.map((m) => getTestingFrequency(m, testType)).filter((f) => f !== null) as number[];
  if (freqs.length === 0) return null;
  return Math.min(...freqs);
}

// Compliance thresholds matching PulseCheck.tsx
const SUS_THRESHOLD = 68;
const CSAT_THRESHOLD = 75;
const CSAT_INDEX_THRESHOLD = 75;

async function computePulseRequirements(supabase: any) {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const ninetyDaysAgoISO = ninetyDaysAgo.toISOString();

  // Fetch data in parallel, matching PulseCheck.tsx queries
  const [projectsRes, surveysRes, metricsRes, recentSurveysRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, chapter_id, support_modality, programme_name, pulse_hold_reason, pulse_hold_date, pulse_below_target_remarks")
      .eq("project_status", "active"),
    supabase
      .from("surveys")
      .select("id, project_id, testing_type, start_date")
      .order("start_date", { ascending: false }),
    supabase
      .from("survey_metrics")
      .select('survey_id, testing_type, "SUS", "Projected SUS", "CSAT Index", csat, response_count'),
    // Past 90 days surveys for metrics display only
    supabase
      .from("surveys")
      .select("id, project_id, testing_type, start_date")
      .gte("start_date", ninetyDaysAgoISO)
      .order("start_date", { ascending: false }),
  ]);

  if (projectsRes.error) throw projectsRes.error;
  if (surveysRes.error) throw surveysRes.error;
  if (metricsRes.error) throw metricsRes.error;
  if (recentSurveysRes.error) throw recentSurveysRes.error;

  const projects = projectsRes.data || [];
  const surveys = surveysRes.data || [];
  const surveyMetrics = metricsRes.data || [];
  const recentSurveys = recentSurveysRes.data || [];

  // Build metrics map
  const metricsMap = new Map<string, any>();
  surveyMetrics.forEach((m: any) => {
    metricsMap.set(m.survey_id, {
      // Use || null (not ?? null) to match PulseCheck.tsx which treats 0 as null for SUS metrics
      sus: m["SUS"] || null,
      projectedSus: m["Projected SUS"] || null,
      csatIndex: m["CSAT Index"] ?? null,
      csat: m.csat ?? null,
      responseCount: m.response_count ?? null,
    });
  });

  // For each project, find latest survey WITH responses per test type (all-time, for compliance/timing)
  const projectTestData: Record<string, Record<string, { date: string; surveyId: string }>> = {};
  const projectLatestDate: Record<string, Record<string, string>> = {};

  // First pass: latest date per test type (regardless of responses) - for timing
  for (const survey of surveys) {
    if (!projectLatestDate[survey.project_id]) projectLatestDate[survey.project_id] = {};
    if (!projectLatestDate[survey.project_id][survey.testing_type]) {
      projectLatestDate[survey.project_id][survey.testing_type] = survey.start_date;
    }
  }

  // Second pass: latest survey WITH responses for compliance (all-time)
  for (const survey of surveys) {
    if (!projectTestData[survey.project_id]) projectTestData[survey.project_id] = {};
    const metrics = metricsMap.get(survey.id);
    const hasResponses = metrics && metrics.responseCount && metrics.responseCount > 0;

    if (!projectTestData[survey.project_id][survey.testing_type] && hasResponses) {
      projectTestData[survey.project_id][survey.testing_type] = {
        date: projectLatestDate[survey.project_id]?.[survey.testing_type] || survey.start_date,
        surveyId: survey.id,
      };
    }
  }

  // Third pass: latest survey WITH responses from the PAST 90 DAYS only (for metric display values)
  const projectRecentMetrics: Record<string, Record<string, string>> = {};
  for (const survey of recentSurveys) {
    if (!projectRecentMetrics[survey.project_id]) projectRecentMetrics[survey.project_id] = {};
    const metrics = metricsMap.get(survey.id);
    const hasResponses = metrics && metrics.responseCount && metrics.responseCount > 0;

    if (!projectRecentMetrics[survey.project_id][survey.testing_type] && hasResponses) {
      projectRecentMetrics[survey.project_id][survey.testing_type] = survey.id;
    }
  }

  const requirements: any[] = [];

  for (const project of projects) {
    if (!project.support_modality || project.support_modality.length === 0) continue;

    const testData = projectTestData[project.id] || {};
    const recentMetricsData = projectRecentMetrics[project.id] || {};

    for (const testType of ["prototype", "system"] as const) {
      const frequency = getStrictestFrequency(project.support_modality, testType);
      if (frequency === null) continue; // NA for this test type

      const latestWithResponses = testData[testType];
      const lastTestedDate = latestWithResponses?.date || null;

      let status: string;
      let daysOverdue: number | undefined;
      let daysUntilDue: number | undefined;
      let nextDueDate: string | undefined;

      if (!lastTestedDate) {
        status = "never_tested";
      } else {
        const lastDate = new Date(lastTestedDate);
        const nextDue = new Date(lastDate);
        nextDue.setMonth(nextDue.getMonth() + frequency);
        const now = new Date();
        const diffMs = nextDue.getTime() - now.getTime();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
          status = "overdue";
          daysOverdue = Math.abs(diffDays);
        } else if (diffDays <= 30) {
          status = "upcoming";
          daysUntilDue = diffDays;
        } else {
          status = "compliant";
        }
        nextDueDate = nextDue.toISOString();
      }

      // Get metrics from the PAST 90 DAYS survey (for display values only)
      const recentSurveyId = recentMetricsData[testType] || null;
      const recentMetricsValues = recentSurveyId ? metricsMap.get(recentSurveyId) : null;

      const susScore = testType === "system"
        ? (recentMetricsValues?.sus ?? null)
        : (recentMetricsValues?.projectedSus ?? null);
      const csatScore = recentMetricsValues?.csat ?? null;
      const csatIndex = recentMetricsValues?.csatIndex ?? null;
      const responseCount = recentMetricsValues?.responseCount ?? null;

      // Check metric compliance based on ALL-TIME latest survey (matching Pulse Check page)
      const allTimeSurveyId = latestWithResponses?.surveyId || null;
      const allTimeMetrics = allTimeSurveyId ? metricsMap.get(allTimeSurveyId) : null;

      const allTimeSus = testType === "system"
        ? (allTimeMetrics?.sus ?? null)
        : (allTimeMetrics?.projectedSus ?? null);
      const allTimeCsat = allTimeMetrics?.csat ?? null;
      const allTimeCsatIndex = allTimeMetrics?.csatIndex ?? null;

      const hasAllTimeSus = allTimeSus !== null && allTimeSus !== undefined;
      const hasAllTimeCsat = allTimeCsat !== null && allTimeCsat !== undefined;
      const hasAllTimeCsatIndex = allTimeCsatIndex !== null && allTimeCsatIndex !== undefined;

      let belowTarget = false;
      if (!hasAllTimeSus && !hasAllTimeCsat && !hasAllTimeCsatIndex) {
        // No metrics at all = not flagged as below target
      } else {
        if (hasAllTimeSus && allTimeSus < SUS_THRESHOLD) belowTarget = true;
        if (hasAllTimeCsat && allTimeCsat < CSAT_THRESHOLD) belowTarget = true;
        if (hasAllTimeCsatIndex && allTimeCsatIndex < CSAT_INDEX_THRESHOLD) belowTarget = true;
      }

      // Parse hold reason
      let holdReason: string | null = null;
      if (project.pulse_hold_reason) {
        try {
          const parsed = JSON.parse(project.pulse_hold_reason);
          holdReason = parsed[testType]?.reason || null;
        } catch {
          holdReason = project.pulse_hold_reason;
        }
      }

      requirements.push({
        projectId: project.id,
        projectName: project.name,
        chapterId: project.chapter_id,
        programmeName: project.programme_name || null,
        testType,
        status,
        daysOverdue,
        daysUntilDue,
        nextDueDate,
        lastTested: lastTestedDate,
        holdReason,
        susScore,
        csatScore,
        csatIndex,
        responseCount,
        belowTarget,
        // All-time metrics for categorisation in monthly summary email
        allTimeSus: allTimeSus,
        allTimeCsat: allTimeCsat,
        allTimeCsatIndex: allTimeCsatIndex,
      });
    }
  }

  return requirements;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Validate user
    const anonClient = createClient(supabaseUrl, anonKey);
    const { data: userData, error: userError } = await anonClient.auth.getUser(token);
    if (userError || !userData?.user) {
      console.error("Auth error:", userError?.message);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    // Check superadmin role
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roleData } = await serviceClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "superadmin")
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden: superadmin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { config_id, preview, edited_content, send_mode, grouped_emails } = await req.json();
    const isPreview = preview === true;

    if (!config_id) {
      return new Response(JSON.stringify({ error: "config_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load config
    const { data: config, error: configError } = await serviceClient
      .from("email_notification_configs")
      .select("*")
      .eq("id", config_id)
      .single();

    if (configError || !config) {
      console.error("Config error:", configError?.message);
      return new Response(JSON.stringify({ error: "Config not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Processing email type: ${config.email_type}, preview: ${isPreview}`);

    // Determine which edge function to invoke
    const functionMap: Record<string, string> = {
      pulse_update: "send-pulse-update",
      pulse_reminder: "send-pulse-reminder",
      monthly_ai_summary: "send-monthly-pulse-summary",
      pulse_slack_format: "send-pulse-slack-format-email",
    };

    const targetFunction = functionMap[config.email_type];
    if (!targetFunction) {
      return new Response(JSON.stringify({ error: "Unknown email type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Compute pulse requirements from DB (now with accurate metrics)
    const requirements = await computePulseRequirements(serviceClient);
    console.log(`Computed ${requirements.length} pulse requirements`);

    // Build body based on email type
    let invokeBody: any;

    const sendModePayload = send_mode ? { send_mode, ...(grouped_emails ? { grouped_emails } : {}) } : {};

    // When recipients === "select_manually", route the manual list as the sole audience.
    // Downstream functions honor `override_recipients` to bypass their default group lookup.
    const manualOverride =
      config.recipients === "select_manually"
        ? { override_recipients: config.additional_emails || [] }
        : {};

    if (config.email_type === "pulse_update") {
      invokeBody = {
        requirements,
        additional_emails: config.additional_emails || [],
        custom_prompt: config.custom_prompt || "",
        preview: isPreview,
        ...(edited_content && { edited_content }),
        ...sendModePayload,
        ...manualOverride,
      };
    } else if (config.email_type === "pulse_reminder") {
      const reminderProjects = requirements
        .filter((r: any) => r.status === "overdue" || r.status === "upcoming" || r.status === "never_tested")
        .map((r: any) => ({
          projectId: r.projectId,
          projectName: r.projectName,
          testType: r.testType,
          status: r.status,
          daysOverdue: r.daysOverdue,
          daysUntilDue: r.daysUntilDue,
          nextDueDate: r.nextDueDate,
        }));
      invokeBody = {
        projects: reminderProjects,
        additional_emails: config.additional_emails || [],
        custom_prompt: config.custom_prompt || "",
        preview: isPreview,
        ...(edited_content && { edited_content }),
        ...sendModePayload,
        ...manualOverride,
      };
    } else {
      invokeBody = {
        requirements,
        additional_emails: config.additional_emails || [],
        custom_prompt: config.custom_prompt || "",
        preview: isPreview,
        ...(edited_content && { edited_content }),
        ...sendModePayload,
        ...manualOverride,
      };
    }

    const invokeUrl = `${supabaseUrl}/functions/v1/${targetFunction}`;
    let previewSnapshot: any = null;

    if (!isPreview) {
      try {
        const previewResponse = await fetch(invokeUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${supabaseServiceKey}`,
          },
          body: JSON.stringify({ ...invokeBody, preview: true }),
        });

        if (previewResponse.ok) {
          previewSnapshot = await previewResponse.json();
        }
      } catch (previewError) {
        console.error("Failed to capture preview snapshot before send:", previewError);
      }
    }

    console.log(`Invoking ${targetFunction} (preview=${isPreview})...`);

    const invokeResponse = await fetch(invokeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${supabaseServiceKey}`,
      },
      body: JSON.stringify(invokeBody),
    });

    const responseText = await invokeResponse.text();
    let invokeResult: any = {};
    try {
      invokeResult = JSON.parse(responseText);
    } catch {
      console.error("Failed to parse response:", responseText);
      invokeResult = { raw_response: responseText };
    }

    // If preview mode, return the result without logging to history
    if (isPreview) {
      return new Response(
        JSON.stringify({
          preview: true,
          email_content: invokeResult.email_content || null,
          recipient_list: invokeResult.recipient_list || config.additional_emails || [],
          recipient_details: invokeResult.recipient_details || [],
          recipients_count: invokeResult.recipients_count || invokeResult.total_sent || 0,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recipientCount = invokeResult.recipients_count || invokeResult.total_sent || previewSnapshot?.recipients_count || 0;
    const failureCount = Array.isArray(invokeResult.failures) ? invokeResult.failures.length : 0;
    const status = !invokeResponse.ok
      ? "failed"
      : failureCount > 0 && recipientCount > 0
        ? "partial"
        : "success";

    console.log(`Result: ${status}, recipients: ${recipientCount}`);

    if (!invokeResponse.ok) {
      console.error(`Target function returned ${invokeResponse.status}:`, responseText);
    }

    // Log to send history
    await serviceClient.from("email_send_history").insert({
      config_id: config.id,
      sent_by: userId,
      recipients_count: recipientCount,
      status,
      details: invokeResult,
      recipient_list: invokeResult.recipient_list || previewSnapshot?.recipient_list || config.additional_emails || [],
      email_content: invokeResult.email_content || previewSnapshot?.email_content || null,
    });

    // Update last_sent_at
    await serviceClient
      .from("email_notification_configs")
      .update({ last_sent_at: new Date().toISOString() })
      .eq("id", config.id);

    return new Response(
      JSON.stringify({ message: `Email ${status}`, recipients_count: recipientCount, details: invokeResult }),
      { status: invokeResponse.ok ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("trigger-email-send error:", err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
