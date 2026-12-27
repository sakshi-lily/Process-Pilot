# Decisions

What was decided, why, and what it costs. Phase 1 was approved on 25 December 2026 with five requirements, marked **(required)**.
To change a decision, add a new entry that replaces it; do not edit the old one.

## 1. PostgreSQL holds execution state; Redis carries jobs
A lost or restarted Redis delays work and never loses it. Cost: a database write on every step, and a sweeper to maintain.

## 2. Executions run immutable versions
Editing never changes a run in flight, and history shows the graph that ran. The database refuses edits to a published version.

## 3. Tenant isolation is enforced by the API and again by PostgreSQL
Row-level security plus foreign keys that include the organization. Cost: every tenant query runs in a transaction that sets the organization.
Code that runs before an organization is known uses a second role. `test/architecture.test.ts` fails if any other module imports it.

## 4. Node changes data; Python only thinks
One permission model, in one language. Cost: agent tools make a round trip to the worker.

## 5. AI providers are interchangeable (required)
The core application never names a provider.

- Node services call two routes of our own, `/v1/generate` and `/v1/agent/run`. Requests name a **job** (`generator` or `agent`), never a model. Responses use our schemas and our error codes: `AI_RATE_LIMITED`, `AI_UNAVAILABLE`, `AI_REFUSED`, `AI_INVALID_OUTPUT`.
- Inside the AI service one module, `models/registry.py`, turns a setting such as `anthropic:<model>` or `openai:<model>` into a Pydantic AI model. No other file may import a provider's package; a test enforces it.
- Each job has its own model and an optional fallback, tried on outage or rate limit, never on refusal or invalid output. Any server that speaks the OpenAI format works through a base URL.
- Prompts live beside the job, not the provider. The 20-prompt evaluation in Phase 4 runs against every configured provider, because swapping models is only free if quality is measured.
- Token usage is stored in one format with the model that produced it.

Cost: we use only features the providers share, chiefly structured output and tool calls. A provider-only feature needs a capability flag and a path for providers without it.
Later: an organization's own API key becomes a connector like any other, with no change to the core.

## 6. The Database step talks to an interface (required)
Phase 5 ships one implementation, collections stored in ProcessPilot. Customer databases follow without changing the engine or the builder.

```ts
interface DataSource {
  describe(): Promise<Table[]>;                       // fills the pickers in the builder
  find(table: string, filter: Filter, limit: number): Promise<Row[]>;
  insert(table: string, values: Row): Promise<Row>;
  update(table: string, filter: Filter, values: Row): Promise<number>;
  close(): Promise<void>;
}
```

- A connector is a folder and a registry line. `integrations.provider` is text checked against that registry, so a new connector needs no migration. This replaces the enum in the Phase 1 draft.
- Steps store a structured filter, never SQL, so the same step works on any source and cannot be injected into.
- For customer databases: credentials encrypted; the same private-address checks as the HTTP step; TLS required; a small connection pool per organization; statement timeout and row limit; read-only unless writing is switched on.
- The step editor builds its form from `describe()`, so a new source needs no new screen.

## 7. Plan limits are data (required)
The `plans` table is the only place a limit exists. No code compares a plan's name.

- `packages/db/prisma/plans.json` holds the starting values. `pnpm db:seed` adds missing plans and leaves existing ones alone, so an edit made in production survives a deploy. `pnpm db:plans` applies the file on purpose.
- Empty means unlimited. A changed limit takes effect on the next check, with no restart.
- **The numbers in that file are placeholders** until you set them. No prices are shown anywhere.

## 8. Prisma 7, pinned exactly
Version 8 became stable days before this was written and rewrites the query API. Version 7 is supported for 18 more months. Queries stay in repositories, so moving is contained.

## 9. Passwords use Argon2id from Node itself
Node 24 includes it, so there is no native package to compile or audit. 19 MiB, 2 passes. The parameters are stored with each hash; sign-in upgrades old ones.

## 10. Sessions
A 15-minute access token and a 30-day refresh token, both in `HttpOnly` cookies. Each refresh replaces the token.

- Using a replaced token signs out that whole session, because someone has a copy.
- For 10 seconds after a refresh the old token still works. Two tabs refreshing together would otherwise look like theft.
- Signing out stops refreshing at once. An access token already copied elsewhere lives for up to 15 minutes. Removing someone from an organization takes effect immediately, since membership is read on every request.

## 11. What sign-in reveals
Sign-in and password reset answer the same way, in about the same time, whether or not an account exists. Sign-up does say that an address is taken: hiding it
would leave honest people stuck, and it is limited to 10 attempts an hour for each address.

## 12. Days are calculated in Node
Charts group by day in the organization's time zone. Browsers still send old names such as `Asia/Calcutta`, which some PostgreSQL installations do not know. Node accepts
both, so it calculates where each day starts and PostgreSQL only counts.

## 13. Links in emails
Tokens go after the `#`, which browsers do not send to servers or other sites. Confirming an email takes a click, because mail scanners open links.
