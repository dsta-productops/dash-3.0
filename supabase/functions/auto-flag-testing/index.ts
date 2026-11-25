import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Project {
  id: string;
  name: string;
  chapter_id: string;
  support_modality: string[] | null;
  is_archived: boolean;
}

interface Survey {
  project_id: string;
  testing_type: string;
  start_date: string;
}

interface Chapter {
  id: string;
  name: string;
}

interface NominalRollMember {
  id: string;
  name: string;
  email_address: string | null;
  chapter: string;
  appointment: string;
}

interface ProjectTeamMember {
  team_member_id: string;
}

interface FlagRecord {
  project_id: string;
  test_type: string;
  flag_type: string;
  notification_sent_at: string | null;
}

// Calculate testing frequency based on support modality
function getTestingFrequencyMonths(supportModality: string[] | null): number {
  if (!supportModality || supportModality.length === 0) return 6; // default 6 months
  
  // Check for highest priority modality (lower number = higher frequency)
  const modalityNumbers = supportModality.map(m => {
    const match = m.match(/\d+/);
    return match ? parseInt(match[0]) : 4;
  });
  
  const highestPriority = Math.min(...modalityNumbers);
  
  switch (highestPriority) {
    case 1: return 3; // Every 3 months
    case 2: return 3; // Every 3 months
    case 3: return 2; // Every 2 months (Medium)
    case 4: return 6; // Every 6 months
    default: return 6;
  }
}

// Calculate next due date based on last test and frequency
function calculateNextDueDate(lastTestDate: string | null, frequencyMonths: number): Date | null {
  if (!lastTestDate) return null;
  
  const lastTest = new Date(lastTestDate);
  const nextDue = new Date(lastTest);
  nextDue.setMonth(nextDue.getMonth() + frequencyMonths);
  return nextDue;
}

