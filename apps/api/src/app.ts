import type { ApiEnv, Logger } from "@processpilot/config";
import type { Database } from "@processpilot/db";
import express, { Router } from "express";
import type { Redis } from "ioredis";
import { createCookieWriter } from "./lib/cookies";
import type { Mailer } from "./lib/mailer";
import { createRateLimiter } from "./lib/rate-limit";
import { createAccessTokens } from "./lib/tokens";
import { createAccess } from "./middleware/access";
import { errorHandler, notFound } from "./middleware/errors";
import { requestContext } from "./middleware/request-context";
import { sameOrigin } from "./middleware/same-origin";
import { createAuthRepository } from "./modules/auth/auth.repository";
import { authRoutes } from "./modules/auth/auth.routes";
import { createAuthService } from "./modules/auth/auth.service";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { healthRoutes } from "./modules/health/health.routes";
import { organizationRoutes } from "./modules/organization/organization.routes";

export interface AppDependencies { env: ApiEnv; db: Database; redis: Pick<Redis, "eval" | "ping">; mailer: Mailer; logger: Logger }

/** Builds the app from its dependencies and starts nothing, so tests can pass their own. */
export function createApp({ env, db, redis, mailer, logger }: AppDependencies) {
  const tokens = createAccessTokens(env.JWT_ACCESS_SECRET);
  const access = createAccess(db, tokens);
  const auth = createAuthService({ repo: createAuthRepository(db), tokens, mailer, appUrl: env.APP_URL.replace(/\/$/, "") });

  const v1 = Router();
  v1.use("/health", healthRoutes({ postgres: () => db.system.$queryRaw`SELECT 1`, redis: () => redis.ping() }));
  v1.use(sameOrigin(env.APP_URL));
  v1.use("/auth", authRoutes({ service: auth, access, limit: createRateLimiter(redis), cookies: createCookieWriter(env.APP_URL.startsWith("https://")) }));
  v1.use("/organization", organizationRoutes({ db, access }));
  v1.use("/dashboard", dashboardRoutes({ db, access }));

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.use(requestContext(logger));
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1", v1);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
