import { createLogger, loadApiEnv } from "@processpilot/config";
import { createDatabase } from "@processpilot/db";
import { Redis } from "ioredis";
import { createApp } from "./app";
import { createSmtpMailer } from "./lib/mailer";

const env = loadApiEnv();
const logger = createLogger(env.LOG_LEVEL, { service: "api" });
const db = createDatabase({ tenantUrl: env.DATABASE_URL_TENANT, systemUrl: env.DATABASE_URL_SYSTEM });
// Requests fail quickly while Redis is away, instead of queueing until it returns.
const redis = new Redis(env.REDIS_URL, { enableOfflineQueue: false, maxRetriesPerRequest: 1 });
redis.on("error", (error: Error) => logger.warn("redis unavailable", { error: error.message }));

const mailer = createSmtpMailer(env);
if (!mailer.configured) logger.warn("SMTP_HOST is not set: password reset and email confirmation are unavailable");

const server = createApp({ env, db, redis, mailer, logger }).listen(env.API_PORT, () => logger.info("listening", { port: env.API_PORT }));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info("stopping", { signal });
    // Finish open requests, then let go of connections. Give up after 10 seconds.
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(() => { void Promise.allSettled([db.close(), redis.quit()]).then(() => process.exit(0)); });
  });
}
