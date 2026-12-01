// Heatmap tracker SDK (core). Usage:
// <script src="https://dash-host/t.js" data-key="PROJECT_KEY" data-endpoint="https://<ref>.supabase.co/functions/v1/hm-collect" async></script>
// Never captures text or input values; only geometry + a CSS selector (+ the owner's data-hm-label, if any).
// Exception: if the project owner turns on page snapshots, one sanitized copy of each page is sent
// (scripts, form values and [data-hm-ignore] regions removed; emails and long numbers masked).
// Usability tests: a participant link opens the prototype with ?hm_t=<test>&hm_p=<participant>. The tracker remembers
// them for the tab, removes them from the address, tags that visit's events, records the pages reached, and shows a
// small task bar with "I'm done" / "I can't do this". Pressing either stops recording.
// Picking a success target: a manager's pick link adds ?hm_pick=<token>&hm_pt=<test>. The tracker then records nothing,
// shows a banner, lets the owner click the button participants should reach, and sends it to hm-test.
// Built by `npm run build:tracker` into public/t.js.

import { redactUrl } from "../../supabase/functions/_shared/redact.ts";

type Ev = {
  t: "click" | "move" | "scroll" | "view";
  x: number; // px from document left
  y: number; // px from document top
  ts: number; // ms since session start
  sel?: string;
  ia?: 0 | 1; // click: 1 if the target was (inside) something interactive, 0 = misclick
  lb?: string; // click: the nearest data-hm-label (a name the page owner chose)
  rg?: 0 | 1; // click: 1 on the click that completes a rage burst (3 fast clicks in one spot)
  cn?: string; // click: name of the component clicked (the owner's data-hm-label, else its aria-label)
  ck?: string; // click: kind of component ("button", "link", "input:checkbox", a role, ...)
  cs?: string; // click: CSS selector of the component itself (never for form fields)
  depth?: number; // scroll: max % of document reached
  at?: number; // view / click: epoch ms it happened in this browser (test participants only)
};

// Anything a visitor would reasonably expect to respond to a click.
const INTERACTIVE =
  'a[href],button,input,select,textarea,label,summary,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[onclick],[tabindex]:not([tabindex="-1"])';

