/** Where to go after sign-in. Only a path on this site, so a crafted link cannot send someone elsewhere. */
export function safePath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  const base = "http://site.invalid";
  try { const url = new URL(value, base); return url.origin === base ? url.pathname + url.search : fallback; } catch { return fallback; }
}
