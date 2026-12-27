// Rebuilds the processpilot_test database, applies every migration and runs the SQL rule tests.
// Uses the Postgres container from infra/compose.dev.yml, so no local psql is needed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
const psql = (database, input) => execFileSync("docker",
  ["compose", "-f", "infra/compose.dev.yml", "exec", "-T", "postgres", "psql", "-U", "postgres", "-d", database, "-v", "ON_ERROR_STOP=1", "-q"],
  { input, stdio: ["pipe", "inherit", "inherit"] });
const testUrl = (name) => { const url = new URL(process.env[name]); url.pathname = "/processpilot_test"; return url.href; };

psql("postgres", "DROP DATABASE IF EXISTS processpilot_test WITH (FORCE); CREATE DATABASE processpilot_test;");
const env = { ...process.env, DATABASE_URL_MIGRATE: testUrl("DATABASE_URL_MIGRATE"), DATABASE_URL_SYSTEM: testUrl("DATABASE_URL_SYSTEM") };
for (const task of ["migrate", "check"]) execFileSync("pnpm", ["--filter", "@processpilot/db", task], { env, stdio: "inherit" });
psql("processpilot_test", readFileSync("packages/db/test/database_rules.test.sql"));
execFileSync("pnpm", ["--filter", "@processpilot/db", "seed"], { env, stdio: "inherit" });
