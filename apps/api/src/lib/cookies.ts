import type { CookieOptions, Request, Response } from "express";
import { ACCESS_TTL_SECONDS } from "./tokens";

const ACCESS = "pp_access";
const REFRESH = "pp_refresh";
/** Holds no secret. It lets the web server send signed-out visitors to the sign-in page without calling the API. */
const HINT = "pp_session";
const REFRESH_PATH = "/api/v1/auth";

export function readCookies(req: Request) {
  const all = new Map((req.headers.cookie ?? "").split(";").map((pair) => {
    const at = pair.indexOf("=");
    return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()] as const;
  }));
  return { access: all.get(ACCESS), refresh: all.get(REFRESH) };
}

export function createCookieWriter(secure: boolean) {
  const base: CookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/" };
  return {
    set(res: Response, session: { accessToken: string; refreshToken: string; expiresAt: Date }) {
      res.cookie(ACCESS, session.accessToken, { ...base, maxAge: ACCESS_TTL_SECONDS * 1000 });
      res.cookie(REFRESH, session.refreshToken, { ...base, path: REFRESH_PATH, expires: session.expiresAt });
      res.cookie(HINT, "1", { ...base, expires: session.expiresAt });
    },
    clear(res: Response) {
      res.clearCookie(ACCESS, base);
      res.clearCookie(REFRESH, { ...base, path: REFRESH_PATH });
      res.clearCookie(HINT, base);
    },
  };
}
export type CookieWriter = ReturnType<typeof createCookieWriter>;
