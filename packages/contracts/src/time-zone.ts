export function isTimeZone(value: string): boolean {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
}

const partsIn = (timeZone: string) => new Intl.DateTimeFormat("en-CA", {
  timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

/** Milliseconds the zone is ahead of UTC at an instant. */
function offsetAt(format: Intl.DateTimeFormat, at: number): number {
  const part = Object.fromEntries(format.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(part.year!, part.month! - 1, part.day, part.hour, part.minute, part.second) - Math.floor(at / 1000) * 1000;
}

/** The last `count` calendar days in a zone, oldest first, each with the instant it starts. Correct across clock changes. */
export function recentDays(timeZone: string, count: number, now = new Date()): { date: string; startsAt: Date }[] {
  const format = partsIn(timeZone);
  const today = new Date(now.getTime() + offsetAt(format, now.getTime()));
  return Array.from({ length: count }, (_, i) => {
    const midnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (count - 1 - i));
    // The offset is first read near midnight, then again at the result, in case the clocks changed in between.
    const near = midnight - offsetAt(format, midnight);
    return { date: new Date(midnight).toISOString().slice(0, 10), startsAt: new Date(midnight - offsetAt(format, near)) };
  });
}
