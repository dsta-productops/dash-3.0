import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY")!;
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { category, description, userId } = await req.json();

    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch submitter profile
    let submitterName = "Unknown";
    let submitterWorkEmail = "";
    if (userId) {
      const { data: profile } = await serviceClient
        .from("profiles")
        .select("display_name, work_email")
        .eq("id", userId)
        .single();
      if (profile) {
        submitterName = profile.display_name || "Unknown";
        submitterWorkEmail = profile.work_email || "";
      }
    }

    // Get superadmin work emails from profiles (not auth emails)
    const { data: adminRoles } = await serviceClient
      .from("user_roles")
      .select("user_id")
      .eq("role", "superadmin");

    const recipientEmails: string[] = [];

    if (adminRoles && adminRoles.length > 0) {
      const adminUserIds = adminRoles.map((r: any) => r.user_id);
      const { data: adminProfiles } = await serviceClient
        .from("profiles")
        .select("work_email")
        .in("id", adminUserIds);

      if (adminProfiles) {
        for (const profile of adminProfiles) {
          if (profile.work_email && !recipientEmails.includes(profile.work_email)) {
            recipientEmails.push(profile.work_email);
          }
        }
      }
    }

    // Add submitter's work email
    if (submitterWorkEmail && !recipientEmails.includes(submitterWorkEmail)) {
      recipientEmails.push(submitterWorkEmail);
    }

    // Always include diux.product.acc1@gmail.com
    const fixedRecipient = "diux.product.acc1@gmail.com";
    if (!recipientEmails.includes(fixedRecipient)) {
      recipientEmails.push(fixedRecipient);
    }

    if (recipientEmails.length === 0) {
      return new Response(
        JSON.stringify({ message: "No recipients found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">New DASH Feedback Submitted</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #555; vertical-align: top; width: 120px;">Category:</td>
            <td style="padding: 8px 0; color: #1a1a1a;">${category}</td>
          </tr>
          <tr>
           <td style="padding: 8px 0; font-weight: 600; color: #555; vertical-align: top;">Description:</td>
            <td style="padding: 8px 0; color: #1a1a1a;">${description}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #555; vertical-align: top;">Submitted By:</td>
            <td style="padding: 8px 0; color: #1a1a1a;">${submitterName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #555; vertical-align: top;">Contact:</td>
            <td style="padding: 8px 0; color: #1a1a1a;">${submitterWorkEmail || "Not provided"}</td>
          </tr>
        </table>
        <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;" />
        <p style="font-size: 12px; color: #999;">This is an automated notification from DASH.</p>
      </div>
    `;

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "DASH <noreply@diux-dash.com>",
        to: recipientEmails,
        subject: `[DASH Feedback] ${category}`,
        html: emailHtml,
      }),
    });

    const emailResult = await emailRes.json();
    console.log("Email send result:", emailResult);
    console.log("Recipients:", recipientEmails);

    return new Response(JSON.stringify({ success: true, recipients: recipientEmails.length }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});