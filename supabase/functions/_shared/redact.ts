// Privacy helpers shared by the tracker (so raw values never leave the browser) and the server
// (so any client is covered). Page paths often carry personal data: emails, account ids, tokens.

const SEGMENT_RULES: [RegExp, string][] = [
  [/^[^/@\s]+@[^/@\s]+\.[^/@\s]+$/, ":email"],
  [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, ":id"], // UUID
  [/^\d{6,}$/, ":id"], // long numeric id
  [/^[0-9a-f]{16,}$/i, ":id"], // hex id / hash
  [/^(?=.*\d)(?=.*[A-Za-z])[A-Za-z0-9]{20,}$/, ":id"], // opaque token
];

function redactSegment(segment: string): string {
  let s = segment;
  try { s = decodeURIComponent(segment); } catch { /* keep as is */ }
  for (const [re, label] of SEGMENT_RULES) if (re.test(s)) return label;
  return segment;
}

/** "/users/184022/orders/ana@x.com" → "/users/:id/orders/:email". Already-redacted paths pass through. */
export function redactPath(pathname: string): string {
  return pathname.split("/").map(redactSegment).join("/");
}

/** origin + redacted path, with no query string or hash. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.origin + redactPath(u.pathname);
  } catch {
    return url;
  }
}

/** "/account/*" style patterns: * matches anything. Compared against the real (unredacted) path. */
export function matchesPattern(pattern: string, pathname: string): boolean {
  const norm = (s: string) => (s.length > 1 ? s.replace(/\/+$/, "") : s);
  const re = new RegExp(`^${norm(pattern).split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
  return re.test(norm(pathname));
}
