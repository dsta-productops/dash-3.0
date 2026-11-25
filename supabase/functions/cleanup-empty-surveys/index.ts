import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Find surveys that ended more than 1 day ago and are still visible
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: expiredSurveys, error: fetchError } = await supabase
      .from("surveys")
      .select("id, project_name, testing_type, end_date")
      .lt("end_date", oneDayAgo)
      .eq("is_visible", true);

    if (fetchError) throw fetchError;

    if (!expiredSurveys || expiredSurveys.length === 0) {
      console.log("No expired visible surveys found.");
      return new Response(
        JSON.stringify({ message: "No expired surveys to clean up", hidden: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${expiredSurveys.length} expired visible surveys to check.`);

    const hiddenSurveys: string[] = [];

    for (const survey of expiredSurveys) {
      // Count responses for this survey
      const { count, error: countError } = await supabase
        .from("survey_responses")
        .select("id", { count: "exact", head: true })
        .eq("survey_id", survey.id);

      if (countError) {
        console.error(`Error checking responses for survey ${survey.id}:`, countError);
        continue;
      }

      if (count === 0) {
        // Hide the survey instead of deleting
        const { error: updateError } = await supabase
          .from("surveys")
          .update({ is_visible: false })
          .eq("id", survey.id);

        if (updateError) {
          console.error(`Error hiding survey ${survey.id}:`, updateError);
          continue;
        }

        hiddenSurveys.push(
          `${survey.id} (${survey.project_name} - ${survey.testing_type}, ended: ${survey.end_date})`
        );
        console.log(`Hidden empty survey: ${survey.id} - ${survey.project_name}`);
      }
    }

    const summary = {
      message: "Cleanup complete",
      checked: expiredSurveys.length,
      hidden: hiddenSurveys.length,
      hiddenSurveys,
    };

    console.log("Cleanup summary:", JSON.stringify(summary));

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Cleanup error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
