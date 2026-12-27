import { createHash, randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";

export const ACCESS_TTL_SECONDS = 15 * 60;

export const randomToken = () => randomBytes(32).toString("base64url");
/** Tokens are long and random, so a fast hash is enough. Only the hash is stored. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function createAccessTokens(secret: string) {
  const key = new TextEncoder().encode(secret);
  const names = { issuer: "processpilot", audience: "processpilot-api" };
  return {
    sign: (userId: string) => new SignJWT().setProtectedHeader({ alg: "HS256" }).setSubject(userId)
      .setIssuer(names.issuer).setAudience(names.audience).setIssuedAt().setExpirationTime(`${ACCESS_TTL_SECONDS}s`).sign(key),
    /** The user id, or null when the token is missing, altered or expired. */
    verify: async (token: string | undefined) => {
      if (!token) return null;
      try { return (await jwtVerify(token, key, { ...names, algorithms: ["HS256"] })).payload.sub ?? null; } catch { return null; }
    },
  };
}
export type AccessTokens = ReturnType<typeof createAccessTokens>;
