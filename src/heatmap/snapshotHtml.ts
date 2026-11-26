// @ts-nocheck
// Turns a stored snapshot into the document the preview iframe shows. The stored HTML is untrusted (anyone holding
// a project code could have sent it), so this is defence in depth on top of the iframe's sandbox="" (no scripts,
// unique origin): strip anything executable, and lock the document down with a Content-Security-Policy.

// First thing in <head> so nothing in the saved page can override it. Images, fonts and styles may still load from the site.
const CSP = "default-src 'none'; img-src * data: blob:; style-src * 'unsafe-inline'; font-src * data:; media-src 'none'";

// vh / vmin / vmax depend on the window the page is shown in. The preview iframe is as tall as the whole page, so
// "100vh" would stretch to page height. Rewriting them to pixels, using the window the visitors really had, restores their layout.
const VIEWPORT_UNIT = /(-?(?:\d+\.?\d*|\.\d+))(svh|lvh|dvh|vh|vmin|vmax)\b/gi;

export function viewportUnitsToPx(css: string, { w, vh }: { w: number; vh: number }): string {
  return css.replace(VIEWPORT_UNIT, (_m, n: string, unit: string) => {
    const base = unit.toLowerCase().endsWith("vh") ? vh : unit.toLowerCase() === "vmin" ? Math.min(w, vh) : Math.max(w, vh);
    return `${Math.round(parseFloat(n) * base) / 100}px`;
  });
}

/**
 * @param html the stored snapshot
 * @param w    width the preview is laid out at (px)
 * @param vh   window height the visitors had (px); if unknown, vh units are left alone
 */
export function prepareSnapshot(html: string, { w, vh }: { w: number; vh?: number | null }): string {
  // DOMParser builds an inert document: nothing in it runs or loads while we edit it.
  const doc = new DOMParser().parseFromString(html, "text/html");

  doc.querySelectorAll("script,iframe,frame,object,embed,applet,base[target]").forEach((n) => n.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const a of Array.from(el.attributes)) if (/^on/i.test(a.name)) el.removeAttribute(a.name);
    if (el.tagName === "A" || el.tagName === "AREA") el.removeAttribute("target");
    for (const name of ["href", "src", "action", "formaction", "xlink:href"]) {
      if (/^\s*(javascript|vbscript|data:text\/html)/i.test(el.getAttribute(name) ?? "")) el.removeAttribute(name);
    }
  });

  // Only CSS is rewritten (never visible text, which may legitimately say "100vh").
  if (vh && vh > 0) {
    doc.querySelectorAll("style").forEach((st) => { st.textContent = viewportUnitsToPx(st.textContent ?? "", { w, vh }); });
    doc.querySelectorAll("[style]").forEach((el) => el.setAttribute("style", viewportUnitsToPx(el.getAttribute("style") ?? "", { w, vh })));
  }

  const meta = doc.createElement("meta");
  meta.setAttribute("http-equiv", "Content-Security-Policy");
  meta.setAttribute("content", CSP);
  doc.head.insertBefore(meta, doc.head.firstChild);
  return "<!doctype html>" + doc.documentElement.outerHTML;
}
