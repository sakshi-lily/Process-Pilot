// Creates .env from .env.example with freshly generated secrets. Never overwrites an existing .env.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
if (existsSync(".env")) { console.log(".env already exists; nothing changed."); process.exit(0); }
const secrets = { JWT_ACCESS_SECRET: 48, CREDENTIAL_KEY_V1: 32, INTERNAL_SERVICE_SECRET: 48 };
let text = readFileSync(".env.example", "utf8");
for (const [name, bytes] of Object.entries(secrets)) text = text.replace(`\n${name}=\n`, `\n${name}=${randomBytes(bytes).toString("base64")}\n`);
writeFileSync(".env", text, { mode: 0o600 });
console.log("Created .env for local development.");
