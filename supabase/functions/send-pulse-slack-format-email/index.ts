// Sends the same content structure as send-weekly-slack-update, but as an HTML email.
// Mirrors compute logic exactly so message parity is preserved.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

const FREQ: Record<string, { prototype: number | null; system: number | null }> = {
  "Strategic (Design Innovation)": { prototype: null, system: null },
  "High (Dedicated UX Support)": { prototype: 2, system: 12 },
  "Medium (Design Management)": { prototype: 2, system: 12 },
  "Low (User Interface QA)": { prototype: 6, system: 12 },
  "Very Low (Ad-hoc Support)": { prototype: null, system: 12 },
};

const SUS_THRESHOLD = 68;
const CSAT_THRESHOLD = 75;
const HIDDEN_CHAPTERS = new Set(["benchmarks", "productstrategy"]);
const EXCLUDED_CHAPTER_NAMES = ["Product Strategy", "Chapter 123", "Benchmarks"];

function addMonths(d: Date, n: number) { const r = new Date(d); r.setUTCMonth(r.getUTCMonth() + n); return r; }
function daysBetween(a: Date, b: Date) { return Math.floor((a.getTime() - b.getTime()) / 86400000); }
function fyStart(d: Date): Date { const y = d.getUTCFullYear(); const fy = d.getUTCMonth() >= 3 ? y : y - 1; return new Date(Date.UTC(fy, 3, 1)); }

type ProjectRow = {
  id: string; name: string; chapter_id: string | null;
  support_modality: string[] | null; is_archived: boolean | null; project_status: string | null;
  pulse_below_target_remarks: string | null; pulse_hold_reason: string | null; pulse_hold_date: string | null;
};

type Status = "compliant" | "upcoming" | "overdue" | "never_tested" | "na";

function computeStatus(lastTested: Date | null, modalities: string[], testType: "prototype" | "system", asOf: Date): Status {
  const freqs = modalities.map((m) => FREQ[m]?.[testType]).filter((f): f is number => f !== null && f !== undefined);
  if (freqs.length === 0) return "na";
  const strict = Math.min(...freqs);
  if (!lastTested) return "never_tested";
  const due = addMonths(lastTested, strict);
  const d = daysBetween(due, asOf);
  if (d < 0) return "overdue";
  if (d <= 30) return "upcoming";
  return "compliant";
}

function isMetricCompliant(sus: number | null, csat: number | null): boolean {
  if (sus === null && csat === null) return false;
  if (sus !== null && sus < SUS_THRESHOLD) return false;
  if (csat !== null && csat < CSAT_THRESHOLD) return false;
  return true;
}

type ProjectBreakdown = { overdue: string[]; neverTested: string[]; belowTarget: string[]; dueSoon: string[]; topHealthy: string[]; };

type ChapterStat = {
  name: string; totalReqs: number; compliant: number; dueSoon: number;
  overdue: number; neverTested: number; belowTarget: number; withoutRemarks: number;
  compliancePct: number; prevCompliancePct: number;
  sysSus: number | null; sysCsat: number | null; protoSus: number | null; protoCsat: number | null;
  prevSysSus: number | null; prevSysCsat: number | null; prevProtoSus: number | null; prevProtoCsat: number | null;
  newlyHealthy: string[]; projects: ProjectBreakdown; belowRemarks: string[]; holdRemarks: string[];
  overdueProjects: number; neverTestedProjects: number; belowTargetProjects: number;
  overdueRemarks: string[]; neverTestedRemarks: string[];
};

