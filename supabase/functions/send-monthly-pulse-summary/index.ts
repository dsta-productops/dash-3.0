import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Chapters to exclude from UXSC emails
const EXCLUDED_CHAPTERS = ["Product Strategy", "Chapter 123", "Benchmarks"];

// Project name display overrides (abbreviation → full name) for email tables
// AI insights will continue using the original project name from the database
const PROJECT_DISPLAY_NAMES: Record<string, string> = {
  "DLS": "Digital Learning Space",
};

// Returns the display name for a project (full name for tables)
function getProjectDisplayName(name: string): string {
  return PROJECT_DISPLAY_NAMES[name] || name;
}

interface Requirement {
  projectId: string;
  projectName: string;
  chapterId: string;
  programmeName?: string | null;
  testType: string;
  status: string;
  daysOverdue?: number;
  daysUntilDue?: number;
  nextDueDate?: string;
  lastTested?: string;
  holdReason?: string | null;
  susScore?: number | null;
  csatScore?: number | null;
  csatIndex?: number | null;
  responseCount?: number | null;
  belowTarget?: boolean;
  // All-time metrics for categorisation (passed from trigger-email-send)
  allTimeSus?: number | null;
  allTimeCsat?: number | null;
  allTimeCsatIndex?: number | null;
}

// Compliance thresholds matching PulseCheck.tsx
const SUS_THRESHOLD = 68;
const CSAT_THRESHOLD = 75;
const CSAT_INDEX_THRESHOLD = 75;

// Check if a requirement is metric-compliant (matching PulseCheck.tsx isMetricCompliant)
function isMetricCompliant(req: Requirement): boolean {
  const sus = req.allTimeSus ?? req.susScore;
  const csat = req.allTimeCsat ?? req.csatScore;
  const csatIndex = req.allTimeCsatIndex ?? req.csatIndex;

  const hasSus = sus !== null && sus !== undefined;
  const hasCsat = csat !== null && csat !== undefined;
  const hasCsatIndex = csatIndex !== null && csatIndex !== undefined;

  if (!hasSus && !hasCsat && !hasCsatIndex) return false;

  if (hasSus && sus! < SUS_THRESHOLD) return false;
  if (hasCsat && csat! < CSAT_THRESHOLD) return false;
  if (hasCsatIndex && csatIndex! < CSAT_INDEX_THRESHOLD) return false;
  return true;
}

// Categorise sub-type for attention required, matching PulseCheck.tsx exactly
// In PulseCheck.tsx, attention required = neverTested + nonCompliant(belowTarget) + overdue
// "healthy" = system + compliant + has BOTH SUS and CSAT Index + isMetricCompliant
// "below target" (nonCompliant) = compliant + !isMetricCompliant (any test type)
// The overall attention_required count should be the SUM of sub-categories only
function getAttentionSubCategory(req: Requirement): "overdue" | "never_tested" | "below_target" | "healthy" | "due_soon" | "uncategorised" {
  if (req.status === "upcoming") return "due_soon";
  if (req.status === "overdue") return "overdue";
  if (req.status === "never_tested") return "never_tested";

  if (req.status === "compliant") {
    // Check if metric compliant (same as PulseCheck isMetricCompliant)
    if (!isMetricCompliant(req)) return "below_target";

    // For healthy: must be system, compliant, have BOTH SUS and CSAT Index, and pass thresholds
    if (req.testType === "system") {
      const sus = req.allTimeSus ?? req.susScore;
      const csatIndex = req.allTimeCsatIndex ?? req.csatIndex;
      const hasSus = sus !== null && sus !== undefined;
      const hasCsatIndex = csatIndex !== null && csatIndex !== undefined;
      if (hasSus && hasCsatIndex) return "healthy";
    }

    // Compliant but doesn't qualify for healthy or below_target
    // In PulseCheck.tsx, these projects don't appear in any sub-tab
    return "uncategorised";
  }

  return "uncategorised";
}

interface ChapterSummaryData {
  name: string;
  healthy: number;
  attentionRequired: number;
  dueSoon: number;
  // Sub-categories for attention required
  overdue: number;
  neverTested: number;
  belowTarget: number;
  overdueProjects: string[];
  belowTargetProjects: string[];
  neverTestedProjects: string[];
  // 90-day metrics for AI insights
  systemSusValues: number[];
  systemCsatIndexValues: number[];
  prototypeCsatIndexValues: number[];
}