const script = document.currentScript as HTMLScriptElement | null;
const key = script?.dataset.key;
const endpoint = script?.dataset.endpoint;
// Snapshots go to the sibling function (.../hm-collect -> .../hm-snapshot); data-snapshot-endpoint overrides.
const snapEndpoint = script?.dataset.snapshotEndpoint ?? endpoint?.replace(/hm-collect(?=[?#]|$)/, "hm-snapshot");
// Usability-test calls (task text, "I'm done") go to .../hm-test; data-test-endpoint overrides.
const testEndpoint = script?.dataset.testEndpoint ?? endpoint?.replace(/hm-collect(?=[?#]|$)/, "hm-test");

if (key && endpoint && !navigator.doNotTrack?.startsWith("1")) {
  const sid = crypto.randomUUID();
  const start = Date.now();
  let queue: Ev[] = [];
  let pageUrl = redactUrl(location.origin + location.pathname); // updated on SPA route changes
  let stopped = false; // a participant who ended the task is no longer recorded

  // Usability-test context. The participant link adds ?hm_t=<test>&hm_p=<participant>; remember it for the
  // tab (sessionStorage), then clean the URL so the prototype never sees our parameters.
  let testId: string | null = null;
  let pid: string | null = null;
  let pickToken: string | null = null, pickTest: string | null = null; // set only when the test owner is picking a target
  try {
    const qs = new URLSearchParams(location.search);
    const t = qs.get("hm_t"), p = qs.get("hm_p");
    if (t && p) {
      sessionStorage.setItem("hm_t", t);
      sessionStorage.setItem("hm_p", p);
      sessionStorage.removeItem("hm_done");
      qs.delete("hm_t");
      qs.delete("hm_p");
      const rest = qs.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    const pk = qs.get("hm_pick"), pt = qs.get("hm_pt");
    if (pk && pt) {
      sessionStorage.setItem("hm_pick", pk);
      sessionStorage.setItem("hm_pick_t", pt);
      const q2 = new URLSearchParams(location.search);
      q2.delete("hm_pick");
      q2.delete("hm_pt");
      const rest2 = q2.toString();
      history.replaceState(history.state, "", location.pathname + (rest2 ? "?" + rest2 : "") + location.hash);
    }
    pickToken = sessionStorage.getItem("hm_pick");
    pickTest = sessionStorage.getItem("hm_pick_t");
    if (pickToken && pickTest) stopped = true; // the owner setting up a test isn't a participant: record nothing
    if (sessionStorage.getItem("hm_done")) stopped = true;
    else if (!(pickToken && pickTest)) { testId = sessionStorage.getItem("hm_t"); pid = sessionStorage.getItem("hm_p"); }
  } catch { /* storage blocked: record as an ordinary visit */ }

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

  const mask = (v: string | null | undefined) =>
    v?.replace(/\p{Cc}/gu, " ").replace(/[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g, "•••").trim().slice(0, 60) || undefined;

  /** The interactive thing a click landed on, so a click on an icon inside a button counts for the button. */
  const componentOf = (el: Element | null, label: string | undefined) => {
    const c = el?.closest(INTERACTIVE);
    if (!c) return {};
    const tag = c.tagName.toLowerCase();
    const type = tag === "input" ? (c as HTMLInputElement).type : "";
    const kind = (c.getAttribute("role") || (tag === "a" ? "link" : type ? `input:${type}` : tag)).slice(0, 30);
    // Names come from the owner's labelling only (data-hm-label, then aria-label), never from visible text or values.
    const name = label ?? mask(c.getAttribute("aria-label"));
    const isField = !!c.closest("input,textarea,select,[contenteditable]");
    return { cn: name, ck: kind, cs: isField ? undefined : selectorOf(c) };
  };

  const flush = () => {
    if (!queue.length) return;
    const d = docSize();
    const body = JSON.stringify({
      key, sid, test: testId, pid,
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
    if (stopped) return;
    queue.push(e);
    if (queue.length >= 50) flush();
  };

  // Elements pinned to the window (position:fixed, or position:sticky while stuck) don't move with the page.
  // A click on one is recorded at its window position: its page position (window + scroll) would sit far below
  // where the element visibly is whenever the visitor has scrolled, e.g. a sticky navbar clicked mid-page.
  const isPinned = (el: Element | null) => {
    for (let cur = el; cur && cur !== document.documentElement; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.position === "fixed") return true;
      if (cs.position === "sticky") {
        const r = cur.getBoundingClientRect(), top = parseFloat(cs.top), bottom = parseFloat(cs.bottom);
        if (!isNaN(top) && Math.abs(r.top - top) < 1.5) return true; // stuck to the top edge
        if (!isNaN(bottom) && Math.abs(innerHeight - r.bottom - bottom) < 1.5) return true; // stuck to the bottom edge
      }
    }
    return false;
  };
  /** Where to record a mouse event: page coordinates, or window coordinates if it happened on a pinned element. */
  const posOf = (e: MouseEvent, el: Element | null): [number, number] =>
    isPinned(el) ? [Math.round(e.clientX), Math.round(e.clientY)] : [Math.round(e.pageX), Math.round(e.pageY)];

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

  let bar: HTMLElement | null = null; // the task bar below; its own clicks and movement aren't part of the test
  const onBar = (e: Event) => !!bar && e.composedPath().includes(bar);

  addEventListener("click", (e) => {
    if (onBar(e)) return;
    const el = e.target instanceof Element ? e.target : null;
    if (el?.closest("[data-hm-ignore]")) return; // page owner opted this region out
    // Never keep a selector for form fields: ids and names there can contain personal data.
    const isField = !!el?.closest("input,textarea,select,[contenteditable]");
    // Names come only from the page owner's data-hm-label attribute, never from the page text.
    const lb = mask(el?.closest("[data-hm-label]")?.getAttribute("data-hm-label"));
    const [x, y] = posOf(e, el);
    push({
      t: "click", x, y, ts: Date.now() - start,
      sel: el && !isField ? selectorOf(el) : undefined,
      lb: lb || undefined,
      ia: el?.closest(INTERACTIVE) ? 1 : 0,
      rg: isRage(x, y) ? 1 : 0,
      at: testId && pid ? Date.now() : undefined,
      ...componentOf(el, lb),
    });
  }, true);

  let lastMove = 0;
  addEventListener("mousemove", (e) => {
    if (onBar(e)) return;
    if (e.target instanceof Element && e.target.closest("[data-hm-ignore]")) return;
    const now = Date.now();
    if (now - lastMove < 150) return; // throttle ~7/s
    lastMove = now;
    const [x, y] = posOf(e, e.target instanceof Element ? e.target : null);
    push({ t: "move", x, y, ts: now - start });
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

  // Test participants only: note each page they reach, so the dashboard can tell whether they got to the goal.
  const view = () => { if (testId && pid) push({ t: "view", x: 0, y: 0, ts: Date.now() - start, at: Date.now() }); };

  // Single-page apps and prototypes: attribute events to the page they happened on.
  const routeChanged = () => {
    maxDepth = 0;
    sentDepth = 0;
    const before = pageUrl;
    pageUrl = redactUrl(location.origin + location.pathname);
    if (pageUrl !== before) view(); // a replaceState on the same page (frameworks do this) isn't a new page
    scheduleSnapshot();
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


  // ---- Page snapshots (only when the project has them switched on; the server decides) ----
  const snapped = new Set<string>();
  let snapTimer: number | undefined;
  const MASK = /[\w.+-]+@[\w-]+\.[\w.-]+|\d{6,}/g;
  const MAX_SNAPSHOT = 2 * 1024 * 1024; // the server refuses anything larger

  /** A script-free, form-value-free, masked copy of the page, with its styles inlined so it doesn't depend on the site's files. */
  const buildSnapshot = (): string => {
    const root = document.documentElement.cloneNode(true) as HTMLElement;
    root.querySelectorAll("script,noscript,iframe,object,embed,template,meta[http-equiv],[data-hm-bar],link[rel~=preload],link[rel~=modulepreload],link[rel~=prefetch]").forEach((n) => n.remove());

    // Regions the page owner opted out keep their size but lose their content.
    const liveIgnored = document.querySelectorAll("[data-hm-ignore]");
    root.querySelectorAll("[data-hm-ignore]").forEach((el, i) => {
      const r = liveIgnored[i]?.getBoundingClientRect();
      el.replaceChildren();
      (el as HTMLElement).style.cssText = `display:block;overflow:hidden;background:#e5e7eb;width:${Math.round(r?.width ?? 0)}px;height:${Math.round(r?.height ?? 0)}px`;
    });

    root.querySelectorAll("*").forEach((el) => {
      for (const a of Array.from(el.attributes)) if (/^on/i.test(a.name)) el.removeAttribute(a.name);
      if (el.matches("input,textarea,select")) {
        el.removeAttribute("value");
        el.removeAttribute("checked");
        if (el.tagName === "TEXTAREA") el.textContent = "";
        if (el.tagName === "SELECT") el.querySelectorAll("option").forEach((o) => o.removeAttribute("selected"));
        if ((el as HTMLInputElement).type === "hidden") el.remove();
      }
      const href = el.getAttribute("href");
      if (href && el.tagName === "A") {
        try { el.setAttribute("href", redactUrl(new URL(href, location.href).href.split("#")[0].split("?")[0])); } catch { el.removeAttribute("href"); }
      }
      if (el.tagName === "IMG") {
        const img = el as HTMLImageElement;
        if (img.currentSrc) { img.setAttribute("src", img.currentSrc); img.removeAttribute("srcset"); img.removeAttribute("loading"); }
      }
    });

    // Mask emails and long numbers in visible text.
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.tagName !== "STYLE") n.nodeValue = (n.nodeValue ?? "").replace(MASK, "•••");
    }

    // Styles: inline what the browser has loaded so the copy doesn't depend on the stylesheet files surviving.
    root.querySelectorAll('style,link[rel~="stylesheet"]').forEach((n) => n.remove());
    const head = root.querySelector("head") ?? root.insertBefore(document.createElement("head"), root.firstChild);
    const abs = (css: string, base: string) =>
      css.replace(/url\((['"]?)(?!data:|https?:|#|\/\/)([^)'"]+)\1\)/g, (_m, q, u) => { try { return `url(${q}${new URL(u, base).href}${q})`; } catch { return _m; } });
    const sheets = [...Array.from(document.styleSheets), ...Array.from(document.adoptedStyleSheets ?? [])];
    for (const sh of sheets) {
      try {
        const st = document.createElement("style");
        if (sh.media?.mediaText) st.media = sh.media.mediaText;
        st.textContent = abs(Array.from(sh.cssRules).map((r) => r.cssText).join("\n"), (sh as CSSStyleSheet).href ?? location.href);
        head.append(st);
      } catch {
        if ((sh as CSSStyleSheet).href) { // cross-origin sheet: can't read its rules, link to it instead
          const l = document.createElement("link");
          l.rel = "stylesheet";
          l.href = (sh as CSSStyleSheet).href!;
          head.append(l);
        }
      }
    }
    const base = document.createElement("base");
    base.href = location.href;
    head.prepend(base);
    return "<!doctype html>" + root.outerHTML;
  };

  const takeSnapshot = async () => {
    if (stopped || !snapEndpoint || snapEndpoint === endpoint) return;
    const raw = location.origin + location.pathname;
    if (redactUrl(raw) !== raw) return; // address held personal ids: never snapshot
    const slot = raw + "|" + (innerWidth < 768 ? "m" : innerWidth < 1100 ? "t" : "d");
    if (snapped.has(slot)) return;
    snapped.add(slot);
    try {
      const q = new URLSearchParams({ key: key!, url: raw, vw: String(innerWidth) });
      const r = await fetch(`${snapEndpoint}?${q}`);
      if (!r.ok || !(await r.json()).want) return;
      const html = buildSnapshot();
      if (html.length > MAX_SNAPSHOT) return;
      await fetch(snapEndpoint, {
        method: "POST", headers: { "content-type": "text/plain" },
        body: JSON.stringify({ key, url: raw, vw: innerWidth, vh: innerHeight, html }),
      });
    } catch { /* snapshots are best-effort */ }
  };
  function scheduleSnapshot() {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => void takeSnapshot(), 2000) as unknown as number; // let the page settle first
  }
  if (document.readyState === "complete") scheduleSnapshot();
  else addEventListener("load", scheduleSnapshot, { once: true });

  view(); // the page this visit started on
  setInterval(flush, 5000);
  addEventListener("pagehide", finish);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") finish(); });

  // ---- Pick a target: the test owner clicks the button participants should reach. ----
  if (pickToken && pickTest && testEndpoint) {
    const token = pickToken, test = pickTest;
    const host = document.createElement("div");
    host.setAttribute("data-hm-bar", "");
    host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      .hl{position:fixed;display:none;box-sizing:border-box;border:2px solid #2563eb;background:rgba(37,99,235,.12);border-radius:4px}
      .bar{pointer-events:auto;position:fixed;left:50%;top:16px;transform:translateX(-50%);box-sizing:border-box;max-width:min(560px,calc(100vw - 32px));
        display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 16px;background:#fff;color:#1a1a2e;border:1px solid #d5d9e4;border-radius:10px;
        box-shadow:0 6px 24px rgba(0,0,0,.18);font:14px/1.4 system-ui,sans-serif}
      .msg{flex:1 1 220px} .msg b{display:block;font-size:12px;color:#55607a;margin-bottom:2px}
      .btns{display:flex;gap:8px}
      button{font:inherit;font-weight:600;border-radius:8px;padding:8px 14px;cursor:pointer;border:1px solid #1a1a2e;background:#1a1a2e;color:#fff}
      button.o{background:#fff;color:#1a1a2e;border-color:#b9c0d0}
      button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
    </style>
    <div class="hl"></div>
    <div class="bar" role="region" aria-label="Pick a success target"><div class="msg"><b>Setting the target for your test</b><span id="m"></span></div><div class="btns" id="b"></div></div>`;
    bar = host;
    document.documentElement.append(host);
    const hl = root.querySelector(".hl") as HTMLElement;
    const msg = root.getElementById("m") as HTMLElement;
    const btns = root.getElementById("b") as HTMLElement;

    type Picked = { name?: string; kind?: string; selector?: string; label: string; page: string };
    let mode: "browse" | "pick" | "confirm" | "done" = "browse";
    let picked: Picked | null = null;

    const setButtons = (items: [string, () => void, boolean?][]) => {
      btns.replaceChildren();
      for (const [text, fn, secondary] of items) {
        const b = document.createElement("button");
        b.textContent = text;
        if (secondary) b.className = "o";
        b.addEventListener("click", fn);
        btns.append(b);
      }
    };
    const show = () => {
      hl.style.display = "none";
      if (mode === "browse") {
        msg.textContent = "Go to the page with the button, then press Pick a target.";
        setButtons([["Pick a target", () => { mode = "pick"; show(); }]]);
      } else if (mode === "pick") {
        msg.textContent = "Click the button or link participants should reach. Nothing will be triggered. Esc to cancel.";
        setButtons([["Cancel", () => { mode = "browse"; show(); }, true]]);
      } else if (mode === "confirm" && picked) {
        msg.textContent = `You picked “${picked.label}”${picked.kind ? ` (${picked.kind})` : ""}.`;
        setButtons([["Use this", save], ["Pick again", () => { mode = "pick"; show(); }, true]]);
      } else {
        setButtons([]);
      }
    };

    /** What was clicked, or why it can't be used. */
    const describe = (el: Element | null): Picked | string => {
      const c = el?.closest(INTERACTIVE);
      if (!el || !c) return "That isn't a button or link. Try another.";
      const lb = mask(el.closest("[data-hm-label]")?.getAttribute("data-hm-label")); // same naming rule as click tracking
      const comp = componentOf(el, lb);
      if (!comp.cn && !comp.cs) return "That's a form field with no name, so it can't be matched. Pick another, or add an aria-label to it.";
      const text = mask(c.textContent?.replace(/\s+/g, " "));
      let page = "/";
      try { page = new URL(pageUrl).pathname; } catch { /* keep "/" */ }
      return { name: comp.cn, kind: comp.ck, selector: comp.cs, label: comp.cn ?? text ?? comp.ck ?? "element", page };
    };

    const save = async () => {
      if (!picked) return;
      msg.textContent = "Saving…";
      setButtons([]);
      try {
        const r = await fetch(testEndpoint, {
          method: "POST", headers: { "content-type": "text/plain" },
          body: JSON.stringify({ action: "pick", id: test, token, name: picked.name, selector: picked.selector, page: picked.page, label: picked.label }),
        });
        if (r.status === 409) { mode = "done"; show(); msg.textContent = "This pick link has expired. Start again from the dashboard."; return; }
        if (!r.ok) throw new Error();
        try { sessionStorage.removeItem("hm_pick"); sessionStorage.removeItem("hm_pick_t"); } catch { /* ignore */ }
        mode = "done"; show();
        msg.textContent = `Target saved: “${picked.label}”. You can close this tab and go back to the dashboard.`;
      } catch {
        mode = "confirm"; show();
        msg.textContent = "Couldn't save. Check your connection and try again.";
      }
    };

    const hit = (e: Event) => (mode === "pick" && !onBar(e) ? (e.target instanceof Element ? e.target : null) : null);
    addEventListener("mousemove", (e) => {
      if (mode !== "pick" || onBar(e)) { if (mode !== "pick") hl.style.display = "none"; return; }
      const c = e.target instanceof Element ? e.target.closest(INTERACTIVE) : null;
      if (!c) { hl.style.display = "none"; return; }
      const r = c.getBoundingClientRect();
      Object.assign(hl.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    }, true);
    // While picking, the page must not react: swallow the press, release and click so the button isn't triggered.
    for (const type of ["pointerdown", "mousedown", "mouseup", "click"]) {
      addEventListener(type, (e) => {
        if (mode !== "pick" || onBar(e)) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        if (type !== "click") return;
        const d = describe(hit(e));
        if (typeof d === "string") { msg.textContent = d; return; }
        picked = d; mode = "confirm"; show();
      }, true);
    }
    addEventListener("keydown", (e) => { if (e.key === "Escape" && mode === "pick") { mode = "browse"; show(); } }, true);
    show();
  }

  // ---- Task bar: shows the participant their task and lets them end it. ----
  if (testId && pid && !stopped && testEndpoint) {
    fetch(`${testEndpoint}?id=${encodeURIComponent(testId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((test: { task: string }) => {
        const host = document.createElement("div");
        host.setAttribute("data-hm-bar", "");
        host.style.cssText = "all:initial;position:fixed;left:0;right:0;bottom:16px;z-index:2147483647;display:flex;justify-content:center;pointer-events:none";
        const root = host.attachShadow({ mode: "open" });
        // A self-contained widget on someone else's page, so its colours and fonts are fixed.
        root.innerHTML = `<style>
          .bar{pointer-events:auto;box-sizing:border-box;max-width:min(640px,calc(100vw - 32px));display:flex;gap:16px;align-items:center;flex-wrap:wrap;
            padding:12px 16px;background:#fff;color:#1a1a2e;border:1px solid #d5d9e4;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.18);font:14px/1.4 system-ui,sans-serif}
          .task{flex:1 1 220px} .task b{display:block;font-size:12px;color:#55607a;margin-bottom:2px}
          .btns{display:flex;gap:8px}
          button{font:inherit;font-weight:600;border-radius:8px;padding:8px 14px;cursor:pointer;border:1px solid #1a1a2e;background:#1a1a2e;color:#fff}
          button.o{background:#fff;color:#1a1a2e;border-color:#b9c0d0}
          button:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
        </style>
        <div class="bar" role="region" aria-label="Study task">
          <div class="task"><b>Your task</b><span id="t"></span></div>
          <div class="btns"><button id="done">I'm done</button><button id="stuck" class="o">I can't do this</button></div>
        </div>`;
        (root.getElementById("t") as HTMLElement).textContent = test.task; // textContent: the task is never parsed as HTML
        bar = host;
        document.documentElement.append(host);

        const end = (outcome: "done" | "gave_up") => {
          finish();         // send what we have
          stopped = true;   // then stop recording
          try { sessionStorage.setItem("hm_done", "1"); } catch { /* ignore */ }
          fetch(testEndpoint, {
            method: "POST", keepalive: true, headers: { "content-type": "text/plain" },
            body: JSON.stringify({ action: "complete", id: testId, pid, outcome, at: Date.now() }),
          }).catch(() => {});
          (root.querySelector(".bar") as HTMLElement).textContent = "Thanks, you can close this tab now.";
        };
        root.getElementById("done")!.addEventListener("click", () => end("done"));
        root.getElementById("stuck")!.addEventListener("click", () => end("gave_up"));
      })
      .catch(() => { /* test not found: behave like a normal tracked page */ });
  }
}
