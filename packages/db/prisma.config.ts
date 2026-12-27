import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

const envFile = new URL("../../.env", import.meta.url).pathname;
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Read directly, not with env(), so `prisma generate` works during install, before .env exists.
  datasource: { url: process.env.DATABASE_URL_MIGRATE ?? "" },
});