async function aiInsight(c: ChapterStat): Promise<string> {
  const fmtList = (arr: string[], max = 6) =>
    arr.length === 0 ? "none" : arr.slice(0, max).map((n) => {
      const i = n.indexOf(" (");
      return i > 0 ? `**${n.slice(0, i)}**${n.slice(i)}` : `**${n}**`;
    }).join(", ") + (arr.length > max ? `, +${arr.length - max} more` : "");
  const prompt = `You are DASH AI for a UX testing platform. Write a chapter pulse-check analysis in British English. Use exactly these three sections, each separated by a blank line. Start each section with a bolded label (use **double asterisks** for bold). Do NOT mention compliance percentages.

**Current Performance:** 2–3 hyphen bullets giving a brief qualitative summary and analysis of overall performance and trends. Do NOT cite individual SUS/CSAT numbers or per-project scores — describe direction (improving/steady/declining), general health vs benchmarks, and notable patterns only.

**Risks and Blockers:** Focus on (a) active projects testing infrequently or not tested at all (grounded in the verbatim remarks provided) and (b) test rounds consistently below targets (SUS < 68 or CSAT < 75%). Group under subheaders. Each subheader is on its own line as underlined text (wrap in double underscores), with NO leading hyphen or bullet. Under each subheader, write ONE hyphen bullet containing a short summary (1–3 sentences) — every line of content under a subheader must be a bullet. Summarise how many projects fall in the group, common themes drawn from the remarks (for overdue/never tested), or the general pattern of underperformance (for below target). You MAY name a couple of representative projects inline within the bullet, but do not enumerate every project. Use only these subheaders when applicable, and use them verbatim (do not rename):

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

**Recommended Follow-up Actions:** Same subheader style — underlined labels on their own line, no bullet marker, hyphen bullets underneath. Use only these subheaders when applicable:

__For Projects Below Target:__
- Action tied to the specific project

__For Overdue Projects:__
- Action tied to the specific project (reference remark if it explains the delay)

__For Never Tested Projects:__
- Action tied to the specific project

Skip on-hold and due-soon projects. Do not fabricate reasons or impacts — recommend actions grounded only in the data and remarks provided.

Rules: no greetings, no preamble, no extra sections. Keep each bullet to one line. Every chapter's output MUST follow this exact subheader structure so formatting is identical across chapters.

CRITICAL DATA ACCURACY RULES — these override everything else:
- Every number you state MUST be copied verbatim from the AUTHORITATIVE COUNTS below. Never compute, estimate, round, infer or re-derive a count yourself.
- When stating how many projects are overdue, never tested, or below target, use EXACTLY the PROJECT COUNTS below (never the indicator-level totals). If a project count is 0, omit that subheader entirely.
- Always phrase these as "projects" (e.g. "9 projects are below target"). Never report indicator counts as project counts.
- Each project in the lists is annotated with the test type(s) affected, e.g. "SD Portal (system testing)". Always state which test type (system testing or prototype testing) is overdue, never tested or below target — never imply the whole project unless both types are listed.
- Never-tested projects annotated with "; baseline testing conducted" HAVE completed baseline testing — state that they have done baseline testing but have not yet conducted prototype/system testing.
- For every overdue, never-tested and below-target project that has a remark supplied below, you MUST include the user's stated reason in your summary, phrased naturally.
- Only name projects that appear verbatim in the project lists below. Never invent or rename a project.
- Do not state any figure that is not present in the data below.

AUTHORITATIVE COUNTS (use these exact numbers):
Chapter: ${c.name}
PROJECT COUNTS — ALWAYS use these when saying "projects" (these are counts of distinct projects, NOT test indicators):
Projects overdue: ${c.overdueProjects} | Projects never tested: ${c.neverTestedProjects} | Projects below target: ${c.belowTargetProjects}
(Indicator-level totals, for internal reference only — NEVER quote these as project counts: overdue ${c.overdue}, never tested ${c.neverTested}, below target ${c.belowTarget}, healthy ${c.compliant}, due soon ${c.dueSoon})
Newly healthy this month: ${fmtList(c.newlyHealthy)}
System SUS: ${c.sysSus !== null ? c.sysSus.toFixed(1) : "n/a"} (prev ${c.prevSysSus !== null ? c.prevSysSus.toFixed(1) : "n/a"}) | System CSAT: ${c.sysCsat !== null ? c.sysCsat.toFixed(1) + "%" : "n/a"} (prev ${c.prevSysCsat !== null ? c.prevSysCsat.toFixed(1) + "%" : "n/a"})
Prototype SUS: ${c.protoSus !== null ? c.protoSus.toFixed(1) : "n/a"} (prev ${c.prevProtoSus !== null ? c.prevProtoSus.toFixed(1) : "n/a"}) | Prototype CSAT: ${c.protoCsat !== null ? c.protoCsat.toFixed(1) + "%" : "n/a"} (prev ${c.prevProtoCsat !== null ? c.prevProtoCsat.toFixed(1) + "%" : "n/a"})

Projects — Overdue: ${fmtList(c.projects.overdue, 100)}
Projects — Never tested: ${fmtList(c.projects.neverTested, 100)}
Projects — Below target: ${fmtList(c.projects.belowTarget, 100)}
Projects — Due soon: ${fmtList(c.projects.dueSoon, 100)}
Projects — Healthy examples: ${fmtList(c.projects.topHealthy, 6)}

Overdue remarks (verbatim reasons given by users — you MUST state these reasons for the overdue projects):
${c.overdueRemarks.length ? c.overdueRemarks.map((r) => `- ${r}`).join("\n") : "- none"}

Never-tested remarks (verbatim reasons given by users — you MUST state these reasons for the never-tested projects):
${c.neverTestedRemarks.length ? c.neverTestedRemarks.map((r) => `- ${r}`).join("\n") : "- none"}

Below-target remarks (verbatim):
${c.belowRemarks.length ? c.belowRemarks.map((r) => `- ${r}`).join("\n") : "- none"}

On-hold remarks (verbatim, treat these as paused — do NOT recommend re-testing):
${c.holdRemarks.length ? c.holdRemarks.map((r) => `- ${r}`).join("\n") : "- none"}`;

  try {
    const r = await fetch(AI_GATEWAY, {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "google/gemini-2.5-flash", temperature: 0, top_p: 0, messages: [{ role: "user", content: prompt }] }),
    });
    if (!r.ok) return "_AI insight unavailable._";
    const j = await r.json();
    return j.choices?.[0]?.message?.content?.trim() || "_AI insight unavailable._";
  } catch { return "_AI insight unavailable._"; }
}

