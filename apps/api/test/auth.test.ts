import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { CurrentUser } from "@processpilot/contracts";
import { hashToken } from "../src/lib/tokens";
import { startApi } from "./support";

describe("accounts and sessions", () => {
  const api = startApi();

  test("sign-up creates a person, their organization as owner, and a free subscription", async () => {
    const browser = api.browser();
    const { email, organizationId } = await browser.signUp("Asha");
    const me = (await browser.send("GET", "/auth/me")).body as CurrentUser;
    assert.deepEqual(me.user, { id: me.user.id, name: "Asha", email, emailVerified: false });
    assert.deepEqual(me.organizations, [{ id: organizationId, name: "Asha Ltd", role: "OWNER" }]);
    const subscription = await api.db.system.subscription.findUnique({ where: { organizationId } });
    assert.equal(subscription?.planId, "free");
  });

  test("the password is stored as an Argon2id hash and never returned or logged", async () => {
    const browser = api.browser();
    const { email, password } = await browser.signUp("Secret");
    const user = await api.db.system.user.findUnique({ where: { email } });
    assert.match(user!.passwordHash, /^argon2id\$19456\$2\$1\$/);
    assert.ok(!api.logs.join("").includes(password));
    assert.ok(!JSON.stringify((await browser.send("GET", "/auth/me")).body).includes("argon2"));
  });

  test("cookies are out of reach of scripts, and the refresh token goes only to auth routes", async () => {
    const browser = api.browser();
    await browser.signUp("Cookie");
    const response = await browser.send("POST", "/auth/refresh");
    const lines = response.headers.getSetCookie();
    assert.equal(lines.length, 3);
    for (const line of lines) assert.match(line, /HttpOnly; SameSite=Lax/);
    assert.match(lines.find((l) => l.startsWith("pp_refresh"))!, /Path=\/api\/v1\/auth;/);
  });

  test("the same email cannot sign up twice, whatever its case", async () => {
    const { email } = await api.browser().signUp("Twice");
    const again = await api.browser().send("POST", "/auth/register", { name: "X", organizationName: "Other", email: email.toUpperCase(), password: "another long one" });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, "EMAIL_TAKEN");
    assert.equal(again.body.error.details[0].field, "email");
  });

  test("bad input is explained field by field", async () => {
    const result = await api.browser().send("POST", "/auth/register", { name: "", organizationName: "A", email: "nope", password: "short" });
    assert.equal(result.status, 422);
    assert.deepEqual(result.body.error.details.map((d: { field: string }) => d.field), ["name", "organizationName", "email", "password"]);
  });

  test("a wrong password and an unknown email get the same answer", async () => {
    const { email, password } = await api.browser().signUp("Login");
    const wrong = await api.browser().send("POST", "/auth/login", { email, password: "wrong password" });
    const unknown = await api.browser().send("POST", "/auth/login", { email: "nobody@example.test", password: "wrong password" });
    assert.deepEqual([wrong.status, wrong.body.error.code, wrong.body.error.message], [unknown.status, unknown.body.error.code, unknown.body.error.message]);
    assert.equal((await api.browser().send("POST", "/auth/login", { email: ` ${email.toUpperCase()} `, password })).status, 204);
  });

  test("an old password hash is upgraded at sign-in", async () => {
    const { argon2Sync, randomBytes } = await import("node:crypto");
    const { email, password } = await api.browser().signUp("Old");
    const salt = randomBytes(16);
    const weak = argon2Sync("argon2id", { message: password, nonce: salt, memory: 8192, passes: 1, parallelism: 1, tagLength: 32 });
    await api.db.system.user.update({ where: { email }, data: { passwordHash: `argon2id$8192$1$1$${salt.toString("base64url")}$${weak.toString("base64url")}` } });
    assert.equal((await api.browser().send("POST", "/auth/login", { email, password })).status, 204);
    assert.match((await api.db.system.user.findUnique({ where: { email } }))!.passwordHash, /^argon2id\$19456\$/);
  });

  test("a stolen refresh token is rejected and ends the session for both holders", async () => {
    const owner = api.browser();
    const { userId } = await owner.signUp("Victim");
    const stolen = owner.cookies.get("pp_refresh")!;
    assert.equal((await owner.send("POST", "/auth/refresh")).status, 204);
    // Move the rotation outside the grace period.
    await api.db.system.session.updateMany({ where: { refreshTokenHash: hashToken(stolen.value) }, data: { rotatedAt: new Date(Date.now() - 60_000) } });

    const thief = api.browser();
    thief.cookies.set("pp_refresh", stolen);
    const attempt = await thief.send("POST", "/auth/refresh");
    assert.deepEqual([attempt.status, attempt.body.error.code], [401, "SESSION_EXPIRED"]);
    assert.equal(thief.cookies.has("pp_access"), false);
    assert.equal((await owner.send("POST", "/auth/refresh")).status, 401);
    const sessions = await api.db.system.session.findMany({ where: { userId } });
    assert.ok(sessions.length === 2 && sessions.every((s) => s.revokedAt));
  });

  test("two tabs refreshing together both stay signed in", async () => {
    const tabA = api.browser();
    await tabA.signUp("Tabs");
    const tabB = api.browser();
    for (const [name, cookie] of tabA.cookies) tabB.cookies.set(name, cookie);
    const [a, b] = await Promise.all([tabA.send("POST", "/auth/refresh"), tabB.send("POST", "/auth/refresh")]);
    assert.deepEqual([a.status, b.status], [204, 204]);
    assert.deepEqual([(await tabA.send("POST", "/auth/refresh")).status, (await tabB.send("POST", "/auth/refresh")).status], [204, 204]);
  });

  test("signing out ends this session and leaves other devices alone", async () => {
    const laptop = api.browser();
    const { email, password } = await laptop.signUp("Out");
    const phone = api.browser();
    await phone.send("POST", "/auth/login", { email, password });
    const copy = laptop.cookies.get("pp_refresh")!;
    assert.equal((await laptop.send("POST", "/auth/logout")).status, 204);
    assert.equal(laptop.cookies.size, 0);
    const replay = api.browser();
    replay.cookies.set("pp_refresh", copy);
    assert.equal((await replay.send("POST", "/auth/refresh")).status, 401);
    assert.equal((await phone.send("POST", "/auth/refresh")).status, 204);
    assert.equal((await phone.send("POST", "/auth/logout-everywhere")).status, 204);
  });

  test("password reset: the link works once, ends every session, and the new password signs in", async () => {
    const browser = api.browser();
    const { email, password } = await browser.signUp("Reset");
    assert.equal((await api.browser().send("POST", "/auth/forgot-password", { email })).status, 202);
    const { mail, token } = await api.waitForMail(email, /Reset/);
    assert.match(mail.text, /http:\/\/localhost:3000\/reset-password#/);
    assert.equal((await api.browser().send("POST", "/auth/reset-password", { token, password: "a brand new password" })).status, 204);
    assert.equal((await api.browser().send("POST", "/auth/reset-password", { token, password: "a second new password" })).body.error.code, "LINK_INVALID");
    assert.equal((await browser.send("POST", "/auth/refresh")).status, 401);
    assert.equal((await api.browser().send("POST", "/auth/login", { email, password })).status, 401);
    assert.equal((await api.browser().send("POST", "/auth/login", { email, password: "a brand new password" })).status, 204);
  });

  test("password reset: an expired link fails, and an unknown address looks the same as a known one", async () => {
    const { email } = await api.browser().signUp("Expired");
    await api.browser().send("POST", "/auth/forgot-password", { email });
    const { token } = await api.waitForMail(email, /Reset/);
    await api.db.system.verificationToken.updateMany({ where: { tokenHash: hashToken(token) }, data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await api.browser().send("POST", "/auth/reset-password", { token, password: "a brand new password" })).status, 410);
    const unknown = await api.browser().send("POST", "/auth/forgot-password", { email: "nobody@example.test" });
    assert.deepEqual([unknown.status, unknown.body], [202, undefined]);
  });

  test("confirming an email needs the emailed token, once", async () => {
    const browser = api.browser();
    const { email } = await browser.signUp("Verify");
    const { token } = await api.waitForMail(email, /Confirm/);
    assert.equal((await browser.send("POST", "/auth/verify-email", { token })).status, 204);
    assert.equal((await browser.send("GET", "/auth/me")).body.user.emailVerified, true);
    assert.equal((await browser.send("POST", "/auth/verify-email", { token })).status, 410);
    // A confirmation token must not work as a password reset.
    const other = await api.browser().signUp("Cross");
    const cross = await api.waitForMail(other.email, /Confirm/);
    assert.equal((await api.browser().send("POST", "/auth/reset-password", { token: cross.token, password: "a brand new password" })).status, 410);
  });

  test("requests from other sites, altered tokens and signed-out visitors are refused", async () => {
    const browser = api.browser();
    await browser.signUp("Origin");
    assert.equal((await browser.send("PATCH", "/auth/me", { name: "Changed" }, { origin: "https://evil.example" })).body.error.code, "BAD_ORIGIN");
    const access = browser.cookies.get("pp_access")!;
    browser.cookies.set("pp_access", { ...access, value: `${access.value.slice(0, -4)}AAAA` });
    assert.equal((await browser.send("GET", "/auth/me")).body.error.code, "NOT_SIGNED_IN");
    assert.equal((await api.browser().send("GET", "/auth/me")).status, 401);
  });

  test("password guessing is cut off for one account, even for the right password", async () => {
    const { email, password } = await api.browser().signUp("Guess");
    for (let i = 0; i < 10; i++) assert.equal((await api.browser().send("POST", "/auth/login", { email, password: `guess ${i}` })).status, 401);
    const blocked = await api.browser().send("POST", "/auth/login", { email, password });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  });
});

describe("limits by address", () => {
  const api = startApi();

  test("one address can create ten accounts an hour; others are unaffected", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const browser = api.browser();
      browser.address = "10.9.9.9";
      statuses.push((await browser.send("POST", "/auth/register", { name: "Bulk", organizationName: "Bulk", email: `b-${crypto.randomUUID()}@example.test`, password: "correct horse battery" })).status);
    }
    assert.deepEqual(statuses, [...Array(10).fill(201), 429]);
    await api.browser().signUp("Unaffected");
  });
});

describe("when email is not set up", () => {
  const api = startApi({ mailer: { configured: false, send: () => Promise.reject(new Error("no smtp")) } });

  test("sign-up works and says the email was not sent; reset says why it cannot work", async () => {
    const result = await api.browser().send("POST", "/auth/register", { name: "No Mail", organizationName: "Quiet", email: `q-${crypto.randomUUID()}@example.test`, password: "correct horse battery" });
    assert.deepEqual([result.status, result.body], [201, { verificationEmailSent: false }]);
    assert.equal((await api.browser().send("POST", "/auth/forgot-password", { email: "a@example.test" })).body.error.code, "MAIL_NOT_CONFIGURED");
  });
});
