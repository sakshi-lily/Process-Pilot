const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS = [["day", 86_400_000], ["hour", 3_600_000], ["minute", 60_000]] as const;

export function timeAgo(iso: string, now = Date.now()): string {
  const elapsed = new Date(iso).getTime() - now;
  for (const [unit, size] of UNITS) if (Math.abs(elapsed) >= size) return RELATIVE.format(Math.trunc(elapsed / size), unit);
  return "just now";
}

export const count = (value: number) => value.toLocaleString("en");
/** "2026-12-25" is already a local date, so it is formatted without shifting. */
export const shortDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { timeZone: "UTC", day: "numeric", month: "short" });
