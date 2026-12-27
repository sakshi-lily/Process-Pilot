import { can, type Permission } from "@processpilot/contracts";
import type { Database } from "@processpilot/db";
import type { RequestHandler } from "express";
import { readCookies } from "../lib/cookies";
import { AppError } from "../lib/errors";
import type { AccessTokens } from "../lib/tokens";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function createAccess(db: Database, tokens: AccessTokens) {
  const signedIn: RequestHandler = async (req, _res, next) => {
    const userId = await tokens.verify(readCookies(req).access);
    if (!userId) throw new AppError("NOT_SIGNED_IN", "Sign in to continue.");
    req.userId = userId;
    next();
  };

  /** Resolves the organization from its header and reads the role fresh, so removing someone takes effect on their next request. */
  const inOrganization = (permission: Permission): RequestHandler[] => [signedIn, async (req, _res, next) => {
    const organizationId = req.get("X-Organization-Id") ?? "";
    const membership = UUID.test(organizationId)
      ? await db.tenant(organizationId, (tx) => tx.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId: req.userId! } }, select: { role: true } }))
      : null;
    // The same answer whether it doesn't exist or isn't yours.
    if (!membership) throw new AppError("NOT_FOUND", "That organization doesn't exist, or you're not a member of it.");
    if (!can(membership.role, permission)) throw new AppError("FORBIDDEN", "Your role doesn't allow that. Ask an owner or admin.");
    req.tenant = { organizationId, role: membership.role };
    next();
  }];

  return { signedIn, inOrganization };
}
export type Access = ReturnType<typeof createAccess>;
