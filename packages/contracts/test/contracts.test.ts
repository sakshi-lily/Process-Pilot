import assert from "node:assert/strict";
import { test } from "node:test";
import { can, isTimeZone, recentDays, registerInput, ROLES } from "../src/index";

test("each role can do what the approved table says", () => {
  const allowed = (permission: Parameters<typeof can>[1]) => ROLES.filter((role) => can(role, permission)).join(" ");
  assert.equal(allowed("workflow.read"), "OWNER ADMIN MEMBER VIEWER");
  assert.equal(allowed("workflow.write"), "OWNER ADMIN MEMBER");
  assert.equal(allowed("organization.update"), "OWNER ADMIN");
  assert.equal(allowed("subscription.manage"), "OWNER");
});

test("days start at local midnight, including on the days clocks change", () => {
  const starts = (zone: string, count: number, now: string) => recentDays(zone, count, new Date(now)).map((d) => `${d.date} ${d.startsAt.toISOString()}`);
  assert.deepEqual(starts("Asia/Calcutta", 2, "2026-12-24T20:00:00Z"), ["2026-12-24 2026-12-23T18:30:00.000Z", "2026-12-25 2026-12-24T18:30:00.000Z"]);
  // New York moves from UTC-5 to UTC-4 on 8 March 2026.
  assert.deepEqual(starts("America/New_York", 3, "2026-03-09T12:00:00Z"), ["2026-03-07 2026-03-07T05:00:00.000Z", "2026-03-08 2026-03-08T05:00:00.000Z", "2026-03-09 2026-03-09T04:00:00.000Z"]);
  assert.equal(recentDays("UTC", 3, new Date("2026-03-01T00:00:00Z"))[0]!.date, "2026-02-27");
});

test("sign-up input is cleaned and checked", () => {
  const base = { name: " Asha ", organizationName: "Acme", email: " Asha@Example.COM ", password: "a long password" };
  const ok = registerInput.parse(base);
  assert.deepEqual([ok.name, ok.email, ok.timezone], ["Asha", "asha@example.com", "UTC"]);
  assert.equal(registerInput.safeParse({ ...base, password: "short" }).success, false);
  assert.equal(registerInput.safeParse({ ...base, timezone: "Mars/Base" }).success, false);
  assert.equal(isTimeZone("Asia/Calcutta"), true);
});
