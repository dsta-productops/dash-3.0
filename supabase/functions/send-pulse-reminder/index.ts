import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ReminderRequest {
  projectId: string;
  projectName: string;
  testType: "prototype" | "system";
  status: "overdue" | "upcoming" | "never_tested";
  daysOverdue?: number;
  daysUntilDue?: number;
  nextDueDate?: string;
  excludedMemberIds?: string[];
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      console.error("Missing RESEND_API_KEY");
      throw new Error("Resend API key not configured");
    }

    const resend = new Resend(resendApiKey);
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json();
    const { projects, preview: isPreview, edited_content, send_mode, grouped_emails: groupedEmailsList, override_recipients }: { projects: ReminderRequest[]; preview?: boolean; edited_content?: string; send_mode?: string; grouped_emails?: string[]; override_recipients?: string[] } = body;
    const overrideList = Array.isArray(override_recipients) ? override_recipients.filter((e) => e && e.includes("@")) : [];

    if (!projects || projects.length === 0) {
      return new Response(JSON.stringify({ error: "No projects provided" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log(`Processing ${projects.length} reminder(s)`);

    // If preview mode, generate a sample email for the first project and collect all recipients
    if (isPreview) {
      const allRecipientEmails: string[] = [];
      const allRecipientDetails: { name: string; email: string }[] = [];

      if (overrideList.length > 0) {
        for (const email of overrideList) {
          allRecipientEmails.push(email);
          allRecipientDetails.push({ name: email.split("@")[0], email });
        }
      } else {
        for (const project of projects) {
          const { data: teamMembers } = await supabase
            .from("project_team_members")
            .select("team_member_id")
            .eq("project_id", project.projectId);

          if (!teamMembers || teamMembers.length === 0) continue;

          const teamMemberIds = teamMembers.map((tm) => tm.team_member_id);
          const { data: nominalMembers } = await supabase
            .from("nominal_roll")
            .select("id, name, email_address")
            .in("id", teamMemberIds);

          const { data: memberProfiles } = await supabase
            .from("profiles")
            .select("work_email, email_verified")
            .eq("email_verified", true)
            .not("work_email", "is", null);

          for (const m of (nominalMembers || [])) {
            const profileMatch = (memberProfiles || []).find(
              (p: any) => p.work_email?.toLowerCase() === m.email_address?.toLowerCase()
            );
            const email = profileMatch ? profileMatch.work_email : m.email_address;
            if (email) {
              allRecipientEmails.push(email);
              allRecipientDetails.push({ name: m.name || "", email });
            }
          }
        }
      }

      const uniqueEmails = [...new Set(allRecipientEmails)];
      const uniqueDetails = allRecipientDetails.filter(
        (d, i, arr) => arr.findIndex((x) => x.email === d.email) === i
      );
      const sampleProject = projects[0];
      let statusText = "";
      if (sampleProject.status === "overdue") statusText = `is overdue by ${sampleProject.daysOverdue} days`;
      else if (sampleProject.status === "upcoming") statusText = `is due in ${sampleProject.daysUntilDue} days`;
      else statusText = "has never been tested";

      const sampleHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>📋 Testing Reminder</h2>
          <p>Dear Team Member,</p>
          <p>This is a reminder that <strong>${sampleProject.testType} testing</strong> for <strong>${sampleProject.projectName}</strong> ${statusText}.</p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">This is an automated reminder from the DI & UX DASH Team.</p>
        </div>
      `;

      return new Response(
        JSON.stringify({
          preview: true,
          email_content: sampleHtml,
          recipient_list: uniqueEmails,
          recipient_details: uniqueDetails,
          recipients_count: uniqueEmails.length,
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
      );
    }

    const results: {
      projectId: string;
      success: boolean;
      emails: string[];
      failures: { email: string; error: string }[];
      error?: string;
    }[] = [];

    let sampleEmailHtml = "";

    for (const project of projects) {
      try {
        const { data: teamMembers, error: teamError } = await supabase
          .from("project_team_members")
          .select("team_member_id")
          .eq("project_id", project.projectId);

        if (teamError) {
          results.push({ projectId: project.projectId, success: false, emails: [], failures: [], error: teamError.message });
          continue;
        }

        if (!teamMembers || teamMembers.length === 0) {
          results.push({ projectId: project.projectId, success: true, emails: [], failures: [], error: "No team members assigned" });
          continue;
        }

        const teamMemberIds = teamMembers.map((tm) => tm.team_member_id);
        const excludedIds = project.excludedMemberIds || [];
        const filteredMemberIds = teamMemberIds.filter(id => !excludedIds.includes(id));
        
        if (filteredMemberIds.length === 0) {
          results.push({ projectId: project.projectId, success: true, emails: [], failures: [], error: "All team members were excluded" });
          continue;
        }
        
        const { data: nominalMembers, error: membersError } = await supabase
          .from("nominal_roll")
          .select("id, name, email_address")
          .in("id", filteredMemberIds);

        const { data: memberProfiles } = await supabase
          .from("profiles")
          .select("work_email, email_verified")
          .eq("email_verified", true)
          .not("work_email", "is", null);

        let members = (nominalMembers || [])
          .map((m: any) => {
            const profileMatch = (memberProfiles || []).find(
              (p: any) => p.work_email?.toLowerCase() === m.email_address?.toLowerCase()
            );
            const email = profileMatch ? profileMatch.work_email : m.email_address;
            return { ...m, email_address: email };
          })
          .filter((m: any) => m.email_address);

        // Manual override replaces the project team audience with the caller-supplied list
        if (overrideList.length > 0) {
          members = overrideList.map((email) => ({ id: email, name: email.split("@")[0], email_address: email }));
        }

        if (membersError) {
          results.push({ projectId: project.projectId, success: false, emails: [], failures: [], error: membersError.message });
          continue;
        }

        if (!members || members.length === 0) {
          results.push({ projectId: project.projectId, success: true, emails: [], failures: [], error: "No team members have email addresses" });
          continue;
        }

        const emailsSent: string[] = [];
        const failures: { email: string; error: string }[] = [];

        // Build email content for a given member name
        const buildReminderHtml = (memberName: string) => {
          let statusText = "";
          let statusColor = "#9333ea";
          let statusTitle = "";

          if (project.status === "overdue") {
            statusText = `is overdue by ${project.daysOverdue} days`;
            statusColor = "#dc2626";
            statusTitle = "⚠️ Testing Overdue";
          } else if (project.status === "upcoming") {
            statusText = `is due in ${project.daysUntilDue} days`;
            statusColor = "#ea580c";
            statusTitle = "⏰ Testing Due Soon";
          } else if (project.status === "never_tested") {
            statusText = "has never been tested";
            statusColor = "#9333ea";
            statusTitle = "📋 Testing Required";
          }

          const statusDisplay = project.status === "overdue" 
            ? `Overdue by ${project.daysOverdue} days`
            : project.status === "upcoming"
            ? `Due in ${project.daysUntilDue} days`
            : "Never Tested";

          return `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: ${statusColor};">${statusTitle}</h2>
              <p>Dear ${memberName},</p>
              <p>This is a reminder that <strong>${project.testType} testing</strong> for <strong>${project.projectName}</strong> ${statusText}.</p>
              <table style="border-collapse: collapse; margin: 20px 0;">
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; background: #f3f4f6;"><strong>Project</strong></td>
                  <td style="padding: 8px; border: 1px solid #ddd;">${project.projectName}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; background: #f3f4f6;"><strong>Test Type</strong></td>
                  <td style="padding: 8px; border: 1px solid #ddd;">${project.testType.charAt(0).toUpperCase() + project.testType.slice(1)}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; background: #f3f4f6;"><strong>Next Due Date</strong></td>
                  <td style="padding: 8px; border: 1px solid #ddd;">${project.nextDueDate || "Not set"}</td>
                </tr>
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; background: #f3f4f6;"><strong>Status</strong></td>
                  <td style="padding: 8px; border: 1px solid #ddd; color: ${statusColor};">${statusDisplay}</td>
                </tr>
              </table>
              <p>Please schedule and conduct the required testing at your earliest convenience.</p>
              <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">
                This is an automated reminder from the DI & UX DASH Team.
              </p>
            </div>
          `;
        };

        let subjectSuffix = "";
        if (project.status === "overdue") subjectSuffix = "Overdue";
        else if (project.status === "upcoming") subjectSuffix = "Due Soon";
        else if (project.status === "never_tested") subjectSuffix = "Never Tested";
        const emailSubject = `[Usability Testing Reminder] ${project.projectName} - ${project.testType.charAt(0).toUpperCase() + project.testType.slice(1)} Testing ${subjectSuffix}`;

        const sendIndividual = async (member: any) => {
          if (!member.email_address) return;
          const emailHtml = buildReminderHtml(member.name);
          if (!sampleEmailHtml) sampleEmailHtml = emailHtml;
          const finalHtml = edited_content || emailHtml;
          try {
            const { data, error } = await resend.emails.send({
              from: "DI & UX DASH Team <noreply@diux-dash.com>",
              to: [member.email_address],
              subject: emailSubject,
              html: finalHtml,
            });
            if (error) {
              const msg = typeof error === "string" ? error : JSON.stringify(error);
              failures.push({ email: member.email_address, error: msg });
            } else {
              emailsSent.push(member.email_address);
            }
          } catch (emailError) {
            const msg = emailError instanceof Error ? emailError.message : String(emailError);
            failures.push({ email: member.email_address, error: msg });
          }
        };

        if (send_mode === "group_all") {
          const allEmails = members.map((m: any) => m.email_address).filter(Boolean);
          const finalHtml = edited_content || buildReminderHtml("Team");
          if (!sampleEmailHtml) sampleEmailHtml = finalHtml;
          try {
            const { error } = await resend.emails.send({
              from: "DI & UX DASH Team <noreply@diux-dash.com>",
              to: allEmails,
              subject: emailSubject,
              html: finalHtml,
            });
            if (error) {
              allEmails.forEach((e: string) => failures.push({ email: e, error: JSON.stringify(error) }));
            } else {
              emailsSent.push(...allEmails);
            }
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            allEmails.forEach((email: string) => failures.push({ email, error: msg }));
          }
        } else if (send_mode === "custom" && groupedEmailsList && groupedEmailsList.length > 0) {
          const groupedSet = new Set(groupedEmailsList.map((e: string) => e.toLowerCase()));
          const groupedMembers = members.filter((m: any) => groupedSet.has(m.email_address?.toLowerCase()));
          const individualMembers = members.filter((m: any) => !groupedSet.has(m.email_address?.toLowerCase()));

          if (groupedMembers.length > 0) {
            const groupEmails = groupedMembers.map((m: any) => m.email_address).filter(Boolean);
            const finalHtml = edited_content || buildReminderHtml("Team");
            if (!sampleEmailHtml) sampleEmailHtml = finalHtml;
            try {
              const { error } = await resend.emails.send({
                from: "DI & UX DASH Team <noreply@diux-dash.com>",
                to: groupEmails,
                subject: emailSubject,
                html: finalHtml,
              });
              if (error) {
                groupEmails.forEach((e: string) => failures.push({ email: e, error: JSON.stringify(error) }));
              } else {
                emailsSent.push(...groupEmails);
              }
            } catch (e) {
              const msg = e instanceof Error ? e.message : String(e);
              groupEmails.forEach((email: string) => failures.push({ email, error: msg }));
            }
          }
          for (const member of individualMembers) {
            await sendIndividual(member);
          }
        } else {
          for (const member of members) {
            await sendIndividual(member);
          }
        }

        results.push({
          projectId: project.projectId,
          success: emailsSent.length > 0 && failures.length === 0,
          emails: emailsSent,
          failures,
          ...(emailsSent.length === 0 && failures.length > 0 ? { error: "All email deliveries failed" } : {}),
        });
      } catch (projectError) {
        results.push({
          projectId: project.projectId,
          success: false,
          emails: [],
          failures: [],
          error: projectError instanceof Error ? projectError.message : "Unknown error",
        });
      }
    }

    const totalEmailsSent = results.reduce((acc, r) => acc + r.emails.length, 0);
    const allRecipientEmails = results.flatMap(r => r.emails);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Sent ${totalEmailsSent} reminder email(s)`,
        recipients_count: totalEmailsSent,
        recipient_list: allRecipientEmails,
        email_content: sampleEmailHtml,
        results,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
    );
  } catch (error) {
    console.error("Error in send-pulse-reminder:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);