// Calculate days until due (negative = overdue)
function getDaysUntilDue(nextDueDate: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffTime = nextDueDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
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

    console.log("Starting auto-flag testing check...");

    // Fetch all necessary data
    const [projectsRes, surveysRes, chaptersRes, nominalRollRes, existingFlagsRes] = await Promise.all([
      supabase.from("projects").select("id, name, chapter_id, support_modality, is_archived").eq("is_archived", false),
      supabase.from("surveys").select("project_id, testing_type, start_date").order("start_date", { ascending: false }),
      supabase.from("chapters").select("id, name"),
      supabase.from("nominal_roll").select("id, name, email_address, chapter, appointment").eq("is_archived", false),
      supabase.from("pulse_check_flags").select("project_id, test_type, flag_type, notification_sent_at"),
    ]);

    if (projectsRes.error) throw projectsRes.error;
    if (surveysRes.error) throw surveysRes.error;
    if (chaptersRes.error) throw chaptersRes.error;
    if (nominalRollRes.error) throw nominalRollRes.error;
    if (existingFlagsRes.error) throw existingFlagsRes.error;

    const projects = projectsRes.data as Project[];
    const surveys = surveysRes.data as Survey[];
    const chapters = chaptersRes.data as Chapter[];
    const nominalRoll = nominalRollRes.data as NominalRollMember[];
    const existingFlags = existingFlagsRes.data as FlagRecord[];

    console.log(`Found ${projects.length} projects, ${surveys.length} surveys`);

    // Create lookup maps
    const chapterMap = new Map(chapters.map(c => [c.id, c.name]));
    const existingFlagsMap = new Map<string, FlagRecord>();
    existingFlags.forEach(f => {
      existingFlagsMap.set(`${f.project_id}-${f.test_type}-${f.flag_type}`, f);
    });

    // Find chapter heads
    const chapterHeads = new Map<string, NominalRollMember[]>();
    nominalRoll.forEach(member => {
      if (member.appointment.toLowerCase().includes("head")) {
        const existing = chapterHeads.get(member.chapter) || [];
        existing.push(member);
        chapterHeads.set(member.chapter, existing);
      }
    });

    // Process each project for system testing
    const newFlags: { projectId: string; projectName: string; chapterName: string; testType: string; flagType: string; daysOverdue?: number; daysUntilDue?: number }[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const project of projects) {
      // Get latest system test for this project
      const latestSystemTest = surveys.find(s => s.project_id === project.id && s.testing_type === "system");
      const frequencyMonths = getTestingFrequencyMonths(project.support_modality);
      
      if (latestSystemTest) {
        const nextDueDate = calculateNextDueDate(latestSystemTest.start_date, frequencyMonths);
        if (nextDueDate) {
          const daysUntilDue = getDaysUntilDue(nextDueDate);
          const chapterName = chapterMap.get(project.chapter_id) || "Unknown";
          
          // Check if overdue (daysUntilDue < 0)
          if (daysUntilDue < 0) {
            const flagKey = `${project.id}-system-overdue`;
            const existingFlag = existingFlagsMap.get(flagKey);
            
            // Only flag if not already flagged and notified
            if (!existingFlag || !existingFlag.notification_sent_at) {
              newFlags.push({
                projectId: project.id,
                projectName: project.name,
                chapterName,
                testType: "system",
                flagType: "overdue",
                daysOverdue: Math.abs(daysUntilDue),
              });
            }
          }
          // Check if due soon (within 30 days)
          else if (daysUntilDue <= 30 && daysUntilDue >= 0) {
            const flagKey = `${project.id}-system-due_soon`;
            const existingFlag = existingFlagsMap.get(flagKey);
            
            if (!existingFlag || !existingFlag.notification_sent_at) {
              newFlags.push({
                projectId: project.id,
                projectName: project.name,
                chapterName,
                testType: "system",
                flagType: "due_soon",
                daysUntilDue,
              });
            }
          }
        }
      }
    }

    console.log(`Found ${newFlags.length} new flags to process`);

    const results: { projectId: string; success: boolean; emailsSent: number; error?: string }[] = [];

    // Process each new flag
    for (const flag of newFlags) {
      try {
        // Get team members for this project
        const { data: teamMemberLinks, error: teamError } = await supabase
          .from("project_team_members")
          .select("team_member_id")
          .eq("project_id", flag.projectId);

        if (teamError) {
          console.error(`Error fetching team for ${flag.projectName}:`, teamError);
          results.push({ projectId: flag.projectId, success: false, emailsSent: 0, error: teamError.message });
          continue;
        }

        // Get email addresses of team members
        const teamMemberIds = (teamMemberLinks as ProjectTeamMember[])?.map(t => t.team_member_id) || [];
        const teamMembers = nominalRoll.filter(m => teamMemberIds.includes(m.id) && m.email_address);

        // Get chapter heads for this project's chapter
        const heads = chapterHeads.get(flag.chapterName) || [];
        const headsWithEmail = heads.filter(h => h.email_address);

        // Combine recipients (dedupe by email)
        const allRecipients = [...teamMembers, ...headsWithEmail];
        const uniqueEmails = new Map<string, NominalRollMember>();
        allRecipients.forEach(r => {
          if (r.email_address) {
            uniqueEmails.set(r.email_address, r);
          }
        });

        if (uniqueEmails.size === 0) {
          console.log(`No recipients with email for ${flag.projectName}`);
          results.push({ projectId: flag.projectId, success: true, emailsSent: 0, error: "No recipients with email" });
          continue;
        }

        // Collect all recipient emails for tracking
        const recipientEmails = Array.from(uniqueEmails.keys());

        // Create or update flag record with recipients
        const { error: upsertError } = await supabase
          .from("pulse_check_flags")
          .upsert({
            project_id: flag.projectId,
            test_type: flag.testType,
            flag_type: flag.flagType,
            flagged_at: new Date().toISOString(),
            sent_to: recipientEmails,
          }, {
            onConflict: "project_id,test_type,flag_type",
          });

        if (upsertError) {
          console.error(`Error upserting flag for ${flag.projectName}:`, upsertError);
        }

        // Send emails
        let emailsSent = 0;
        const statusColor = flag.flagType === "overdue" ? "#dc2626" : "#ea580c";
        const statusTitle = flag.flagType === "overdue" ? "⚠️ Testing Overdue Alert" : "⏰ Testing Due Soon Alert";
        const statusText = flag.flagType === "overdue" 
          ? `is now overdue by ${flag.daysOverdue} days`
          : `is due for testing in ${flag.daysUntilDue} days`;

        for (const [email, member] of uniqueEmails) {
          const isHead = heads.some(h => h.id === member.id);
          const recipientType = isHead ? "Chapter Head" : "Team Member";

          const emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background-color: ${statusColor}; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                <h2 style="margin: 0;">${statusTitle}</h2>
              </div>
              <div style="padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                <p>Dear ${member.name},</p>
                <p>This is an automated notification to inform you that <strong>${flag.projectName}</strong> ${statusText}.</p>
                <p>You are receiving this notification as a <strong>${recipientType}</strong>.</p>
                <table style="border-collapse: collapse; margin: 20px 0; width: 100%;">
                  <tr>
                    <td style="padding: 12px; border: 1px solid #e5e7eb; background: #f9fafb; font-weight: bold; width: 40%;">Project</td>
                    <td style="padding: 12px; border: 1px solid #e5e7eb;">${flag.projectName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px; border: 1px solid #e5e7eb; background: #f9fafb; font-weight: bold;">Chapter</td>
                    <td style="padding: 12px; border: 1px solid #e5e7eb;">${flag.chapterName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px; border: 1px solid #e5e7eb; background: #f9fafb; font-weight: bold;">Test Type</td>
                    <td style="padding: 12px; border: 1px solid #e5e7eb;">System Testing</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px; border: 1px solid #e5e7eb; background: #f9fafb; font-weight: bold;">Status</td>
                    <td style="padding: 12px; border: 1px solid #e5e7eb; color: ${statusColor}; font-weight: bold;">
                      ${flag.flagType === "overdue" ? `Overdue by ${flag.daysOverdue} days` : `Due in ${flag.daysUntilDue} days`}
                    </td>
                  </tr>
                </table>
                <p>Please ensure that the required usability testing is scheduled and conducted promptly.</p>
                <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">
                  This is an automated notification from the DI & UX DASH Team.
                </p>
              </div>
            </div>
          `;

          try {
            const { error: emailError } = await resend.emails.send({
              from: "DI & UX DASH Team <noreply@diux-dash.com>",
              to: [email],
              subject: `[Auto Alert] ${flag.projectName} - System Testing ${flag.flagType === "overdue" ? "Overdue" : "Due Soon"}`,
              html: emailHtml,
            });

            if (emailError) {
              console.error(`Failed to send email to ${email}:`, emailError);
            } else {
              console.log(`Email sent to ${email} for ${flag.projectName}`);
              emailsSent++;
            }
          } catch (emailErr) {
            console.error(`Error sending email to ${email}:`, emailErr);
          }
        }

        // Update flag with notification timestamp
        if (emailsSent > 0) {
          await supabase
            .from("pulse_check_flags")
            .update({ notification_sent_at: new Date().toISOString() })
            .eq("project_id", flag.projectId)
            .eq("test_type", flag.testType)
            .eq("flag_type", flag.flagType);
        }

        results.push({ projectId: flag.projectId, success: emailsSent > 0, emailsSent });
      } catch (flagError) {
        console.error(`Error processing flag for ${flag.projectName}:`, flagError);
        results.push({ 
          projectId: flag.projectId, 
          success: false, 
          emailsSent: 0, 
          error: flagError instanceof Error ? flagError.message : "Unknown error" 
        });
      }
    }

    const totalEmailsSent = results.reduce((acc, r) => acc + r.emailsSent, 0);
    console.log(`Auto-flag check complete. Total emails sent: ${totalEmailsSent}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${newFlags.length} flags, sent ${totalEmailsSent} emails`,
        flagsProcessed: newFlags.length,
        totalEmailsSent,
        results,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    console.error("Error in auto-flag-testing:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