// Convert simple markdown-ish (**bold**, - bullets, _italic_) to safe HTML.
function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function mdToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inList = false;
  const inline = (t: string) =>
    esc(t)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<strong>$1</strong>")
      .replace(/__(.+?)__/g, '<u style="text-decoration:underline;">$1</u>')
      .replace(/(^|[^_])_([^_]+?)_(?!_)/g, "$1<em>$2</em>");
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\s*-\s+/.test(line)) {
      if (!inList) { out.push('<ul style="margin:6px 0 10px 20px;padding:0;">'); inList = true; }
      out.push(`<li style="margin:2px 0;">${inline(line.replace(/^\s*-\s+/, ""))}</li>`);
    } else {
      if (inList) { out.push("</ul>"); inList = false; }
      if (line.trim() === "") out.push("");
      else out.push(`<p style="margin:6px 0;">${inline(line)}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}

async function fetchRecipients(supabase: any) {
  const { data: nominalMembers } = await supabase
    .from("nominal_roll").select("id, name, email_address, chapter")
    .eq("uxsc", true).eq("is_archived", false);
  const { data: profiles } = await supabase
    .from("profiles").select("work_email, email_verified")
    .eq("email_verified", true).not("work_email", "is", null);
  const members = (nominalMembers || []).map((m: any) => {
    const pe = (profiles || []).find((p: any) => p.work_email?.toLowerCase() === m.email_address?.toLowerCase());
    return { ...m, email_address: pe ? pe.work_email : m.email_address };
  }).filter((m: any) => m.email_address);

  const { data: superadminRoles } = await supabase.from("user_roles").select("user_id").eq("role", "superadmin");
  if (superadminRoles?.length) {
    const ids = superadminRoles.map((r: any) => r.user_id);
    const { data: sap } = await supabase.from("profiles").select("id, display_name, work_email, email").in("id", ids);
    for (const sa of sap || []) {
      const email = sa.work_email || sa.email;
      if (email && !members.some((m: any) => m.email_address?.toLowerCase() === email.toLowerCase())) {
        members.push({ name: sa.display_name || email, email_address: email, chapter: "UXSC" });
      }
    }
  }
  return members;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) throw new Error("RESEND_API_KEY not configured");
    const resend = new Resend(resendKey);
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const body = await req.json().catch(() => ({}));
    const { preview, edited_content, send_mode, grouped_emails, additional_emails, override_recipients } = body as any;
    const isPreview = preview === true;

    // ---- Fetch projects + surveys + metrics (mirrors send-weekly-slack-update)
    const { data: projects, error: pErr } = await supabase
      .from("projects")
      .select("id, name, chapter_id, support_modality, is_archived, project_status, pulse_below_target_remarks, pulse_hold_reason, pulse_hold_date")
      .eq("project_status", "active").neq("chapter_id", "benchmarks");
    if (pErr) throw pErr;
    const active = (projects as ProjectRow[]).filter((p) => p.chapter_id && !HIDDEN_CHAPTERS.has(p.chapter_id));

    const { data: surveys, error: sErr } = await supabase
      .from("surveys").select("id, project_id, start_date, testing_type").in("testing_type", ["prototype", "system"]);
    if (sErr) throw sErr;

    // Baseline surveys — projects with baseline testing done
    const { data: baselineSurveys } = await supabase
      .from("surveys").select("project_id").eq("testing_type", "baseline");
    const baselineProjectIds = new Set<string>((baselineSurveys || []).map((b: any) => b.project_id).filter(Boolean));


    const { data: surveyMetrics, error: mErr } = await supabase
      .from("survey_metrics").select('survey_id, testing_type, "SUS", "Projected SUS", csat, response_count');
    if (mErr) throw mErr;

    const metricsBySurvey = new Map<string, { sus: number | null; projectedSus: number | null; csat: number | null; users: number }>();
    for (const m of surveyMetrics || []) {
      metricsBySurvey.set(m.survey_id, {
        sus: m["SUS"] == null ? null : Number(m["SUS"]),
        projectedSus: m["Projected SUS"] == null ? null : Number(m["Projected SUS"]),
        csat: m.csat == null ? null : Number(m.csat),
        users: Number(m.response_count) || 0,
      });
    }

    const now = new Date();
    const oneMonthAgo = addMonths(now, -1);
    const fyStartDate = fyStart(now);
    const prevFyStartDate = fyStart(oneMonthAgo);
    type LatestMap = Map<string, { date: Date; surveyId: string }>;
    const latestNow: Record<"prototype" | "system", LatestMap> = { prototype: new Map(), system: new Map() };
    const latestPrev: Record<"prototype" | "system", LatestMap> = { prototype: new Map(), system: new Map() };
    type SessList = Map<string, { date: Date; surveyId: string }[]>;
    const allWithResp: Record<"prototype" | "system", SessList> = { prototype: new Map(), system: new Map() };

    for (const s of surveys || []) {
      if (!s.project_id || !s.start_date) continue;
      const tt = s.testing_type as "prototype" | "system";
      if (tt !== "prototype" && tt !== "system") continue;
      const d = new Date(s.start_date);
      const cur = latestNow[tt].get(s.project_id);
      if (!cur || d > cur.date) latestNow[tt].set(s.project_id, { date: d, surveyId: s.id });
      if (d <= oneMonthAgo) {
        const cp = latestPrev[tt].get(s.project_id);
        if (!cp || d > cp.date) latestPrev[tt].set(s.project_id, { date: d, surveyId: s.id });
      }
      const m = metricsBySurvey.get(s.id);
      if (m && m.users > 0) {
        const arr = allWithResp[tt].get(s.project_id) || [];
        arr.push({ date: d, surveyId: s.id });
        allWithResp[tt].set(s.project_id, arr);
      }
    }
    for (const tt of ["prototype", "system"] as const)
      for (const arr of allWithResp[tt].values()) arr.sort((a, b) => b.date.getTime() - a.date.getTime());

    const { data: chaptersData } = await supabase.from("chapters").select("id, name");
    const chapterNameById = new Map<string, string>();
    for (const c of chaptersData || []) chapterNameById.set(c.id, c.name);

    const byChapter = new Map<string, ProjectRow[]>();
    for (const p of active) {
      const arr = byChapter.get(p.chapter_id!) || [];
      arr.push(p); byChapter.set(p.chapter_id!, arr);
    }

    const chapterStats: ChapterStat[] = [];
    let totReqsAll = 0, compAll = 0, dueAll = 0, overAll = 0, neverAll = 0, belowAll = 0, withoutRemarksAll = 0;
    let totReqsAllPrev = 0, compAllPrev = 0;
    let sysSusNumAll = 0, sysCsatNumAll = 0, sysUsersAll = 0;
    let protoSusNumAll = 0, protoCsatNumAll = 0, protoUsersAll = 0;
    let prevSysSusNumAll = 0, prevSysCsatNumAll = 0, prevSysUsersAll = 0;
    let prevProtoSusNumAll = 0, prevProtoCsatNumAll = 0, prevProtoUsersAll = 0;

    for (const [chId, plist] of byChapter) {
      const chName = chapterNameById.get(chId) || chId;
      if (EXCLUDED_CHAPTER_NAMES.some((n) => n.toLowerCase() === chName.toLowerCase())) continue;

      let totalReqs = 0, compliant = 0, dueSoon = 0, overdue = 0, neverTested = 0, belowTarget = 0, withoutRemarks = 0;
      let totalReqsPrev = 0, compliantPrev = 0;
      let sysSusN = 0, sysCsatN = 0, sysU = 0;
      let proSusN = 0, proCsatN = 0, proU = 0;
      let prevSysSusN = 0, prevSysCsatN = 0, prevSysU = 0;
      let prevProSusN = 0, prevProCsatN = 0, prevProU = 0;
      const pOverdue = new Map<string, Set<string>>(), pNever = new Map<string, Set<string>>(), pBelow = new Map<string, Set<string>>();
      const pDue = new Set<string>(), pHealthy = new Set<string>();
      const addPT = (m: Map<string, Set<string>>, n: string, t: string) => { const set = m.get(n) || new Set<string>(); set.add(t); m.set(n, set); };
      const idByName = new Map<string, string>();
      const pPrevHealthy = new Set<string>();
      const belowRemarksArr: string[] = [];
      const holdRemarksArr: string[] = [];
      const belowRemarkKeysByProject = new Map<string, Set<string>>();
      const holdReasonKeysByProject = new Map<string, Set<string>>();
      const belowRemarkTextByProject = new Map<string, Map<string, string>>();
      const holdReasonTextByProject = new Map<string, Map<string, string>>();

      for (const p of plist) {
        const belowKeys = new Set<string>();
        const holdKeys = new Set<string>();
        const belowText = new Map<string, string>();
        const holdText = new Map<string, string>();
        idByName.set(p.name, p.id);
        if (p.pulse_below_target_remarks) {
          try {
            const parsed = JSON.parse(p.pulse_below_target_remarks) as Record<string, { remark?: string; by?: string }>;
            for (const [k, v] of Object.entries(parsed)) {
              if (!v?.remark) continue;
              const tt = k.startsWith("system") ? "system" : k.startsWith("prototype") ? "prototype" : k;
              belowKeys.add(tt);
              belowText.set(tt, v.remark);
              belowRemarksArr.push(`**${p.name}** (${tt}): ${v.remark}`);
            }
          } catch { /* ignore */ }
        }
        if (p.pulse_hold_reason) {
          try {
            const parsed = JSON.parse(p.pulse_hold_reason) as Record<string, { reason?: string; by?: string; date?: string }>;
            for (const [k, v] of Object.entries(parsed)) {
              if (!v?.reason) continue;
              const tt = k.startsWith("system") ? "system" : k.startsWith("prototype") ? "prototype" : k;
              holdKeys.add(tt);
              holdText.set(tt, v.reason);
              holdRemarksArr.push(`**${p.name}** (${tt}): ${v.reason}`);
            }
          } catch { /* ignore */ }
        }
        belowRemarkKeysByProject.set(p.id, belowKeys);
        holdReasonKeysByProject.set(p.id, holdKeys);
        belowRemarkTextByProject.set(p.id, belowText);
        holdReasonTextByProject.set(p.id, holdText);
      }

      for (const p of plist) {
        const mods = p.support_modality || [];
        if (mods.length === 0) continue;
        for (const tt of ["prototype", "system"] as const) {
          const freqs = mods.map((mm) => FREQ[mm]?.[tt]).filter((f): f is number => f !== null && f !== undefined);
          if (freqs.length === 0) continue;
          const windowMonths = Math.min(...freqs);
          const sessions = allWithResp[tt].get(p.id) || [];
          const latestWithResp = sessions[0] || null;
          const latestAny = latestNow[tt].get(p.id) || null;
          const timingDate = latestWithResp ? (latestAny?.date ?? latestWithResp.date) : null;
          const status = computeStatus(timingDate, mods, tt, now);
          if (status === "na") continue;

          type Entry = { sus: number | null; csat: number | null; users: number; date: Date | null };
          const entries: Entry[] = [];
          if ((status === "compliant" || status === "upcoming") && sessions.length > 0) {
            const windowStart = addMonths(now, -windowMonths);
            let inWin = sessions.filter((s) => s.date >= windowStart);
            if (inWin.length === 0) inWin = [sessions[0]];
            for (const s of inWin) {
              const mm = metricsBySurvey.get(s.surveyId);
              entries.push({
                sus: mm ? (tt === "prototype" ? mm.projectedSus : mm.sus) : null,
                csat: mm?.csat ?? null, users: mm?.users || 0, date: s.date,
              });
            }
          } else {
            const mm = latestWithResp ? metricsBySurvey.get(latestWithResp.surveyId) : null;
            entries.push({
              sus: mm ? (tt === "prototype" ? mm.projectedSus : mm.sus) : null,
              csat: mm?.csat ?? null, users: mm?.users || 0, date: latestWithResp?.date ?? null,
            });
          }

          for (const e of entries) {
            totalReqs++;
            if (e.users > 0 && e.date && e.date >= fyStartDate) {
              if (tt === "system") {
                if (e.sus !== null) sysSusN += e.sus * e.users;
                if (e.csat !== null) sysCsatN += e.csat * e.users;
                sysU += e.users;
              } else {
                if (e.sus !== null) proSusN += e.sus * e.users;
                if (e.csat !== null) proCsatN += e.csat * e.users;
                proU += e.users;
              }
            }
            const metricOk = isMetricCompliant(e.sus, e.csat);
            const belowKeys = belowRemarkKeysByProject.get(p.id) || new Set<string>();
            const holdKeys = holdReasonKeysByProject.get(p.id) || new Set<string>();
            if (status === "overdue") { overdue++; addPT(pOverdue, p.name, tt); if (!holdKeys.has(tt)) withoutRemarks++; }
            else if (status === "never_tested") { neverTested++; addPT(pNever, p.name, tt); if (!holdKeys.has(tt)) withoutRemarks++; }
            else if (!metricOk) { belowTarget++; addPT(pBelow, p.name, tt); if (!belowKeys.has(tt)) withoutRemarks++; }
            else if (status === "upcoming") { dueSoon++; pDue.add(p.name); }
            else { compliant++; pHealthy.add(p.name); }
          }

          const prev = latestPrev[tt].get(p.id);
          const prevStatus = computeStatus(prev?.date || null, mods, tt, oneMonthAgo);
          if (prevStatus !== "na") {
            totalReqsPrev++;
            const pm = prev ? metricsBySurvey.get(prev.surveyId) : null;
            const pSus = pm ? (tt === "prototype" ? pm.projectedSus : pm.sus) : null;
            const pCsat = pm?.csat ?? null;
            const pUsers = pm?.users || 0;
            if (pUsers > 0 && prev && prev.date >= prevFyStartDate) {
              if (tt === "system") {
                if (pSus !== null) prevSysSusN += pSus * pUsers;
                if (pCsat !== null) prevSysCsatN += pCsat * pUsers;
                prevSysU += pUsers;
              } else {
                if (pSus !== null) prevProSusN += pSus * pUsers;
                if (pCsat !== null) prevProCsatN += pCsat * pUsers;
                prevProU += pUsers;
              }
            }
            const prevHealthy = (prevStatus === "compliant" || prevStatus === "upcoming") && isMetricCompliant(pSus, pCsat);
            if (prevHealthy) { compliantPrev++; pPrevHealthy.add(p.name); }
          }
        }
      }

      const pct = totalReqs ? (compliant / totalReqs) * 100 : 0;
      const prevPct = totalReqsPrev ? (compliantPrev / totalReqsPrev) * 100 : 0;
      const newlyHealthy = [...pHealthy].filter((n) => !pPrevHealthy.has(n)).sort();

      const annotate = (m: Map<string, Set<string>>) =>
        [...m.entries()].map(([n, ts]) => `${n} (${[...ts].sort().map((t) => `${t} testing`).join(" & ")})`).sort();
      const annotateNever = (m: Map<string, Set<string>>) =>
        [...m.entries()].map(([n, ts]) => {
          const pid = idByName.get(n);
          const base = pid && baselineProjectIds.has(pid) ? "; baseline testing conducted" : "";
          return `${n} (${[...ts].sort().map((t) => `${t} testing`).join(" & ")}${base})`;
        }).sort();
      const remarksFrom = (m: Map<string, Set<string>>, texts: Map<string, Map<string, string>>) => {
        const out: string[] = [];
        for (const [n, ts] of m.entries()) {
          const pid = idByName.get(n);
          if (!pid) continue;
          const tmap = texts.get(pid);
          if (!tmap) continue;
          for (const t of [...ts].sort()) {
            const txt = tmap.get(t);
            if (txt) out.push(`**${n}** (${t} testing): ${txt}`);
          }
        }
        return out.sort();
      };
      const overdueRemarksArr = remarksFrom(pOverdue, holdReasonTextByProject);
      const neverTestedRemarksArr = remarksFrom(pNever, holdReasonTextByProject);
      const belowRemarksFiltered = remarksFrom(pBelow, belowRemarkTextByProject);

      chapterStats.push({
        name: chName, totalReqs, compliant, dueSoon, overdue, neverTested, belowTarget, withoutRemarks,
        compliancePct: pct, prevCompliancePct: prevPct,
        sysSus: sysU ? sysSusN / sysU : null, sysCsat: sysU ? sysCsatN / sysU : null,
        protoSus: proU ? proSusN / proU : null, protoCsat: proU ? proCsatN / proU : null,
        prevSysSus: prevSysU ? prevSysSusN / prevSysU : null, prevSysCsat: prevSysU ? prevSysCsatN / prevSysU : null,
        prevProtoSus: prevProU ? prevProSusN / prevProU : null, prevProtoCsat: prevProU ? prevProCsatN / prevProU : null,
        newlyHealthy,
        projects: {
          overdue: annotate(pOverdue), neverTested: annotateNever(pNever),
          belowTarget: annotate(pBelow), dueSoon: [...pDue].sort(), topHealthy: [...pHealthy].sort(),
        },
        belowRemarks: belowRemarksFiltered, holdRemarks: holdRemarksArr,
        overdueProjects: pOverdue.size, neverTestedProjects: pNever.size, belowTargetProjects: pBelow.size,
        overdueRemarks: overdueRemarksArr, neverTestedRemarks: neverTestedRemarksArr,
      });

      totReqsAll += totalReqs; compAll += compliant; dueAll += dueSoon;
      overAll += overdue; neverAll += neverTested; belowAll += belowTarget; withoutRemarksAll += withoutRemarks;
      totReqsAllPrev += totalReqsPrev; compAllPrev += compliantPrev;
      sysSusNumAll += sysSusN; sysCsatNumAll += sysCsatN; sysUsersAll += sysU;
      protoSusNumAll += proSusN; protoCsatNumAll += proCsatN; protoUsersAll += proU;
      prevSysSusNumAll += prevSysSusN; prevSysCsatNumAll += prevSysCsatN; prevSysUsersAll += prevSysU;
      prevProtoSusNumAll += prevProSusN; prevProtoCsatNumAll += prevProCsatN; prevProtoUsersAll += prevProU;
    }

    const overallSysSus = sysUsersAll ? sysSusNumAll / sysUsersAll : null;
    const overallSysCsat = sysUsersAll ? sysCsatNumAll / sysUsersAll : null;
    const overallProtoSus = protoUsersAll ? protoSusNumAll / protoUsersAll : null;
    const overallProtoCsat = protoUsersAll ? protoCsatNumAll / protoUsersAll : null;
    const overallPrevSysSus = prevSysUsersAll ? prevSysSusNumAll / prevSysUsersAll : null;
    const overallPrevSysCsat = prevSysUsersAll ? prevSysCsatNumAll / prevSysUsersAll : null;
    const overallPrevProtoSus = prevProtoUsersAll ? prevProtoSusNumAll / prevProtoUsersAll : null;
    const overallPrevProtoCsat = prevProtoUsersAll ? prevProtoCsatNumAll / prevProtoUsersAll : null;

    const sortedChapterStats = [...chapterStats].sort((a, b) => b.compliancePct - a.compliancePct);
    const insights = await Promise.all(sortedChapterStats.map((c) => aiInsight(c)));

    const fyLabel = (() => {
      const sg = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Singapore", year: "numeric", month: "numeric" }).formatToParts(now);
      const y = parseInt(sg.find((p) => p.type === "year")!.value, 10);
      const m = parseInt(sg.find((p) => p.type === "month")!.value, 10) - 1;
      const fy = m >= 3 ? y : y - 1;
      const monthAbbr = now.toLocaleDateString("en-GB", { month: "short", timeZone: "Asia/Singapore" });
      return `${monthAbbr} FY${fy}`;
    })();
    const fmtNum = (v: number | null, suffix = "") => v !== null ? `${v.toFixed(1)}${suffix}` : "n/a";
    const fmtDelta = (curr: number | null, prev: number | null, suffix = "") => {
      if (curr === null || prev === null) return "";
      const d = curr - prev;
      const sign = d >= 0 ? "+" : "";
      return ` <em style="color:#6b7280;">(${sign}${d.toFixed(1)}${suffix} vs. last mth)</em>`;
    };
    const dateLabel = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Singapore" });

    // ---- Build HTML that mirrors Slack blocks
    const overallHtml = `
      <div style="padding:16px 20px;border:1px solid #e5e7eb;border-radius:8px;background:#fafafa;margin:16px 0;">
        <div style="font-size:12px;color:#6b7280;font-style:italic;margin-bottom:8px;">${esc(dateLabel)} • based on latest ${esc(fyLabel)} average</div>
        <div style="font-weight:700;font-size:15px;margin-bottom:10px;">Overall</div>
        <div style="font-size:14px;line-height:1.8;">
          ✅ <strong>Healthy:</strong> ${compAll}<br/>
          ⏰ <strong>Due Soon:</strong> ${dueAll}<br/>
          🚨 <strong>Attention Required:</strong> ${overAll + neverAll + belowAll} (${overAll} overdue, ${neverAll} never tested, ${belowAll} below target) — ${withoutRemarksAll} without remarks<br/>
          🟡 <strong>System SUS:</strong> ${fmtNum(overallSysSus)}${fmtDelta(overallSysSus, overallPrevSysSus)}<br/>
          🟡 <strong>System CSAT:</strong> ${fmtNum(overallSysCsat, "%")}${fmtDelta(overallSysCsat, overallPrevSysCsat, "%")}<br/>
          🟣 <strong>Prototype SUS:</strong> ${fmtNum(overallProtoSus)}${fmtDelta(overallProtoSus, overallPrevProtoSus)}<br/>
          🟣 <strong>Prototype CSAT:</strong> ${fmtNum(overallProtoCsat, "%")}${fmtDelta(overallProtoCsat, overallPrevProtoCsat, "%")}
        </div>
      </div>`;

    const chapterHtml = sortedChapterStats.map((c, i) => `
      <div style="padding:16px 20px;border:1px solid #e5e7eb;border-radius:8px;margin:16px 0;">
        <div style="font-weight:700;font-size:15px;margin-bottom:10px;">${esc(c.name)}</div>
        <div style="font-size:14px;line-height:1.8;">
          ✅ <strong>Healthy:</strong> ${c.compliant}<br/>
          ⏰ <strong>Due Soon:</strong> ${c.dueSoon}<br/>
          🚨 <strong>Attention Required:</strong> ${c.overdue + c.neverTested + c.belowTarget} (${c.overdue} overdue, ${c.neverTested} never tested, ${c.belowTarget} below target) — ${c.withoutRemarks} without remarks
        </div>
        <div style="font-size:14px;line-height:1.8;margin-top:8px;">
          🟡 <strong>System SUS:</strong> ${fmtNum(c.sysSus)}${fmtDelta(c.sysSus, c.prevSysSus)}<br/>
          🟡 <strong>System CSAT:</strong> ${fmtNum(c.sysCsat, "%")}${fmtDelta(c.sysCsat, c.prevSysCsat, "%")}<br/>
          🟣 <strong>Prototype SUS:</strong> ${fmtNum(c.protoSus)}${fmtDelta(c.protoSus, c.prevProtoSus)}<br/>
          🟣 <strong>Prototype CSAT:</strong> ${fmtNum(c.protoCsat, "%")}${fmtDelta(c.protoCsat, c.prevProtoCsat, "%")}
        </div>
        <div style="margin-top:14px;padding-top:12px;border-top:1px dashed #e5e7eb;">
          <div style="font-weight:700;font-size:14px;margin-bottom:6px;">🤖 DASH Summary</div>
          <div style="font-size:13px;color:#111827;line-height:1.6;">${mdToHtml(insights[i])}</div>
        </div>
      </div>`).join("");

    const generatedAt = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Singapore" }) + " SGT";
    const emailHtml = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:720px;margin:0 auto;color:#1f2937;">
        <h2 style="margin:0 0 4px 0;">📊 Monthly Pulse Check — ${esc(fyLabel)}</h2>
        ${overallHtml}
        ${chapterHtml}
        <p style="color:#6b7280;font-size:12px;margin-top:24px;border-top:1px solid #e5e7eb;padding-top:12px;">
          Generated ${esc(generatedAt)} • <a href="https://diux-dash.com" style="color:#2563eb;">Open DASH</a>
        </p>
      </div>`;

    // ---- Recipients
    const members = await fetchRecipients(supabase);
    const additional: string[] = Array.isArray(additional_emails) ? additional_emails.filter(Boolean) : [];
    let allRecipientEmails = Array.from(new Set([
      ...members.map((m: any) => m.email_address).filter(Boolean),
      ...additional,
    ]));
    if (Array.isArray(override_recipients) && override_recipients.length) {
      allRecipientEmails = override_recipients.filter(Boolean);
    }
    const recipientDetails = allRecipientEmails.map((e) => {
      const m = members.find((mm: any) => mm.email_address?.toLowerCase() === e.toLowerCase());
      return { name: m?.name || "", email: e };
    });

    if (isPreview) {
      return new Response(JSON.stringify({
        preview: true, email_content: emailHtml,
        recipient_list: allRecipientEmails, recipient_details: recipientDetails,
        recipients_count: allRecipientEmails.length,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const currentDate = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Singapore" });
    const subject = `[Monthly Pulse Check] ${fyLabel} — ${currentDate}`;
    const finalHtml = edited_content || emailHtml;
    const from = "DI & UX DASH Team <noreply@diux-dash.com>";

    const emailsSent: string[] = [];
    const failures: { email: string; error: string }[] = [];

    const sendTo = async (to: string[]) => {
      try {
        const { data, error } = await resend.emails.send({ from, to, subject, html: finalHtml });
        if (error) {
          const msg = typeof error === "string" ? error : JSON.stringify(error);
          to.forEach((e) => failures.push({ email: e, error: msg }));
        } else { emailsSent.push(...to); }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        to.forEach((e) => failures.push({ email: e, error: msg }));
      }
    };

    if (send_mode === "group_all") {
      if (allRecipientEmails.length) await sendTo(allRecipientEmails);
    } else if (send_mode === "custom" && grouped_emails?.length) {
      const groupedSet = new Set(grouped_emails.map((e: string) => e.toLowerCase()));
      const grouped = allRecipientEmails.filter((e) => groupedSet.has(e.toLowerCase()));
      const individual = allRecipientEmails.filter((e) => !groupedSet.has(e.toLowerCase()));
      if (grouped.length) await sendTo(grouped);
      for (const e of individual) await sendTo([e]);
    } else {
      for (const e of allRecipientEmails) await sendTo([e]);
    }

    return new Response(JSON.stringify({
      success: emailsSent.length > 0,
      message: `Sent monthly pulse check to ${emailsSent.length} recipient(s)`,
      recipients_count: emailsSent.length,
      recipient_list: emailsSent,
      email_content: emailHtml,
      failures,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("send-pulse-slack-format-email error:", e);
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
