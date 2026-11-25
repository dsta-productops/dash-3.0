import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Chapters to exclude from UXSC emails
const EXCLUDED_CHAPTERS = ["Product Strategy", "Chapter 123", "Benchmarks"];

interface TestingRequirement {
  projectId: string;
  projectName: string;
  chapterId: string;
  testType: "prototype" | "system";
  status: "overdue" | "upcoming" | "compliant" | "na" | "never_tested";
  daysOverdue?: number;
  daysUntilDue?: number;
  nextDueDate?: string;
  lastTested?: string;
  holdReason?: string | null;
}

interface PulseUpdateRequest {
  requirements: TestingRequirement[];
}

interface ChapterData {
  name: string;
  overdue: TestingRequirement[];
  upcoming: TestingRequirement[];
  compliant: TestingRequirement[];
  neverTested: TestingRequirement[];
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
    const { requirements, preview, edited_content, send_mode, grouped_emails, override_recipients } = body as PulseUpdateRequest & { preview?: boolean; edited_content?: string; send_mode?: string; grouped_emails?: string[]; override_recipients?: string[] };

    if (!requirements || requirements.length === 0) {
      return new Response(JSON.stringify({ error: "No requirements provided" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Fetch all UXSC members (uxsc = true)
    const { data: nominalMembers, error: membersError } = await supabase
      .from("nominal_roll")
      .select("id, name, email_address, chapter")
      .eq("uxsc", true)
      .eq("is_archived", false);

    if (membersError) {
      console.error("Error fetching UXSC members:", membersError);
      throw new Error(membersError.message);
    }

    // Cross-reference with profiles to get verified work emails
    const { data: profiles } = await supabase
      .from("profiles")
      .select("work_email, email_verified")
      .eq("email_verified", true)
      .not("work_email", "is", null);

    const uxscMembers = (nominalMembers || [])
      .map((m: any) => {
        const profileEmail = (profiles || []).find(
          (p: any) => p.work_email?.toLowerCase() === m.email_address?.toLowerCase()
        );
        const email = profileEmail ? profileEmail.work_email : m.email_address;
        return { ...m, email_address: email };
      })
      .filter((m: any) => m.email_address);

    // Also include superadmin users who may not be in nominal_roll
    const { data: superadminRoles } = await supabase
      .from("user_roles")
      .select("user_id, display_name")
      .eq("role", "superadmin");

    if (superadminRoles && superadminRoles.length > 0) {
      const superadminUserIds = superadminRoles.map((r: any) => r.user_id);
      const { data: superadminProfiles } = await supabase
        .from("profiles")
        .select("id, display_name, work_email, email")
        .in("id", superadminUserIds);

      for (const sa of (superadminProfiles || [])) {
        const email = sa.work_email || sa.email;
        if (email && !uxscMembers.some((m: any) => m.email_address?.toLowerCase() === email.toLowerCase())) {
          uxscMembers.push({ name: sa.display_name || email, email_address: email, chapter: "UXSC" });
        }
      }
    }

    // Manual recipient override: replace the default UXSC audience with a caller-supplied list
    let uxscMembersFinal = uxscMembers;
    if (Array.isArray(override_recipients) && override_recipients.length > 0) {
      const overrideSet = new Set(override_recipients.map((e) => e.toLowerCase()));
      uxscMembersFinal = override_recipients.map((email) => {
        const existing = uxscMembers.find((m: any) => m.email_address?.toLowerCase() === email.toLowerCase());
        return existing || { name: email, email_address: email, chapter: "Manual" };
      });
      console.log(`Overriding recipients with manual selection (${uxscMembersFinal.length})`);
    }
    // Reassign for downstream logic
    (uxscMembers as any).length = 0;
    uxscMembersFinal.forEach((m: any) => uxscMembers.push(m));

    if (uxscMembers.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: "No recipients found" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
      );
    }

    console.log(`Found ${uxscMembers.length} recipients`);

    // Fetch chapters for mapping
    const { data: chapters, error: chaptersError } = await supabase.from("chapters").select("id, name");
    if (chaptersError) throw new Error(chaptersError.message);

    const chapterMap = new Map(chapters?.map((c) => [c.id, c.name]) || []);

    // Group requirements by chapter, excluding specified chapters
    const chapterData: Record<string, ChapterData> = {};
    const projectMap = new Map<string, TestingRequirement>();

    for (const req of requirements) {
      const chapterName = chapterMap.get(req.chapterId) || "Unknown Chapter";
      // Skip excluded chapters
      if (EXCLUDED_CHAPTERS.some(ec => ec.toLowerCase() === chapterName.toLowerCase())) {
        continue;
      }

      const existing = projectMap.get(req.projectId);

      if (req.status === "never_tested") {
        if (!existing) projectMap.set(req.projectId, req);
        continue;
      }

      if (!existing || existing.status === "never_tested") {
        projectMap.set(req.projectId, req);
      } else if (req.lastTested && existing.lastTested) {
        if (new Date(req.lastTested) > new Date(existing.lastTested)) {
          projectMap.set(req.projectId, req);
        }
      } else if (req.lastTested && !existing.lastTested) {
        projectMap.set(req.projectId, req);
      }
    }

    for (const req of projectMap.values()) {
      const chapterName = chapterMap.get(req.chapterId) || "Unknown Chapter";

      if (!chapterData[req.chapterId]) {
        chapterData[req.chapterId] = {
          name: chapterName,
          overdue: [],
          upcoming: [],
          compliant: [],
          neverTested: [],
        };
      }

      if (req.status === "never_tested") {
        const existingIdx = chapterData[req.chapterId].neverTested.findIndex(r => r.projectName === req.projectName);
        if (existingIdx === -1) {
          chapterData[req.chapterId].neverTested.push(req);
        } else if (req.holdReason && !chapterData[req.chapterId].neverTested[existingIdx].holdReason) {
          chapterData[req.chapterId].neverTested[existingIdx] = req;
        }
        continue;
      }

      switch (req.status) {
        case "overdue": chapterData[req.chapterId].overdue.push(req); break;
        case "upcoming": chapterData[req.chapterId].upcoming.push(req); break;
        case "compliant": chapterData[req.chapterId].compliant.push(req); break;
      }
    }

    const generateChapterSection = (data: ChapterData): string => {
      const sections: string[] = [];

      if (data.overdue.length > 0) {
        sections.push(`
          <div style="margin-bottom: 12px;">
            <span style="color: #dc2626; font-weight: 600; font-size: 13px;">⚠️ Overdue (${data.overdue.length})</span>
            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
              ${data.overdue.map(r => `
                <li style="margin-bottom: 4px; font-size: 13px;">
                  <strong>${r.projectName}</strong> (${r.daysOverdue} days overdue)${r.holdReason ? `<br/><span style="color: #6b7280; font-size: 12px; margin-left: 4px;">Reason: ${r.holdReason}</span>` : ''}
                </li>
              `).join("")}
            </ul>
          </div>
        `);
      }

      if (data.upcoming.length > 0) {
        sections.push(`
          <div style="margin-bottom: 12px;">
            <span style="color: #ea580c; font-weight: 600; font-size: 13px;">⏰ Due Soon (${data.upcoming.length})</span>
            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
              ${data.upcoming.map(r => `
                <li style="margin-bottom: 2px; font-size: 13px;">
                  <strong>${r.projectName}</strong> (due in ${r.daysUntilDue} days)
                </li>
              `).join("")}
            </ul>
          </div>
        `);
      }

      if (data.compliant.length > 0) {
        sections.push(`
          <div style="margin-bottom: 12px;">
            <span style="color: #16a34a; font-weight: 600; font-size: 13px;">✅ Compliant (${data.compliant.length})</span>
            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
              ${data.compliant.map(r => `
                <li style="margin-bottom: 2px; font-size: 13px;"><strong>${r.projectName}</strong></li>
              `).join("")}
            </ul>
          </div>
        `);
      }

      if (data.neverTested.length > 0) {
        const sorted = [...data.neverTested].sort((a, b) => a.projectName.localeCompare(b.projectName));
        sections.push(`
          <div style="margin-bottom: 12px;">
            <span style="color: #9333ea; font-weight: 600; font-size: 13px;">📋 Never Tested (${sorted.length})</span>
            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
              ${sorted.map(r => `
                <li style="margin-bottom: 4px; font-size: 13px;">
                  <strong>${r.projectName}</strong>${r.holdReason ? `<br/><span style="color: #6b7280; font-size: 12px; margin-left: 4px;">Reason: ${r.holdReason}</span>` : ''}
                </li>
              `).join("")}
            </ul>
          </div>
        `);
      }

      return sections.length === 0
        ? `<p style="color: #9ca3af; margin: 8px 0 0 0; font-size: 13px;">No projects</p>`
        : sections.join("");
    };

    const calculateTotals = () => {
      const totals = { overdue: 0, upcoming: 0, compliant: 0, neverTested: 0 };
      const allNeverTestedProjects = new Set<string>();
      Object.values(chapterData).forEach((data) => {
        totals.overdue += data.overdue.length;
        totals.upcoming += data.upcoming.length;
        totals.compliant += data.compliant.length;
        data.neverTested.forEach((r) => allNeverTestedProjects.add(r.projectName));
      });
      totals.neverTested = allNeverTestedProjects.size;
      return totals;
    };

    const buildEmailHtml = (memberName: string): string => {
      const chapterSections = Object.entries(chapterData)
        .sort((a, b) => a[1].name.localeCompare(b[1].name))
        .map(([_, data]) => `
          <div style="margin-bottom: 24px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; border-bottom: 2px solid #3b82f6; padding-bottom: 8px;">
              ${data.name}
            </h3>
            ${generateChapterSection(data)}
          </div>
        `).join("");

      const totals = calculateTotals();

      return `
        <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto;">
          <h2 style="color: #1f2937;">📊 Pulse Check Update</h2>
          <p>Dear ${memberName},</p>
          <p>Here is the latest pulse check summary for all projects, categorised by chapter:</p>
          
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin: 0 0 16px 0; color: #1f2937;">Overall Summary</h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; background: white; border-radius: 6px;">
              <tr>
                <td style="padding: 12px; color: #dc2626; border-bottom: 1px solid #e5e7eb;">⚠️ Overdue</td>
                <td style="padding: 12px; text-align: right; border-bottom: 1px solid #e5e7eb;"><strong>${totals.overdue}</strong> projects</td>
              </tr>
              <tr>
                <td style="padding: 12px; color: #ea580c; border-bottom: 1px solid #e5e7eb;">⏰ Due Soon</td>
                <td style="padding: 12px; text-align: right; border-bottom: 1px solid #e5e7eb;"><strong>${totals.upcoming}</strong> projects</td>
              </tr>
              <tr>
                <td style="padding: 12px; color: #16a34a; border-bottom: 1px solid #e5e7eb;">✅ Compliant</td>
                <td style="padding: 12px; text-align: right; border-bottom: 1px solid #e5e7eb;"><strong>${totals.compliant}</strong> projects</td>
              </tr>
              <tr>
                <td style="padding: 12px; color: #9333ea;">📋 Never Tested</td>
                <td style="padding: 12px; text-align: right;"><strong>${totals.neverTested}</strong> projects</td>
              </tr>
            </table>
          </div>

          <h3 style="color: #1f2937; margin-top: 24px;">Details by Chapter</h3>
          ${chapterSections}
          
          <p style="color: #6b7280; font-size: 12px; margin-top: 30px; border-top: 1px solid #e5e7eb; padding-top: 16px;">
            This is an automated pulse check update from the DI & UX DASH Team.
          </p>
        </div>
      `;
    };

    // Build preview content
    const allRecipientEmails = uxscMembers.map((m: any) => m.email_address).filter(Boolean);
    const recipientDetails = uxscMembers
      .filter((m: any) => m.email_address)
      .map((m: any) => ({ name: m.name || "", email: m.email_address }));
    const previewHtml = buildEmailHtml(uxscMembers[0]?.name || "Team Member");

    // If preview mode, return content without sending
    if (preview) {
      return new Response(
        JSON.stringify({
          preview: true,
          email_content: previewHtml,
          recipient_list: allRecipientEmails,
          recipient_details: recipientDetails,
          recipients_count: allRecipientEmails.length,
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
      );
    }

    // Send emails based on send_mode
    const emailsSent: string[] = [];
    const failures: { email: string; error: string }[] = [];
    const currentDate = new Date().toLocaleDateString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
    });
    const emailSubject = `[Pulse Check Update] Testing Status Summary - ${currentDate}`;

    if (send_mode === "group_all") {
      // Send one email to all recipients together
      try {
        const emailHtml = edited_content || buildEmailHtml("Team");
        const allEmails = uxscMembers.map((m: any) => m.email_address).filter(Boolean);
        const { data, error } = await resend.emails.send({
          from: "DI & UX DASH Team <noreply@diux-dash.com>",
          to: allEmails,
          subject: emailSubject,
          html: emailHtml,
        });
        if (error) {
          const msg = typeof error === "string" ? error : JSON.stringify(error);
          console.error("Failed to send group email:", error);
          allEmails.forEach((e: string) => failures.push({ email: e, error: msg }));
        } else {
          console.log("Group email sent successfully:", data);
          emailsSent.push(...allEmails);
        }
      } catch (emailError) {
        const msg = emailError instanceof Error ? emailError.message : String(emailError);
        uxscMembers.forEach((m: any) => { if (m.email_address) failures.push({ email: m.email_address, error: msg }); });
      }
    } else if (send_mode === "custom" && grouped_emails && grouped_emails.length > 0) {
      // Send one grouped email to selected recipients, individual to the rest
      const groupedSet = new Set(grouped_emails.map((e: string) => e.toLowerCase()));
      const groupedMembers = uxscMembers.filter((m: any) => groupedSet.has(m.email_address?.toLowerCase()));
      const individualMembers = uxscMembers.filter((m: any) => !groupedSet.has(m.email_address?.toLowerCase()));

      // Send grouped email
      if (groupedMembers.length > 0) {
        try {
          const emailHtml = edited_content || buildEmailHtml("Team");
          const groupEmails = groupedMembers.map((m: any) => m.email_address).filter(Boolean);
          const { data, error } = await resend.emails.send({
            from: "DI & UX DASH Team <noreply@diux-dash.com>",
            to: groupEmails,
            subject: emailSubject,
            html: emailHtml,
          });
          if (error) {
            const msg = typeof error === "string" ? error : JSON.stringify(error);
            groupEmails.forEach((e: string) => failures.push({ email: e, error: msg }));
          } else {
            emailsSent.push(...groupEmails);
          }
        } catch (emailError) {
          const msg = emailError instanceof Error ? emailError.message : String(emailError);
          groupedMembers.forEach((m: any) => { if (m.email_address) failures.push({ email: m.email_address, error: msg }); });
        }
      }

      // Send individual emails to the rest
      for (const member of individualMembers) {
        if (!member.email_address) continue;
        try {
          const emailHtml = edited_content || buildEmailHtml(member.name);
          const { data, error } = await resend.emails.send({
            from: "DI & UX DASH Team <noreply@diux-dash.com>",
            to: [member.email_address],
            subject: emailSubject,
            html: emailHtml,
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
      }
    } else {
      // Default: individual emails
      for (const member of uxscMembers) {
        if (!member.email_address) continue;
        try {
          const emailHtml = edited_content || buildEmailHtml(member.name);
          const { data, error } = await resend.emails.send({
            from: "DI & UX DASH Team <noreply@diux-dash.com>",
            to: [member.email_address],
            subject: emailSubject,
            html: emailHtml,
          });
          if (error) {
            const msg = typeof error === "string" ? error : JSON.stringify(error);
            console.error(`Failed to send email to ${member.email_address}:`, error);
            failures.push({ email: member.email_address, error: msg });
          } else {
            console.log(`Email sent successfully to ${member.email_address}:`, data);
            emailsSent.push(member.email_address);
          }
        } catch (emailError) {
          const msg = emailError instanceof Error ? emailError.message : String(emailError);
          console.error(`Error sending email to ${member.email_address}:`, emailError);
          failures.push({ email: member.email_address, error: msg });
        }
      }
    }

    console.log(`Total emails sent: ${emailsSent.length}, failures: ${failures.length}`);

    return new Response(
      JSON.stringify({
        success: emailsSent.length > 0,
        message: `Sent pulse check update to ${emailsSent.length} UXSC member(s)`,
        recipients_count: emailsSent.length,
        recipient_list: emailsSent,
        email_content: previewHtml,
        emailsSent,
        failures,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
    );
  } catch (error) {
    console.error("Error in send-pulse-update:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);