import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import type { Dashboard } from "@processpilot/contracts";
import { startApi } from "./support";

describe("organizations and the dashboard", () => {
  const api = startApi();

  test("one organization cannot be read or changed from another", async () => {
    const asha = api.browser(), ben = api.browser();
    const theirs = (await asha.signUp("Asha")).organizationId;
    await ben.signUp("Ben");
    ben.organizationId = theirs;
    for (const [method, path, body] of [["GET", "/organization"], ["PATCH", "/organization", { name: "Taken" }], ["GET", "/dashboard"]] as const) {
      assert.equal((await ben.send(method, path, body)).status, 404, `${method} ${path}`);
    }
    ben.organizationId = "not-an-id";
    assert.equal((await ben.send("GET", "/organization")).status, 404);
    assert.equal((await asha.send("GET", "/organization")).body.name, "Asha Ltd");
  });

  test("each role gets only what it may do, and removal takes effect at once", async () => {
    const owner = api.browser(), other = api.browser();
    const { organizationId } = await owner.signUp("Owner");
    const { userId } = await other.signUp("Other");
    other.organizationId = organizationId;
    const membership = await api.db.system.organizationMember.create({ data: { organizationId, userId, role: "VIEWER" } });
    for (const [role, expected] of [["VIEWER", 403], ["MEMBER", 403], ["ADMIN", 200]] as const) {
      await api.db.system.organizationMember.update({ where: { id: membership.id }, data: { role } });
      assert.equal((await other.send("PATCH", "/organization", { name: `By ${role}` })).status, expected, role);
      assert.equal((await other.send("GET", "/organization")).status, 200, role);
    }
    await api.db.system.organizationMember.deleteMany({ where: { id: membership.id } });
    assert.equal((await other.send("GET", "/organization")).status, 404);
  });

  test("a change is saved, checked and written to the audit log", async () => {
    const browser = api.browser();
    const { organizationId, userId } = await browser.signUp("Audit");
    assert.deepEqual((await browser.send("PATCH", "/organization", { name: "Renamed", timezone: "Asia/Calcutta" })).body, { id: organizationId, name: "Renamed", timezone: "Asia/Calcutta" });
    assert.equal((await browser.send("PATCH", "/organization", { timezone: "Mars/Base" })).status, 422);
    assert.equal((await browser.send("PATCH", "/organization", {})).status, 422);
    const logs = await api.db.tenant(organizationId, (tx) => tx.auditLog.findMany({ where: { organizationId } }));
    assert.deepEqual(logs.map((l) => [l.action, l.actorId]), [["organization.updated", userId]]);
  });

  test("a new organization's dashboard is empty", async () => {
    const browser = api.browser();
    await browser.signUp("Fresh");
    const { body } = (await browser.send("GET", "/dashboard?days=7")) as { body: Dashboard };
    assert.deepEqual([body.workflows, body.executions, body.recentExecutions, body.recentWorkflows], [{ total: 0, active: 0 }, { succeeded: 0, failed: 0 }, [], []]);
    assert.equal(body.trend.length, 7);
    assert.equal((await browser.send("GET", "/dashboard?days=9999")).status, 422);
  });

  test("dashboard figures match the stored executions, by local day, and exclude test runs and other organizations", async () => {
    const browser = api.browser();
    const { organizationId } = await browser.signUp("Counts", { timezone: "Asia/Calcutta" });
    const stranger = await api.browser().signUp("Stranger");
    const db = api.db.system;
    const workflowIn = async (org: string, status: "ACTIVE" | "DRAFT" | "ARCHIVED") => {
      const workflow = await db.workflow.create({ data: { organizationId: org, name: `${status} workflow`, status } });
      const version = await db.workflowVersion.create({ data: { organizationId: org, workflowId: workflow.id, number: 1 } });
      return { workflowId: workflow.id, versionId: version.id };
    };
    const mine = await workflowIn(organizationId, "ACTIVE");
    await workflowIn(organizationId, "DRAFT");
    await workflowIn(organizationId, "ARCHIVED");
    const theirs = await workflowIn(stranger.organizationId, "ACTIVE");
    const run = (org: string, ids: typeof mine, status: "SUCCEEDED" | "FAILED" | "TIMED_OUT" | "RUNNING", createdAt: Date, isTest = false) =>
      db.workflowExecution.create({ data: { id: randomUUID(), organizationId: org, ...ids, status, triggerType: "MANUAL", createdAt, isTest } });

    const empty = (await browser.send("GET", "/dashboard?days=7")).body as Dashboard;
    // 00:10 yesterday in India is still the day before in UTC.
    const yesterday = new Date(`${empty.trend[5]!.date}T00:10:00+05:30`);
    await run(organizationId, mine, "SUCCEEDED", yesterday);
    await run(organizationId, mine, "TIMED_OUT", yesterday);
    await run(organizationId, mine, "SUCCEEDED", new Date());
    await run(organizationId, mine, "RUNNING", new Date());
    await run(organizationId, mine, "FAILED", new Date(), true);
    await run(organizationId, mine, "FAILED", new Date(Date.now() - 20 * 86_400_000));
    await run(stranger.organizationId, theirs, "FAILED", new Date());

    const { body } = (await browser.send("GET", "/dashboard?days=7")) as { body: Dashboard };
    assert.deepEqual(body.workflows, { total: 2, active: 1 });
    assert.deepEqual(body.executions, { succeeded: 2, failed: 1 });
    assert.deepEqual(body.trend.slice(-2).map(({ succeeded, failed }) => [succeeded, failed]), [[1, 1], [1, 0]]);
    assert.equal(body.recentExecutions.length, 5);
    assert.ok(body.recentExecutions.every((e) => e.workflowName === "ACTIVE workflow"));
    assert.equal(body.recentWorkflows.length, 2);
  });

  test("health checks report real dependencies, and unknown addresses say so", async () => {
    assert.deepEqual((await api.browser().send("GET", "/health/ready")).body, { status: "ok", failed: [] });
    const missing = await api.browser().send("GET", "/nothing");
    assert.deepEqual([missing.status, missing.body.error.requestId], [404, missing.headers.get("x-request-id")]);
  });
});
