// Adds missing plans. With --overwrite, also resets existing plans to the values in plans.json.
import { existsSync, readFileSync } from "node:fs";
import { createDatabase } from "../src/index";

const envFile = new URL("../../../.env", import.meta.url).pathname;
if (existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL_SYSTEM;
if (!url) throw new Error("DATABASE_URL_SYSTEM is not set.");

interface PlanSeed { id: string; name: string; monthlyExecutionLimit: number | null; monthlyAiTokenLimit: number | null; activeWorkflowLimit: number | null; memberLimit: number | null }
const plans = JSON.parse(readFileSync(new URL("./plans.json", import.meta.url), "utf8")) as PlanSeed[];
const overwrite = process.argv.includes("--overwrite");

const db = createDatabase({ tenantUrl: url, systemUrl: url });
for (const { id, ...values } of plans) await db.system.plan.upsert({ where: { id }, create: { id, ...values }, update: overwrite ? values : {} });
await db.close();
console.log(`${plans.length} plans ${overwrite ? "applied" : "present"}.`);
