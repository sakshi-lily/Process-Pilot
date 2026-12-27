import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../src/", import.meta.url).pathname;
const files = globSync("**/*.ts", { cwd: root }).map((name) => ({ name, text: readFileSync(root + name, "utf8") }));

test("only approved modules use the role that sees every organization", () => {
  const using = files.filter(({ text }) => /\bsystem\s*[.,}]/.test(text)).map(({ name }) => name).sort();
  // app.ts uses it for the health check alone. Adding a module here needs a decision in docs/DECISIONS.md.
  assert.deepEqual(using, ["app.ts", "modules/auth/auth.repository.ts"]);
});

test("environment variables are read in one place", () => {
  assert.deepEqual(files.filter(({ text }) => text.includes("process.env")).map(({ name }) => name), []);
});
