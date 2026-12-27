import type { Database, Tx } from "@processpilot/db";

/** Sign-in happens before an organization is known, so this module uses the system role. */
export function createAuthRepository(db: Database) {
  return {
    transaction: <T>(work: (tx: Tx) => Promise<T>) => db.system.$transaction(work),

    findUserByEmail: (email: string) => db.system.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, passwordHash: true } }),
    findUser: (id: string) => db.system.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, emailVerifiedAt: true } }),
    findMemberships: (userId: string) => db.system.organizationMember.findMany({
      where: { userId }, orderBy: { createdAt: "asc" }, select: { role: true, organization: { select: { id: true, name: true } } },
    }),
    updateUser: (id: string, data: { name?: string; passwordHash?: string }) => db.system.user.update({ where: { id }, data, select: { id: true } }),

    async createAccount(tx: Tx, input: { name: string; email: string; passwordHash: string; organizationName: string; slug: string; timezone: string; periodStart: Date; periodEnd: Date }) {
      const user = await tx.user.create({ data: { name: input.name, email: input.email, passwordHash: input.passwordHash }, select: { id: true } });
      const organization = await tx.organization.create({ data: { name: input.organizationName, slug: input.slug, timezone: input.timezone }, select: { id: true } });
      await tx.organizationMember.create({ data: { organizationId: organization.id, userId: user.id, role: "OWNER" }, select: { id: true } });
      await tx.subscription.create({ data: { organizationId: organization.id, planId: "free", currentPeriodStart: input.periodStart, currentPeriodEnd: input.periodEnd }, select: { id: true } });
      return user;
    },

    createSession: (tx: Tx, data: { userId: string; familyId: string; refreshTokenHash: string; expiresAt: Date; userAgent?: string; ipAddress?: string }) =>
      tx.session.create({ data, select: { id: true } }),
    findSession: (tx: Tx, refreshTokenHash: string) => tx.session.findUnique({ where: { refreshTokenHash } }),
    /** True for exactly one caller, however many arrive together. */
    markRotated: async (tx: Tx, id: string) => (await tx.session.updateMany({ where: { id, rotatedAt: null, revokedAt: null }, data: { rotatedAt: new Date() } })).count === 1,
    revokeSessions: (tx: Tx, where: { familyId: string } | { userId: string }) => tx.session.updateMany({ where: { ...where, revokedAt: null }, data: { revokedAt: new Date() } }),

    createToken: (tx: Tx, data: { userId: string; purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET"; tokenHash: string; expiresAt: Date }) =>
      tx.verificationToken.create({ data, select: { id: true } }),
    /** Spends a token. The condition is part of the update, so two requests cannot both succeed. */
    async consumeToken(tx: Tx, tokenHash: string, purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET") {
      const now = new Date();
      const spent = await tx.verificationToken.updateMany({ where: { tokenHash, purpose, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      return spent.count === 1 ? tx.verificationToken.findUnique({ where: { tokenHash }, select: { userId: true } }) : null;
    },
    /** Older links of the same kind stop working once one is used or replaced. */
    cancelTokens: (tx: Tx, userId: string, purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET") =>
      tx.verificationToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } }),
  };
}
export type AuthRepository = ReturnType<typeof createAuthRepository>;
