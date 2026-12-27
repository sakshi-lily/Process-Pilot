import { randomUUID } from "node:crypto";
import type { CurrentUser, forgotPasswordInput, loginInput, registerInput, RegisterResult, resetPasswordInput } from "@processpilot/contracts";
import { isUniqueViolation, type Tx } from "@processpilot/db";
import type { z } from "zod";
import { AppError } from "../../lib/errors";
import type { Mailer } from "../../lib/mailer";
import { DECOY_HASH, hashPassword, verifyPassword } from "../../lib/password";
import { type AccessTokens, hashToken, randomToken } from "../../lib/tokens";
import { passwordResetEmail, verificationEmail } from "./auth.emails";
import type { AuthRepository } from "./auth.repository";

const HOUR = 3_600_000;
const SESSION_DAYS = 30;
/** Two tabs may refresh with the same token at once. Inside this window that is not treated as theft. */
const ROTATION_GRACE_MS = 10_000;

export interface Device { userAgent?: string; ipAddress?: string }
export interface IssuedSession { accessToken: string; refreshToken: string; expiresAt: Date }

const slugOf = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "org"}-${randomUUID().slice(0, 8)}`;

export function createAuthService({ repo, tokens, mailer, appUrl }: { repo: AuthRepository; tokens: AccessTokens; mailer: Mailer; appUrl: string }) {
  async function issue(tx: Tx, userId: string, device: Device, family: { id: string; expiresAt: Date }): Promise<IssuedSession> {
    const refreshToken = randomToken();
    await repo.createSession(tx, { userId, familyId: family.id, refreshTokenHash: hashToken(refreshToken), expiresAt: family.expiresAt, ...device });
    return { accessToken: await tokens.sign(userId), refreshToken, expiresAt: family.expiresAt };
  }
  const newFamily = () => ({ id: randomUUID(), expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * HOUR) });

  async function newLink(tx: Tx, userId: string, purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET", hours: number) {
    const token = randomToken();
    await repo.cancelTokens(tx, userId, purpose);
    await repo.createToken(tx, { userId, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + hours * HOUR) });
    return token;
  }

  return {
    async register(input: z.output<typeof registerInput>, device: Device): Promise<{ session: IssuedSession; userId: string; sendVerification: () => Promise<RegisterResult> }> {
      const passwordHash = await hashPassword(input.password);
      const now = new Date();
      try {
        const { session, token, userId } = await repo.transaction(async (tx) => {
          const user = await repo.createAccount(tx, {
            name: input.name, email: input.email, passwordHash, organizationName: input.organizationName, slug: slugOf(input.organizationName), timezone: input.timezone,
            periodStart: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), periodEnd: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
          });
          return { userId: user.id, token: await newLink(tx, user.id, "EMAIL_VERIFICATION", 24), session: await issue(tx, user.id, device, newFamily()) };
        });
        return {
          session, userId,
          // The account exists by now. A mail failure is reported, not allowed to undo it.
          sendVerification: async () => { await mailer.send(verificationEmail(appUrl, input.email, token)); return { verificationEmailSent: true }; },
        };
      } catch (error) {
        if (isUniqueViolation(error)) throw new AppError("EMAIL_TAKEN", "There's already an account with this email. Sign in instead.", { details: [{ field: "email", message: "There's already an account with this email." }] });
        throw error;
      }
    },

    async login(input: z.output<typeof loginInput>, device: Device): Promise<IssuedSession> {
      const user = await repo.findUserByEmail(input.email);
      const { valid, outdated } = await verifyPassword(input.password, user?.passwordHash ?? DECOY_HASH);
      if (!user || !valid) throw new AppError("INVALID_CREDENTIALS", "That email and password don't match.");
      if (outdated) await repo.updateUser(user.id, { passwordHash: await hashPassword(input.password) });
      return repo.transaction((tx) => issue(tx, user.id, device, newFamily()));
    },

    async refresh(refreshToken: string | undefined, device: Device): Promise<IssuedSession> {
      const expired = () => new AppError("SESSION_EXPIRED", "Your session has ended. Sign in again.");
      if (!refreshToken) throw expired();
      // Returns null instead of throwing: an error would roll back the revocation.
      const session = await repo.transaction(async (tx) => {
        const current = await repo.findSession(tx, hashToken(refreshToken));
        if (!current || current.revokedAt || current.expiresAt <= new Date()) return null;
        const first = await repo.markRotated(tx, current.id);
        if (!first) {
          const latest = await repo.findSession(tx, hashToken(refreshToken));
          const withinGrace = latest && !latest.revokedAt && latest.rotatedAt && Date.now() - latest.rotatedAt.getTime() < ROTATION_GRACE_MS;
          if (!withinGrace) { await repo.revokeSessions(tx, { familyId: current.familyId }); return null; }
        }
        return issue(tx, current.userId, device, { id: current.familyId, expiresAt: current.expiresAt });
      });
      if (!session) throw expired();
      return session;
    },

    async logout(refreshToken: string | undefined) {
      if (!refreshToken) return;
      await repo.transaction(async (tx) => {
        const session = await repo.findSession(tx, hashToken(refreshToken));
        if (session) await repo.revokeSessions(tx, { familyId: session.familyId });
      });
    },

    logoutEverywhere: (userId: string) => repo.transaction((tx) => repo.revokeSessions(tx, { userId })),

    async currentUser(userId: string): Promise<CurrentUser> {
      const [user, memberships] = await Promise.all([repo.findUser(userId), repo.findMemberships(userId)]);
      if (!user) throw new AppError("NOT_SIGNED_IN", "Sign in to continue.");
      return {
        user: { id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerifiedAt !== null },
        organizations: memberships.map(({ role, organization }) => ({ ...organization, role })),
      };
    },

    updateProfile: async (userId: string, data: { name: string }) => { await repo.updateUser(userId, data); },

    /** Checked before looking up the address, so the answer says nothing about it. */
    requireMail() { if (!mailer.configured) throw new AppError("MAIL_NOT_CONFIGURED", "Email isn't set up on this server, so passwords can't be reset. Contact whoever runs it."); },

    async sendPasswordReset({ email }: z.output<typeof forgotPasswordInput>) {
      const user = await repo.findUserByEmail(email);
      if (!user) return;
      const token = await repo.transaction((tx) => newLink(tx, user.id, "PASSWORD_RESET", 1));
      await mailer.send(passwordResetEmail(appUrl, user.email, token));
    },

    async resetPassword(input: z.output<typeof resetPasswordInput>) {
      const passwordHash = await hashPassword(input.password);
      const done = await repo.transaction(async (tx) => {
        const token = await repo.consumeToken(tx, hashToken(input.token), "PASSWORD_RESET");
        if (!token) return false;
        // Opening the link proved they hold the mailbox.
        await tx.user.update({ where: { id: token.userId }, data: { passwordHash }, select: { id: true } });
        await tx.user.updateMany({ where: { id: token.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
        await repo.revokeSessions(tx, { userId: token.userId });
        return true;
      });
      if (!done) throw new AppError("LINK_INVALID", "This link has expired or was already used. Ask for a new one.");
    },

    async verifyEmail(token: string) {
      const done = await repo.transaction(async (tx) => {
        const found = await repo.consumeToken(tx, hashToken(token), "EMAIL_VERIFICATION");
        if (found) await tx.user.update({ where: { id: found.userId }, data: { emailVerifiedAt: new Date() }, select: { id: true } });
        return found !== null;
      });
      if (!done) throw new AppError("LINK_INVALID", "This link has expired or was already used. Send a new one from your dashboard.");
    },

    async resendVerification(userId: string) {
      const user = await repo.findUser(userId);
      if (!user || user.emailVerifiedAt) return;
      const token = await repo.transaction((tx) => newLink(tx, user.id, "EMAIL_VERIFICATION", 24));
      await mailer.send(verificationEmail(appUrl, user.email, token));
    },
  };
}
export type AuthService = ReturnType<typeof createAuthService>;
