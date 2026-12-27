import { z } from "zod";

/** An empty line in .env means "not set". */
const optional = z.string().optional().transform((value) => value || undefined);

const apiEnv = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  API_PORT: z.coerce.number().int().default(4000),
  APP_URL: z.url(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  DATABASE_URL_TENANT: z.string().min(1),
  DATABASE_URL_SYSTEM: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: optional,
  SMTP_PASSWORD: optional,
  EMAIL_FROM: z.string().default("ProcessPilot <no-reply@localhost>"),
});
export type ApiEnv = z.infer<typeof apiEnv>;

/** Fails at start-up, naming every bad variable, instead of on the first request that needs one. Values are not printed. */
export function loadApiEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  const result = apiEnv.safeParse(source);
  if (!result.success) throw new Error(`Invalid environment:\n${result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  if (result.data.NODE_ENV === "production" && !result.data.APP_URL.startsWith("https://")) throw new Error("Invalid environment:\n  APP_URL: must use https in production");
  return result.data;
}
