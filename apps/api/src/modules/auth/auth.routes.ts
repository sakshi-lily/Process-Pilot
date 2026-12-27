import { forgotPasswordInput, loginInput, profileInput, registerInput, resetPasswordInput, verifyEmailInput } from "@processpilot/contracts";
import { type Request, Router } from "express";
import { type CookieWriter, readCookies } from "../../lib/cookies";
import type { RateLimiter } from "../../lib/rate-limit";
import { parse } from "../../lib/validate";
import type { Access } from "../../middleware/access";
import type { AuthService } from "./auth.service";

const MINUTE = 60;
const LIMITS = {
  register: { name: "register", limit: 10, windowSeconds: 60 * MINUTE },
  loginAddress: { name: "login-ip", limit: 50, windowSeconds: 15 * MINUTE },
  loginAccount: { name: "login-account", limit: 10, windowSeconds: 15 * MINUTE },
  resetAddress: { name: "reset-ip", limit: 20, windowSeconds: 60 * MINUTE },
  resetAccount: { name: "reset-account", limit: 3, windowSeconds: 60 * MINUTE },
  token: { name: "token", limit: 30, windowSeconds: 60 * MINUTE },
  resend: { name: "resend", limit: 3, windowSeconds: 60 * MINUTE },
};

const addressOf = (req: Request) => req.ip ?? "unknown";
const deviceOf = (req: Request) => ({ userAgent: req.get("user-agent")?.slice(0, 300), ipAddress: req.ip });

export function authRoutes({ service, access, limit, cookies }: { service: AuthService; access: Access; limit: RateLimiter; cookies: CookieWriter }) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const input = parse(registerInput, req.body);
    await limit(LIMITS.register, addressOf(req));
    const { session, userId, sendVerification } = await service.register(input, deviceOf(req));
    cookies.set(res, session);
    const result = await sendVerification().catch((error: unknown) => {
      req.log.error("verification email not sent", { userId, error });
      return { verificationEmailSent: false };
    });
    res.status(201).json(result);
  });

  router.post("/login", async (req, res) => {
    const input = parse(loginInput, req.body);
    await limit(LIMITS.loginAddress, addressOf(req));
    await limit(LIMITS.loginAccount, input.email);
    cookies.set(res, await service.login(input, deviceOf(req)));
    res.status(204).end();
  });

  router.post("/refresh", async (req, res) => {
    try { cookies.set(res, await service.refresh(readCookies(req).refresh, deviceOf(req))); }
    catch (error) { cookies.clear(res); throw error; }
    res.status(204).end();
  });

  router.post("/logout", async (req, res) => {
    await service.logout(readCookies(req).refresh);
    cookies.clear(res);
    res.status(204).end();
  });

  router.post("/logout-everywhere", access.signedIn, async (req, res) => {
    await service.logoutEverywhere(req.userId!);
    cookies.clear(res);
    res.status(204).end();
  });

  router.post("/forgot-password", async (req, res) => {
    const input = parse(forgotPasswordInput, req.body);
    service.requireMail();
    await limit(LIMITS.resetAddress, addressOf(req));
    await limit(LIMITS.resetAccount, input.email);
    // Not awaited: the time taken would show whether the account exists.
    service.sendPasswordReset(input).catch((error: unknown) => req.log.error("password reset email not sent", { error }));
    res.status(202).end();
  });

  router.post("/reset-password", async (req, res) => {
    const input = parse(resetPasswordInput, req.body);
    await limit(LIMITS.token, addressOf(req));
    await service.resetPassword(input);
    cookies.clear(res);
    res.status(204).end();
  });

  router.post("/verify-email", async (req, res) => {
    const input = parse(verifyEmailInput, req.body);
    await limit(LIMITS.token, addressOf(req));
    await service.verifyEmail(input.token);
    res.status(204).end();
  });

  router.post("/resend-verification", access.signedIn, async (req, res) => {
    await limit(LIMITS.resend, req.userId!);
    await service.resendVerification(req.userId!);
    res.status(204).end();
  });

  router.get("/me", access.signedIn, async (req, res) => { res.json(await service.currentUser(req.userId!)); });
  router.patch("/me", access.signedIn, async (req, res) => {
    await service.updateProfile(req.userId!, parse(profileInput, req.body));
    res.json(await service.currentUser(req.userId!));
  });

  return router;
}
