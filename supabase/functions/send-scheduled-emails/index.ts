import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date();
    const dayOfWeek = today.getUTCDay(); // 0=Sun, 1=Mon, ...

    // Calculate which week of the month (1-4)
    const dayOfMonth = today.getUTCDate();
    const weekOfMonth = Math.ceil(dayOfMonth / 7);

    // Get active monthly configs matching today's day of week
    const { data: configs, error } = await serviceClient
      .from("email_notification_configs")
      .select("*")
      .eq("is_active", true)
      .eq("frequency", "monthly")
      .eq("schedule_week", weekOfMonth)
      .eq("schedule_day_of_week", dayOfWeek);

    if (error) {
      throw new Error("Failed to fetch configs: " + error.message);
    }

    if (!configs || configs.length === 0) {
      return new Response(
        JSON.stringify({ message: "No scheduled emails for today" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results = [];

    for (const config of configs) {
      // Check if already sent this month
      if (config.last_sent_at) {
        const lastSent = new Date(config.last_sent_at);
        if (
          lastSent.getUTCFullYear() === today.getUTCFullYear() &&
          lastSent.getUTCMonth() === today.getUTCMonth()
        ) {
          results.push({ config_id: config.id, skipped: true, reason: "Already sent this month" });
          continue;
        }
      }

      // Determine which function to invoke
      const functionMap: Record<string, string> = {
        pulse_update: "send-pulse-update",
        pulse_reminder: "send-pulse-reminder",
        monthly_ai_summary: "send-monthly-pulse-summary",
      };

      const targetFunction = functionMap[config.email_type];
      if (!targetFunction) {
        results.push({ config_id: config.id, skipped: true, reason: "Unknown email type" });
        continue;
      }

      // Invoke
      const invokeUrl = `${supabaseUrl}/functions/v1/${targetFunction}`;
      const invokeResponse = await fetch(invokeUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({
          additional_emails: config.additional_emails || [],
          recipients_group: config.recipients,
          triggered_by: "scheduled",
        }),
      });

      const invokeResult = await invokeResponse.json().catch(() => ({}));
      const status = invokeResponse.ok ? "success" : "failed";

      // Log to history
      await serviceClient.from("email_send_history").insert({
        config_id: config.id,
        sent_by: null,
        recipients_count: invokeResult.recipients_count || 0,
        status,
        details: invokeResult,
        recipient_list: invokeResult.recipient_list || config.additional_emails || [],
      });

      // Update last_sent_at
      await serviceClient
        .from("email_notification_configs")
        .update({ last_sent_at: new Date().toISOString() })
        .eq("id", config.id);

      results.push({ config_id: config.id, status });
    }

    return new Response(
      JSON.stringify({ message: "Scheduled emails processed", results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
