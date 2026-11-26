// Heatmap tracker SDK (core). Usage:
// <script src="https://dash-host/t.js" data-key="PROJECT_KEY" data-endpoint="https://<ref>.supabase.co/functions/v1/hm-collect" async></script>
// Never captures text or input values; only geometry + a CSS selector (+ the owner's data-hm-label, if any).
// Built by `npm run build:tracker` into public/t.js. Page snapshots and usability-test context are added in later steps.

import { redactUrl } from "../../supabase/functions/_shared/redact.ts";

type Ev = {
  t: "click" | "move" | "scroll";
  x: number; // px from document left
  y: number; // px from document top
  ts: number; // ms since session start
  sel?: string;
  ia?: 0 | 1; // click: 1 if the target was (inside) something interactive, 0 = misclick
  lb?: string; // click: the nearest data-hm-label (a name the page owner chose)
  rg?: 0 | 1; // click: 1 on the click that completes a rage burst (3 fast clicks in one spot)
  depth?: number; // scroll: max % of document reached
};

// Anything a visitor would reasonably expect to respond to a click.
const INTERACTIVE =
  'a[href],button,input,select,textarea,label,summary,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[onclick],[tabindex]:not([tabindex="-1"])';

const script = document.currentScript as HTMLScriptElement | null;
const key = script?.dataset.key;
const endpoint = script?.dataset.endpoint;

if (key && endpoint && !navigator.doNotTrack?.startsWith("1")) {
  const sid = crypto.randomUUID();
  const start = Date.now();
  let queue: Ev[] = [];
  let pageUrl = redactUrl(location.origin + location.pathname); // updated on SPA route changes

  const docSize = () => ({
    w: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0),
    h: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0),
  });

  const selectorOf = (el: Element): string => {
    const parts: string[] = [];
    let cur: Element | null = el;
    while (cur && cur !== document.body && parts.length < 5) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift(`${part}#${CSS.escape(cur.id)}`); break; }
      const parent: Element | null = cur.parentElement;
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === cur!.tagName);
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(cur) + 1})`;
      }
      parts.unshift(part);
      cur = parent;
    }
    return parts.join(">");
  };

  const flush = () => {
    if (!queue.length) return;
    const d = docSize();
    const body = JSON.stringify({
      key, sid,
      url: pageUrl,
      vw: innerWidth, vh: innerHeight, dw: d.w, dh: d.h,
      events: queue,
    });
    queue = [];
    // text/plain avoids a CORS preflight; the server parses it as JSON.
    if (!navigator.sendBeacon(endpoint, new Blob([body], { type: "text/plain" }))) {
      fetch(endpoint, { method: "POST", body, keepalive: true, headers: { "content-type": "text/plain" } }).catch(() => {});
    }
  };

  const push = (e: Ev) => {
    queue.push(e);
    if (queue.length >= 50) flush();
  };

  // Rage clicks: 3 clicks within 1s and 40px of each other. Flag the third click of a burst, once.
  const recent: { t: number; x: number; y: number }[] = [];
  const isRage = (x: number, y: number) => {
    const now = Date.now();
    while (recent.length && now - recent[0].t > 1000) recent.shift();
    const near = recent.filter((c) => Math.hypot(c.x - x, c.y - y) <= 40).length + 1;
    recent.push({ t: now, x, y });
    if (recent.length > 20) recent.shift();
    return near === 3;
  };

  addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (el?.closest("[data-hm-ignore]")) return; // page owner opted this region out
    // Never keep a selector for form fields: ids and names there can contain personal data.
    const isField = !!el?.closest("input,textarea,select,[contenteditable]");
    // Names come only from the page owner's data-hm-label attribute, never from the page text.
    const lb = el?.closest("[data-hm-label]")?.getAttribute("data-hm-label")?.replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g, "•••").trim().slice(0, 60);
    push({
      t: "click", x: Math.round(e.pageX), y: Math.round(e.pageY), ts: Date.now() - start,
      sel: el && !isField ? selectorOf(el) : undefined,
      lb: lb || undefined,
      ia: el?.closest(INTERACTIVE) ? 1 : 0,
      rg: isRage(e.pageX, e.pageY) ? 1 : 0,
    });
  }, true);

  let lastMove = 0;
  addEventListener("mousemove", (e) => {
    if (e.target instanceof Element && e.target.closest("[data-hm-ignore]")) return;
    const now = Date.now();
    if (now - lastMove < 150) return; // throttle ~7/s
    lastMove = now;
    push({ t: "move", x: Math.round(e.pageX), y: Math.round(e.pageY), ts: now - start });
  }, { passive: true });

  let maxDepth = 0;
  let sentDepth = 0; // finish() runs on several exit signals; only report depth that is new
  addEventListener("scroll", () => {
    const d = docSize();
    const depth = Math.min(100, Math.round(((scrollY + innerHeight) / d.h) * 100));
    if (depth > maxDepth) maxDepth = depth;
  }, { passive: true });

  const finish = () => {
    if (maxDepth > sentDepth) { sentDepth = maxDepth; push({ t: "scroll", x: 0, y: 0, ts: Date.now() - start, depth: maxDepth }); }
    flush();
  };

  // Single-page apps and prototypes: attribute events to the page they happened on.
  const routeChanged = () => {
    maxDepth = 0;
    sentDepth = 0;
    pageUrl = redactUrl(location.origin + location.pathname);
  };
  for (const m of ["pushState", "replaceState"] as const) {
    const orig = history[m];
    history[m] = function (this: History, ...args: Parameters<History["pushState"]>) {
      finish(); // flush under the old URL first
      const r = orig.apply(this, args);
      routeChanged();
      return r;
    };
  }
  addEventListener("popstate", () => { finish(); routeChanged(); });

  setInterval(flush, 5000);
  addEventListener("pagehide", finish);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") finish(); });
}