const DASH_BUBBLE_STYLE = "background:#f3f4f6;border:1px solid #e5e7eb;border-radius:18px;padding:16px 18px;color:#111827;font-size:14px;line-height:1.7;white-space:pre-wrap;";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderInline = (text: string) =>
  text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, '<u style="text-decoration:underline;">$1</u>');

const formatInsightHtml = (content: string) => {
  const safeContent = escapeHtml(content || "");

  return safeContent
    .split(/\n{2,}/)
    .map((paragraph) => {
      const lines = paragraph.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length === 0) return "";

      const isBulletList = lines.every((line) => /^[•\-*]\s+/.test(line));
      if (isBulletList) {
        return `<ul style=\"margin:0;padding-left:20px;\">${lines
          .map((line) => `<li style=\"margin:0 0 6px 0;\">${renderInline(line.replace(/^[•\-*]\s+/, ""))}</li>`)
          .join("")}</ul>`;
      }

      // Mixed: some lines are subheaders (no bullet), some are bullets underneath.
      const parts: string[] = [];
      let bulletBuffer: string[] = [];
      const flushBullets = () => {
        if (bulletBuffer.length) {
          parts.push(
            `<ul style=\"margin:0 0 8px 0;padding-left:20px;\">${bulletBuffer
              .map((b) => `<li style=\"margin:0 0 4px 0;\">${renderInline(b)}</li>`)
              .join("")}</ul>`
          );
          bulletBuffer = [];
        }
      };
      for (const line of lines) {
        if (/^[•\-*]\s+/.test(line)) {
          bulletBuffer.push(line.replace(/^[•\-*]\s+/, ""));
        } else {
          flushBullets();
          parts.push(`<p style=\"margin:0 0 6px 0;\">${renderInline(line)}</p>`);
        }
      }
      flushBullets();
      return parts.join("");
    })
    .join("");
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) throw new Error("Missing RESEND_API_KEY");

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    const resend = new Resend(resendApiKey);
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json();
    const requirements: Requirement[] = body.requirements || [];
    const additionalEmails: string[] = body.additional_emails || [];
    const editedContent: string | undefined = body.edited_content;
    const customPrompt: string = body.custom_prompt || "";
    const isPreview: boolean = body.preview === true;
    const sendMode: string | undefined = body.send_mode;
    const groupedEmailsList: string[] = body.grouped_emails || [];
    const overrideRecipients: string[] = Array.isArray(body.override_recipients) ? body.override_recipients : [];

    console.log(`Processing monthly AI summary with ${requirements.length} requirements`);

    // Fetch chapters
    const { data: chapters } = await supabase.from("chapters").select("id, name");
    const chapterMap = new Map((chapters || []).map((c: any) => [c.id, c.name]));

    // Group requirements by chapter using pulse check page categorisation
    const chapterSummaries: Record<string, ChapterSummaryData> = {};

    for (const req of requirements) {
      const chapterName = chapterMap.get(req.chapterId) || "Unknown";
      
      // Skip excluded chapters
      if (EXCLUDED_CHAPTERS.some(ec => ec.toLowerCase() === chapterName.toLowerCase())) {
        continue;
      }

      if (!chapterSummaries[req.chapterId]) {
        chapterSummaries[req.chapterId] = {
          name: chapterName,
          healthy: 0,
          attentionRequired: 0,
          dueSoon: 0,
          overdue: 0,
          neverTested: 0,
          belowTarget: 0,
          overdueProjects: [],
          belowTargetProjects: [],
          neverTestedProjects: [],
          systemSusValues: [],
          systemCsatIndexValues: [],
          prototypeCsatIndexValues: [],
        };
      }

      const summary = chapterSummaries[req.chapterId];

      // Collect 90-day metrics for AI insights
      if (req.testType === "system") {
        if (req.susScore != null) summary.systemSusValues.push(req.susScore);
        if (req.csatIndex != null) summary.systemCsatIndexValues.push(req.csatIndex);
      }
      if (req.testType === "prototype") {
        if (req.csatIndex != null) summary.prototypeCsatIndexValues.push(req.csatIndex);
      }

      // Categorise using pulse check page sub-category logic
      const subCategory = getAttentionSubCategory(req);
      switch (subCategory) {
        case "healthy":
          summary.healthy++;
          break;
        case "overdue":
          summary.overdue++;
          summary.overdueProjects.push(`${getProjectDisplayName(req.projectName)} (${req.testType})`);
          break;
        case "never_tested":
          summary.neverTested++;
          summary.neverTestedProjects.push(`${getProjectDisplayName(req.projectName)} (${req.testType})`);
          break;
        case "below_target":
          summary.belowTarget++;
          summary.belowTargetProjects.push(`${getProjectDisplayName(req.projectName)} (${req.testType})`);
          break;
        case "due_soon":
          summary.dueSoon++;
          break;
        // "uncategorised" projects are not counted in any tab (matches PulseCheck.tsx)
      }
    }

    // Compute attentionRequired as sum of sub-categories (matching PulseCheck.tsx exactly)
    for (const summary of Object.values(chapterSummaries)) {
      summary.attentionRequired = summary.overdue + summary.neverTested + summary.belowTarget;
    }

    // Ensure ALL non-excluded chapters are represented (even those with no projects)
    for (const [chapterId, chapterName] of chapterMap.entries()) {
      if (EXCLUDED_CHAPTERS.some(ec => ec.toLowerCase() === chapterName.toLowerCase())) continue;
      if (!chapterSummaries[chapterId]) {
        chapterSummaries[chapterId] = {
          name: chapterName,
          healthy: 0,
          attentionRequired: 0,
          dueSoon: 0,
          overdue: 0,
          neverTested: 0,
          belowTarget: 0,
          overdueProjects: [],
          belowTargetProjects: [],
          neverTestedProjects: [],
          systemSusValues: [],
          systemCsatIndexValues: [],
          prototypeCsatIndexValues: [],
        };
      }
    }
    const pastPeriodStart = new Date();
    pastPeriodStart.setDate(pastPeriodStart.getDate() - 90);
    const pastMonthDate = pastPeriodStart.toLocaleDateString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
    });

    // Generate AI summary for each chapter (using 90-day metrics)
    const aiSummaries: Record<string, string> = {};

    if (lovableApiKey) {
      for (const [chapterId, summary] of Object.entries(chapterSummaries)) {
        try {
          const avgSUS = summary.systemSusValues.length > 0
            ? Math.round(summary.systemSusValues.reduce((a, b) => a + b, 0) / summary.systemSusValues.length * 10) / 10
            : null;
          const avgSystemCsatIndex = summary.systemCsatIndexValues.length > 0
            ? Math.round(summary.systemCsatIndexValues.reduce((a, b) => a + b, 0) / summary.systemCsatIndexValues.length * 10) / 10
            : null;
          const avgPrototypeCsatIndex = summary.prototypeCsatIndexValues.length > 0
            ? Math.round(summary.prototypeCsatIndexValues.reduce((a, b) => a + b, 0) / summary.prototypeCsatIndexValues.length * 10) / 10
            : null;

          const basePrompt = customPrompt
            ? `${customPrompt}\n\nContext for chapter "${summary.name}":`
            : `You are DASH AI, a concise but complete UX metrics analyst writing in British English for senior stakeholders.`;

          const metricsContext: string[] = [];
          if (avgSUS != null) metricsContext.push(`System SUS: ${avgSUS} (benchmark: 68)`);
          if (avgSystemCsatIndex != null) metricsContext.push(`System CSAT Index: ${avgSystemCsatIndex}% (benchmark: 75%)`);
          if (avgPrototypeCsatIndex != null) metricsContext.push(`Prototype CSAT Index: ${avgPrototypeCsatIndex}% (benchmark: 75%)`);

          const totalProjects = summary.healthy + summary.attentionRequired + summary.dueSoon;
          const hasNoProjects = totalProjects === 0;

          const prompt = `${basePrompt}
IMPORTANT: The following metrics are from surveys conducted within the past 90 days only (since ${pastMonthDate}).
Chapter: "${summary.name}"
${hasNoProjects
  ? `This chapter currently has no active projects with assigned support modalities in the pulse check system. There are no testing requirements, metrics, or compliance data to report.
Write a brief chapter summary acknowledging that there are currently no active projects tracked under this chapter. Note that this may be expected if the chapter operates differently or if projects have not yet been onboarded. Recommend reviewing whether any projects should be added or if the chapter's scope has changed.`
  : `Testing status: ${summary.healthy} healthy, ${summary.attentionRequired} attention required (${summary.overdue} overdue, ${summary.neverTested} never tested, ${summary.belowTarget} below target), ${summary.dueSoon} due soon.
${metricsContext.length > 0 ? `Metrics (past 90 days): ${metricsContext.join("; ")}` : "No survey data available for this chapter in the past 90 days."}
${summary.overdueProjects.length > 0 ? `Overdue projects: ${summary.overdueProjects.join(", ")}` : ""}
${summary.belowTargetProjects.length > 0 ? `Below target projects: ${summary.belowTargetProjects.join(", ")}` : ""}
${summary.neverTestedProjects.length > 0 ? `Never tested projects: ${summary.neverTestedProjects.join(", ")}` : ""}
Write a complete chapter summary with no artificial word limit or truncation.
Clearly state that the metric values are based on the past 90 days' surveys only.
Use exactly these three sections, each separated by a blank line. Start each section with the bolded label (use **double asterisks** for bold). Do NOT mention compliance percentages.

**Current Performance:** Short qualitative paragraph summarising overall performance and trends over the past 90 days. Do NOT cite individual SUS/CSAT numbers or per-project scores — describe direction (improving/steady/declining), general health vs benchmarks (SUS 68, CSAT 75%), and notable patterns only.

**Risks and Blockers:** Focus on (a) active projects testing infrequently or not tested at all (grounded in the verbatim remarks provided) and (b) test rounds consistently below targets (SUS < 68 or CSAT < 75%). Group under subheaders. Each subheader is on its own line as underlined text (wrap the label in double underscores like __Overdue Projects Not Tested:__), with NO leading hyphen or bullet marker. Under each subheader, write ONE hyphen bullet containing a short summary (1–3 sentences) — every line of content under a subheader must be a bullet. Summarise how many projects fall in the group, common themes drawn from the remarks (for overdue/never tested), or the general pattern of underperformance (for below target). You MAY name a couple of representative projects inline within the bullet, but do not enumerate every project. Use only these subheaders when applicable, and use them verbatim (do not rename):

__Overdue Projects Not Tested:__
- Short summary.

__Never Tested Projects:__
- Short summary.

__Test Rounds Below Target (SUS < 68 or CSAT < 75%):__
- Short summary.

Formatting rules for this section:
- Always use numerals for counts and thresholds (e.g. "3 projects", "SUS < 68"), never spell numbers out in words.
- When you name a project inline, wrap the project name in **double asterisks** so it renders bold. Do NOT bold anything else.
- When integrating remarks: state the reason naturally in your own prose. Do NOT wrap the remark text in quotation marks, and do NOT describe the remark's source (never write phrases like "had an Others remark", "was filtered", "the remark selected was", or reference "Project not ready for testing"/"Workflow or process does not support testing" as labels). If a remark used the free-text "Others" option, weave the user's actual wording directly into the sentence as the stated reason, without any meta-commentary about it being an Others entry.
- For below-target items: attribute poor performance to the SPECIFIC test type (system testing OR prototype testing) that underperformed — e.g. "**SD Portal**'s system testing scored a SUS of 55". Do NOT state or imply that the entire project is performing poorly unless BOTH its system and prototype testing are consistently below target. If only one test type is below target, say so explicitly.


Only include subheaders that have at least one qualifying project. Do NOT include compliant, due-soon, or on-hold projects. Do NOT invent, infer, or assume any risk, impact, business consequence, or reason not directly stated in the data or remarks. Report facts only.

**Recommended Follow-up Actions:** Same subheader style — underlined labels wrapped in double underscores on their own line, no bullet marker, hyphen bullets underneath. Use only these subheaders when applicable:

__For Projects Below Target:__
- Action tied to the specific project

__For Overdue Projects:__
- Action tied to the specific project (reference remark if it explains the delay)

__For Never Tested Projects:__
- Action tied to the specific project

Skip on-hold and due-soon projects. Do not fabricate reasons or impacts. Every chapter's output MUST follow this exact subheader structure so formatting is identical across chapters.`}
Use British English throughout.
Use plain text only.
Avoid markdown tables and avoid cutting the analysis short.`;

          const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${lovableApiKey}`,
            },
            body: JSON.stringify({
              model: "google/gemini-3-flash-preview",
              messages: [{ role: "user", content: prompt }],
            }),
          });

          if (aiResponse.ok) {
            const aiData = await aiResponse.json();
            aiSummaries[chapterId] = aiData.choices?.[0]?.message?.content || "";
          } else {
            await aiResponse.text();
          }
        } catch (e) {
          console.error(`AI summary failed for ${summary.name}:`, e);
        }
      }
    } else {
      console.log("No LOVABLE_API_KEY, skipping AI summaries");
    }

    // Build email HTML
    const currentDate = new Date().toLocaleDateString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
    });
    const currentMonth = new Date().toLocaleDateString("en-GB", {
      month: "long", year: "numeric",
    });

    const buildEmailHtml = (memberName: string): string => {
      const chapterSections = Object.entries(chapterSummaries)
        .sort((a, b) => a[1].name.localeCompare(b[1].name))
        .map(([chapterId, data]) => {
          const aiInsight = aiSummaries[chapterId];

          const avgSUS = data.systemSusValues.length > 0
            ? Math.round(data.systemSusValues.reduce((a, b) => a + b, 0) / data.systemSusValues.length * 10) / 10
            : null;
          const avgSystemCsatIndex = data.systemCsatIndexValues.length > 0
            ? Math.round(data.systemCsatIndexValues.reduce((a, b) => a + b, 0) / data.systemCsatIndexValues.length * 10) / 10
            : null;
          const avgPrototypeCsatIndex = data.prototypeCsatIndexValues.length > 0
            ? Math.round(data.prototypeCsatIndexValues.reduce((a, b) => a + b, 0) / data.prototypeCsatIndexValues.length * 10) / 10
            : null;

          const metricsRow: string[] = [];
          if (avgSUS != null) metricsRow.push(`SUS: ${avgSUS}`);
          if (avgSystemCsatIndex != null) metricsRow.push(`System CSAT Index: ${avgSystemCsatIndex}%`);
          if (avgPrototypeCsatIndex != null) metricsRow.push(`Prototype CSAT Index: ${avgPrototypeCsatIndex}%`);

          // Build attention required breakdown
          const attentionBreakdown: string[] = [];
          if (data.overdue > 0) attentionBreakdown.push(`${data.overdue} overdue`);
          if (data.neverTested > 0) attentionBreakdown.push(`${data.neverTested} never tested`);
          if (data.belowTarget > 0) attentionBreakdown.push(`${data.belowTarget} below target`);
          const attentionDetail = attentionBreakdown.length > 0 ? ` (${attentionBreakdown.join(", ")})` : "";

          return `
            <div style="margin-bottom:24px;border:1px solid #e5e7eb;border-radius:20px;overflow:hidden;background:#ffffff;box-shadow:0 8px 24px rgba(17,24,39,0.06);">
              <div style="background:#111827;color:#f9fafb;padding:14px 18px;">
                <h3 style="margin:0;font-size:15px;font-weight:700;letter-spacing:0.01em;">${data.name}</h3>
              </div>
              <div style="padding:18px;">
                <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:14px;">
                  <tr>
                    <td style="padding:6px 8px;color:#15803d;">✅ Healthy</td>
                    <td style="padding:6px 8px;text-align:right;font-weight:600;color:#111827;">${data.healthy}</td>
                    <td style="padding:6px 8px;color:#c2410c;">⏰ Due Soon</td>
                    <td style="padding:6px 8px;text-align:right;font-weight:600;color:#111827;">${data.dueSoon}</td>
                  </tr>
                  <tr>
                    <td style="padding:6px 8px;color:#b91c1c;">⚠️ Attention Required</td>
                    <td style="padding:6px 8px;text-align:right;font-weight:600;color:#111827;">${data.attentionRequired}</td>
                    <td colspan="2" style="padding:6px 8px;font-size:11px;color:#6b7280;font-style:italic;">${attentionDetail}</td>
                  </tr>
                </table>
                ${metricsRow.length > 0 ? `
                  <div style="background:#eff6ff;padding:10px 12px;border-radius:12px;font-size:12px;color:#1d4ed8;margin-bottom:14px;">
                    📊 ${metricsRow.join(" · ")} <span style="color:#6b7280;font-style:italic;">(past 90 days, since ${pastMonthDate})</span>
                  </div>
                ` : `
                  <div style="background:#fef3c7;padding:10px 12px;border-radius:12px;font-size:12px;color:#92400e;margin-bottom:14px;">
                    📊 No survey data in the past 90 days (since ${pastMonthDate})
                  </div>
                `}
                ${aiInsight ? `
                  <div style="margin-top:14px;">
                    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#4b5563;margin-bottom:8px;">DASH AI insight</div>
                    <div style="${DASH_BUBBLE_STYLE}">
                      ${formatInsightHtml(aiInsight)}
                    </div>
                  </div>
                ` : ""}
              </div>
            </div>
          `;
        }).join("");

      // Overall totals
      const totals = Object.values(chapterSummaries).reduce(
        (acc, d) => ({
          healthy: acc.healthy + d.healthy,
          attentionRequired: acc.attentionRequired + d.attentionRequired,
          dueSoon: acc.dueSoon + d.dueSoon,
        }),
        { healthy: 0, attentionRequired: 0, dueSoon: 0 }
      );

      return `
        <div style="font-family:Arial,sans-serif;max-width:760px;margin:0 auto;background:#ffffff;color:#111827;">
          <h2 style="color:#111827;margin-bottom:8px;">📊 Monthly Pulse Check Summary — ${currentMonth}</h2>
          <p style="margin:0 0 10px 0;">Dear ${memberName},</p>
          <p style="margin:0 0 18px 0;line-height:1.7;color:#374151;">Here is your monthly pulse check summary with DASH AI insights for each chapter. Project statuses (Healthy, Attention Required, Due Soon) are aligned with the Pulse Check dashboard. Metric values (SUS, CSAT, CSAT Index) in the AI insights are based on surveys conducted in the past 90 days (since ${pastMonthDate}).</p>
          
          <div style="background:#f9fafb;padding:18px;border-radius:20px;margin:20px 0;border:1px solid #e5e7eb;">
            <h3 style="margin:0 0 12px 0;color:#111827;">Overall Summary</h3>
            <table style="width:100%;border-collapse:collapse;font-size:14px;background:white;border-radius:12px;overflow:hidden;">
              <tr>
                <td style="padding:10px 12px;color:#15803d;border-bottom:1px solid #e5e7eb;">✅ Healthy</td>
                <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb;"><strong>${totals.healthy}</strong></td>
                <td style="padding:10px 12px;color:#c2410c;border-bottom:1px solid #e5e7eb;">⏰ Due Soon</td>
                <td style="padding:10px 12px;text-align:right;border-bottom:1px solid #e5e7eb;"><strong>${totals.dueSoon}</strong></td>
              </tr>
              <tr>
                <td style="padding:10px 12px;color:#b91c1c;">⚠️ Attention Required</td>
                <td style="padding:10px 12px;text-align:right;"><strong>${totals.attentionRequired}</strong></td>
                <td colspan="2"></td>
              </tr>
            </table>
          </div>

          <h3 style="color:#111827;margin-top:24px;">Chapter Summaries</h3>
          ${chapterSections}
          
          <p style="color:#6b7280;font-size:12px;margin-top:30px;border-top:1px solid #e5e7eb;padding-top:16px;line-height:1.6;">
            This is an automated monthly summary from the DI & UX DASH Team. DASH AI insights are generated for guidance purposes only.
          </p>
        </div>
      `;
    };

    // Fetch UXSC members
    const { data: nominalMembers, error: membersError } = await supabase
      .from("nominal_roll")
      .select("id, name, email_address, chapter")
      .eq("uxsc", true)
      .eq("is_archived", false);

    if (membersError) throw membersError;

    // Cross-reference with profiles to get verified work emails
    const { data: profiles } = await supabase
      .from("profiles")
      .select("work_email, email_verified")
      .eq("email_verified", true)
      .not("work_email", "is", null);

    const uxscMembers = (nominalMembers || [])
      .map((m: any) => {
        const profileMatch = (profiles || []).find(
          (p: any) => p.work_email?.toLowerCase() === m.email_address?.toLowerCase()
        );
        const email = profileMatch ? profileMatch.work_email : m.email_address;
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

    let allRecipients: Array<{ name: string; email_address: string }>;
    if (overrideRecipients.length > 0) {
      // Manual selection: use only the caller-supplied list
      allRecipients = overrideRecipients
        .filter((e: string) => e && e.includes("@"))
        .map((e: string) => {
          const match = uxscMembers.find((m: any) => m.email_address?.toLowerCase() === e.toLowerCase());
          return match || { name: e.split("@")[0], email_address: e };
        });
      console.log(`Overriding recipients with manual selection (${allRecipients.length})`);
    } else {
      const recipients = [...uxscMembers];
      const additionalRecipients = additionalEmails
        .filter((e: string) => e && e.includes("@"))
        .map((e: string) => ({ name: e.split("@")[0], email_address: e }));
      allRecipients = [...recipients, ...additionalRecipients];
    }

    if (allRecipients.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: "No recipients found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Total recipients: ${allRecipients.length}`);

    const previewHtml = buildEmailHtml(allRecipients[0]?.name || "Team Member");
    const allRecipientEmails = allRecipients.map((r: any) => r.email_address).filter(Boolean);
    const recipientDetails = allRecipients
      .filter((r: any) => r.email_address)
      .map((r: any) => ({ name: r.name || "", email: r.email_address }));

    // If preview mode, return content without sending
    if (isPreview) {
      return new Response(
        JSON.stringify({
          preview: true,
          email_content: previewHtml,
          recipient_list: allRecipientEmails,
          recipient_details: recipientDetails,
          recipients_count: allRecipientEmails.length,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailsSent: string[] = [];
    const failures: { email: string; error: string }[] = [];
    let sampleEmailHtml = "";
    const emailSubject = `[Monthly Summary] Pulse Check & AI Insights — ${currentDate}`;

    const sendToOne = async (recipient: any) => {
      if (!recipient.email_address) return;
      try {
        const emailHtml = editedContent || buildEmailHtml(recipient.name);
        if (!sampleEmailHtml) sampleEmailHtml = emailHtml;
        const { error } = await resend.emails.send({
          from: "DI & UX DASH Team <noreply@diux-dash.com>",
          to: [recipient.email_address],
          subject: emailSubject,
          html: emailHtml,
        });
        if (error) {
          console.error(`Failed: ${recipient.email_address}`, error);
          failures.push({ email: recipient.email_address, error: JSON.stringify(error) });
        } else {
          emailsSent.push(recipient.email_address);
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        failures.push({ email: recipient.email_address, error: msg });
      }
    };

    if (sendMode === "group_all") {
      const allEmails = allRecipients.map((r: any) => r.email_address).filter(Boolean);
      try {
        const emailHtml = editedContent || buildEmailHtml("Team");
        sampleEmailHtml = emailHtml;
        const { error } = await resend.emails.send({
          from: "DI & UX DASH Team <noreply@diux-dash.com>",
          to: allEmails,
          subject: emailSubject,
          html: emailHtml,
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
    } else if (sendMode === "custom" && groupedEmailsList.length > 0) {
      const groupedSet = new Set(groupedEmailsList.map((e: string) => e.toLowerCase()));
      const groupedRecipients = allRecipients.filter((r: any) => groupedSet.has(r.email_address?.toLowerCase()));
      const individualRecipients = allRecipients.filter((r: any) => !groupedSet.has(r.email_address?.toLowerCase()));

      if (groupedRecipients.length > 0) {
        const groupEmails = groupedRecipients.map((r: any) => r.email_address).filter(Boolean);
        try {
          const emailHtml = editedContent || buildEmailHtml("Team");
          sampleEmailHtml = emailHtml;
          const { error } = await resend.emails.send({
            from: "DI & UX DASH Team <noreply@diux-dash.com>",
            to: groupEmails,
            subject: emailSubject,
            html: emailHtml,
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
      for (const recipient of individualRecipients) {
        await sendToOne(recipient);
      }
    } else {
      for (const recipient of allRecipients) {
        await sendToOne(recipient);
      }
    }

    console.log(`Sent: ${emailsSent.length}, Failed: ${failures.length}`);

    return new Response(
      JSON.stringify({
        success: emailsSent.length > 0,
        message: `Sent monthly AI summary to ${emailsSent.length} recipient(s)`,
        recipients_count: emailsSent.length,
        recipient_list: emailsSent,
        email_content: sampleEmailHtml,
        emailsSent,
        failures,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-monthly-pulse-summary:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
