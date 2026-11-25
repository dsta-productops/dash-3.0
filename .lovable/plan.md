## Problem

The Slack message labels the overall/chapter SUS + CSAT as *"based on latest FY average"*, but the code doesn't filter surveys by fiscal year. Example: E Experience shows System SUS 71.0 sourced from GAIA's July 2025 session — that's from FY2025, not the current FY2026 (Apr 2026 – Mar 2027). Any chapter with no in-FY testing is incorrectly showing stale prior-FY numbers.

## Fix

In `supabase/functions/send-weekly-slack-update/index.ts`, restrict the SUS/CSAT aggregation to surveys inside the current fiscal year, while leaving PulseCheck compliance/timing (overdue / due soon / never-tested / healthy counts) untouched — those must continue to reflect all-time last-test dates so we don't wrongly flag projects as "never tested" just because they didn't test this FY.

### Changes

1. **Add a FY helper** at the top of the file:
   - `fyStart(d)` → `Date` of 1 Apr of the current SG fiscal year (if month ≥ Apr use current year, else previous year).
   - Compute `fyStartDate = fyStart(now)` and `prevMonthFyStartDate = fyStart(oneMonthAgo)` once inside the handler.

2. **Filter metric entries by FY, not compliance entries.** Inside the per-project loop (lines ~290–339):
   - Keep the existing `entries[]` construction for compliance counting.
   - Build a separate `metricEntries[]` that only includes sessions with `date >= fyStartDate`. If a compliant/upcoming project has zero in-FY sessions, contribute nothing to SUS/CSAT sums (so the chapter can legitimately show n/a).
   - Aggregate `sysSusN / sysCsatN / sysU` etc. from `metricEntries` only. Compliance counts (`compliant`, `dueSoon`, `overdue`, etc.) continue to use `entries`.

3. **Previous-period metric aggregation** (lines ~341–363): change the "prev" comparison to use the latest in-FY session on or before `oneMonthAgo` (using `fyStart(oneMonthAgo)` as the lower bound). If the prior month falls before the FY start (e.g. current month is April), skip the delta for that chapter/overall and render the metric line without the `(+x vs. last mth)` suffix.

4. **Overall totals** (`sysSusNumAll`, etc.): already summed from the per-chapter numerators — no structural change, they inherit the FY filter automatically.

5. **Rendering**: where the message currently prints `+x.x vs. last mth`, guard on whether a prev value exists; if not, omit the suffix. Keep the *"based on latest FY average"* label — it will now be accurate.

6. **Insights prompt** (lines 128–129): pass the FY-filtered numbers (already the case once step 2 is applied). No prompt text change needed.

### Verification

- Deploy the function.
- `curl_edge_functions` with `{"email":"#dash"}` and inspect the posted message: E Experience should now show System SUS/CSAT as **n/a** (no FY2026 sessions), and chapters with in-FY testing should show only those averages.
- Spot-check one chapter with in-FY data by running a SQL query summing `sm."SUS" * sm.response_count` for surveys with `start_date >= '2026-04-01'` and confirming the message matches.

### Out of scope

- No changes to PulseCheck compliance logic, thresholds, or the three insights sections.
- No changes to project lists (overdue / never-tested / etc.) — they remain all-time.