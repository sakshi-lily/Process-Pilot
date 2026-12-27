// WCAG contrast check for every text and control pairing the design system allows.
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const color = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(color[a]), lum(color[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const text = [
  ...["ink", "muted"].flatMap((t) => ["surface", "canvas", "sunken"].map((g) => [t, g])),
  ...["accent", "ai", "success", "warning", "danger"].flatMap((t) => [[t, "surface"], [t, "canvas"], [t, `${t}-soft`]]),
  ["rail-ink", "rail"], ["rail-muted", "rail"], ["rail-ink", "rail-active"], ["accent-on-dark", "rail"], ["surface", "accent"], ["surface", "accent-hover"], ["surface", "danger"],
];
let failed = 0;
const check = (pairs, min) => { for (const [a, b] of pairs) { const r = ratio(a, b); if (r < min) { failed++; console.error(`FAIL ${a} on ${b}: ${r.toFixed(2)} < ${min}`); } } };
check(text, 4.5);
check([["line-strong", "surface"], ["line-strong", "canvas"], ["accent", "canvas"]], 3);
console.log(failed ? `${failed} pairings failed` : `ok   ${text.length + 3} colour pairings meet WCAG AA`);
process.exit(failed ? 1 : 0);
