# Architecture

Approved on 25 December 2026. Reasons and trade-offs are in [DECISIONS.md](DECISIONS.md), including the five requirements set at approval.

## 1. The shape of the system

```mermaid
flowchart LR
  B[Browser] -->|HTTPS and WebSocket| P[Reverse proxy]
  X[External systems] -->|webhooks| P
  P --> W[web<br/>Next.js]
  P --> A[api<br/>Express, Socket.IO]
  A --> D[(PostgreSQL)]
  A --> R[(Redis)]
  R --> K[worker<br/>BullMQ, node handlers]
  K --> D
  K -->|run agent| I[ai<br/>FastAPI]
  A -->|draft workflow| I
  I -->|request a tool| K
  I --> L[LLM provider]
  K --> E[Email, HTTP, Slack, Sheets]
```

| Service | Owns | Must never |
| --- | --- | --- |
| **web** (Next.js) | Pages, builder, forms | Query the database or hold a secret |
| **api** (Express) | Auth, permissions, validation, all writes users make, live updates | Call customer systems or run steps |
| **worker** (Node) | Running steps, retries, timers, tools, decrypting credentials | Accept public traffic |
| **ai** (FastAPI) | Turning language into structured data; the agent loop | See credentials, touch tenant tables, or cause a side effect itself |

Why two languages: the Python agent libraries are the reason for Python, so Python does only that.
Everything that changes customer data goes through one Node codebase with one permission model.

### Four decisions the rest depends on

1. **PostgreSQL is the truth about executions; Redis only carries work.** Losing Redis delays executions. It does not lose them.
2. **An execution runs an immutable version.** Editing a workflow never changes one in flight, and history shows the graph that really ran.
3. **Isolation is enforced twice**: by the API, then by the database.
4. **The model proposes, code decides.** Model output is validated data. It cannot publish, run, or reach a tool nobody allowed.

## 2. Folder structure

```
processpilot/
├─ apps/
│  ├─ web/                    Next.js App Router
│  │  └─ src/
│  │     ├─ app/(marketing)/  landing
│  │     ├─ app/(auth)/       login, register, forgot, reset, invite
│  │     ├─ app/(app)/        the 12 signed-in pages, one shared shell
│  │     ├─ features/         builder, generator, executions, approvals, analytics …
│  │     └─ lib/              API client, socket client, session
│  ├─ api/                    Express
│  │  └─ src/
│  │     ├─ modules/<name>/   routes → service → repository, tests beside them
│  │     ├─ middleware/       auth, tenant, role, validation, rate limit, errors
│  │     └─ realtime/         Socket.IO rooms and Redis subscriber
│  └─ worker/                 BullMQ
│     └─ src/
│        ├─ engine/           claim, run, advance, sweep
│        ├─ nodes/<type>/     one handler for each node type
│        ├─ integrations/     provider adapters
│        └─ tools/            internal tool gateway for agents
├─ services/ai/               FastAPI: generator/, agent/, tests/
├─ packages/
│  ├─ contracts/              Zod schemas: workflow definition, node configs, API, events
│  ├─ workflow-core/          pure graph logic: validate, next steps, expressions
│  ├─ db/                     Prisma schema, migrations, tenant-scoped client
│  ├─ ui/                     tokens, brand, shared components
│  └─ config/                 TypeScript, ESLint, environment parsing, logger
├─ infra/                     Dockerfiles, Compose files, deploy scripts
├─ design/                    design direction page
└─ docs/
```

`workflow-core` has no I/O. The browser and the server run the same validation, so the builder cannot
show a workflow as valid that the API rejects. `contracts` is the only place a shape is defined: Python models are
generated from its JSON Schema and CI fails if they drift.

## 3. Data model

[`schema.prisma`](../packages/db/prisma/schema.prisma) defines the tables;
the [`tenant_isolation` migration](../packages/db/prisma/migrations/20261225000100_tenant_isolation/migration.sql) adds what Prisma cannot express.

```mermaid
erDiagram
  User ||--o{ OrganizationMember : joins
  Organization ||--o{ OrganizationMember : has
  Organization ||--o{ Workflow : owns
  Workflow ||--o{ WorkflowVersion : "versioned as"
  Workflow ||--o| WorkflowTrigger : "started by"
  WorkflowVersion ||--o{ WorkflowNode : contains
  WorkflowVersion ||--o{ WorkflowConnection : contains
  WorkflowVersion ||--o{ WorkflowExecution : "run as"
  WorkflowExecution ||--o{ NodeExecution : records
  WorkflowNode ||--o{ NodeExecution : "run as"
  WorkflowExecution ||--o{ ExecutionLog : writes
  NodeExecution ||--o| ApprovalRequest : "may wait on"
  ApprovalRequest ||--o{ ApprovalComment : has
  Organization ||--o{ Integration : connects
  Integration ||--o| Credential : "secured by"
  Organization ||--o{ DataCollection : stores
  DataCollection ||--o{ DataRecord : contains
  Organization ||--o| Subscription : has
  Plan ||--o{ Subscription : defines
  Organization ||--o{ UsageRecord : counts
  Organization ||--o{ AuditLog : records
```

All 15 tables in the brief are there. Eleven are added, because a requirement has nowhere to live without them:

| Added | Needed for |
| --- | --- |
| Session, VerificationToken | Logout that works, refresh rotation, password reset |
| Invitation | Team invitations |
| WorkflowTrigger | Webhook lookup and schedules |
| ExecutionLog | Execution logs, and catching up after a dropped socket |
| ApprovalComment | Comments on approvals |
| DataCollection, DataRecord | Somewhere for the Database step to save a lead |
| Notification | The Notification step |
| WorkflowGeneration | AI drafts, their cost, and what the user accepted |
| Plan | Limits as data, not constants |

**Tenant isolation.** Each request opens a transaction, sets the organization, and queries as a role that is subject to
row-level security. If code forgets to set it, queries return nothing. Child rows reference parents by
`(organization_id, id)`, because foreign-key checks bypass row-level security and would otherwise accept another tenant's id.
Sign-in, webhook lookup and recovery run before an organization is known. They use a second role, confined to
named modules by a test.

## 4. Workflow execution

### Life of an execution

```mermaid
stateDiagram-v2
  [*] --> Queued: trigger accepted, usage reserved
  Queued --> Running
  Running --> Waiting: only delays, retries or approvals left
  Waiting --> Running: timer fires or person decides
  Running --> Succeeded
  Running --> Failed
  Running --> TimedOut: deadline passed
  Waiting --> TimedOut
  Queued --> Cancelled
  Running --> Cancelled
  Waiting --> Cancelled
```

Each step is its own BullMQ job, carrying only ids:

1. **Claim.** `UPDATE … SET status='RUNNING' WHERE id=? AND status='QUEUED'`. If no row changes, another worker has it: stop.
2. **Run** the handler outside any transaction, with a timeout and a renewed lease.
3. **Advance**, in one transaction that locks the execution: save the result, resolve outgoing edges, create the next step rows as `QUEUED`.
4. **Enqueue** after commit, with a job id made from the step id and attempt, so enqueuing twice is harmless.

A **sweeper** runs every 30 seconds and re-enqueues steps that are queued with no job, past their wake time, or
holding an expired lease. This covers a crash at any point above, and a lost Redis.

### Rules

- **Graph**: one trigger, no cycles, every step reachable, every path ends at End. Loops are not in the brief and not in version 1; steps that work on lists take the whole list.
- **Branching**: the path not taken is marked `SKIPPED`. A step where paths meet runs once, when every incoming path is resolved and at least one was taken.
- **Retries**: 3 attempts by default, exponential backoff with jitter. Only for errors that may pass: timeouts, network errors, 408, 429 (honouring `Retry-After`) and 5xx. A 400 or a bad credential fails at once. The engine counts attempts; BullMQ's own retries are off, so there is one authority.
- **Delays and approvals** hold no job and no connection. They are rows with a wake time, so they survive deploys.
- **Failure** stops the execution. A person can retry from the failed step; finished steps are not repeated.
- **Timeouts**: 30 seconds per step by default, and one deadline for the whole execution that excludes time spent waiting.

### An honest limit

Exactly-once is impossible when the other side is someone else's server. If a worker dies after an email is
accepted but before the result is saved, nobody can know from here whether it went out. Each handler therefore declares whether it is safe
to repeat. HTTP steps send an `Idempotency-Key`. Steps that are not safe stop with `OUTCOME_UNKNOWN` and ask a person,
rather than risk sending twice.

### Expressions

Steps read earlier output with `{{validate_contact.email}}`: path lookup and a short list of functions. No JavaScript is
evaluated. Conditions are structured data (`field`, `operator`, `value`, combined with all/any).

## 5. AI

The core application does not know which provider is in use. It asks for a job, `generator` or `agent`; the AI service picks the model from
settings. OpenAI, Anthropic and any server that speaks the OpenAI format can be switched or combined without touching the application. See decision 5.

| | Workflow generator | Agent step |
| --- | --- | --- |
| Library | Pydantic AI | LangGraph for the loop, Pydantic AI for each model call |
| Input | A sentence, plus the names of the organization's integrations and collections | Instructions and mapped input |
| Output | A workflow definition | An object matching the step's output schema |
| Tools | None | Those ticked on the step, and no others |
| Limits | 2 repair attempts | Steps, tokens and seconds; all required |

### Sentence to workflow

1. The API stores the request and calls the AI service.
2. The model fills a schema: trigger, steps, connections, assumptions, open questions.
3. `workflow-core` validates it with the same code the builder uses. Errors go back to the model, at most twice.
4. If something essential is missing, such as who the operations team is, the user is asked. The model does not guess an address.
5. The draft opens in the builder, with assumptions listed and incomplete steps marked.
6. Only a person can publish or run. The generator has no route that does either.

### Agent step

LangGraph decides what comes next. It cannot perform anything: each tool call goes to the worker's gateway
with a short-lived token naming the execution, step and allowed tools. The gateway checks permission, limits and arguments,
runs the tool, and stores the result by call id. State is checkpointed after each turn, so a retry continues and does not
repeat finished calls. Tool errors return to the model as data; three in a row fail the step.

**Prompt injection.** Text from emails, forms and web responses is treated as hostile. It is passed as data, apart from
instructions, but the real protection is that permission is checked outside the model. A hijacked agent can still only use
the tools on that step. Tools that send or write can require approval.

## 6. Security

| Risk | Control |
| --- | --- |
| Stolen session | 15-minute access JWT; rotating refresh token stored as a hash; reuse revokes the family. Both in `HttpOnly`, `Secure`, `SameSite=Lax` cookies, with an Origin check on writes |
| Password attacks | Argon2id; rate limits by account and address; sign-in and reset reply the same whether or not an email exists |
| Role misuse | One permission table, checked in the API on every route. The interface reads the same table to hide what you cannot do |
| HTTP step reaching our own network | Resolve DNS, reject private, loopback and metadata addresses, connect to the checked address, re-check each redirect |
| Leaked integration secrets | AES-256-GCM with a versioned key; decrypted only in the worker; redacted from logs; no route returns them |
| Forged webhooks | Unguessable URL stored as a hash; optional HMAC signature; body limit; event id deduplication |
| Runaway cost | Usage reserved atomically before an execution starts; agent limits; per-organization rate limits |
| Next.js bypass bugs | Next.js middleware only redirects. The API authorizes |

### Roles

| | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| See workflows, executions, analytics | Yes | Yes | Yes | Yes |
| Create, edit, test, publish, run | Yes | Yes | Yes | No |
| Decide approvals | Assigned | Assigned | Assigned | No |
| Integrations, delete workflows | Yes | Yes | No | No |
| Invite, change roles | Yes | Yes, except Owner | No | No |
| Plan, transfer, delete organization | Yes | No | No | No |

An approval assigned to a role can be decided by that role or higher.

## 7. Integrations

Every provider implements one interface: `configSchema`, `credentialSchema`, `test()`, `actions`, `redact()`. Adding one is a
folder and a registry line. Version 1 has HTTP, webhooks and SMTP. Customer databases use the same registry, through the `DataSource` interface in decision 6. Slack and Google Sheets appear as *Not configured* until their OAuth
credentials are set. They never pretend to connect.

## 8. Real-time

The worker publishes to Redis after commit; the API relays to rooms for the organization and the execution, having checked membership when
the socket joined. Messages carry ids, status and a log number. After a dropped connection the client asks
for everything since the last number it saw. Pages also work with sockets blocked: they poll every 10 seconds.

## 9. Deployment

One EC2 host running Docker Compose behind Caddy; RDS for PostgreSQL; S3 for exports and step output over 256 KB; Redis on the
host with append-only persistence, since PostgreSQL can rebuild the queue. GitHub Actions tests, builds, pushes to ECR using OIDC
(no stored AWS keys), migrates, then replaces containers. Every service is stateless, so moving to ECS and ElastiCache later is an infrastructure change only.
A single host means short downtime if it fails.

## 10. Versions

Checked 25 December 2026. The first `pnpm install` writes `pnpm-lock.yaml`, which fixes every exact version. Commit it.

| Package | Pin | Why this one |
| --- | --- | --- |
| Node.js | 24 LTS | Supported until April 2028; 26 only became LTS this autumn |
| Next.js | ≥ 16.5.2, 16.x | 16.5.1 and earlier have eight published vulnerabilities |
| React | 19.2 | Required by Next.js 16 |
| **Prisma** | **7.10, pinned exactly** | See below |
| React Flow | `@xyflow/react` 13.1 | Version 12 has a different store API; starting on 13 avoids a rewrite |
| BullMQ | 6.8 | Schedules use Job Schedulers; `ioredis` must now be installed separately |
| ioredis | 6.1 | |
| Nodemailer | 10.6 | 11 came out three days before this was written |
| lucide-react | 1.x | |
| Express, Zod, jose, Tailwind CSS, TypeScript | 5, 4, 6, 4, 6.0 | The code was run or compiled with these |
| Zustand, Socket.IO | 5, 4 | Added in Phases 3 and 7; check then |
| Python | 3.13 | |
| Pydantic AI | 2.x | Stable since June 2026 |
| LangGraph | 1.2 | 1.2.24 was the latest found |
| PostgreSQL | 16 or later | The rules here were tested on 16 |
| Redis | 7.2 or later | `noeviction` is required |

**Prisma 7, not 8.** Version 8 became stable within the last few days. Its query API is a rewrite, and it is what `npm install prisma`
now gives you. Version 7 keeps getting fixes for 18 months. Queries sit behind repositories, so moving later is contained. Never use
`prisma@latest` in this repository.

Sources: [Next.js security release](https://nextjs.org/blog/december-2026-security-release), [Prisma 8.0.1](https://newreleases.io/project/github/prisma/orm/release/v8.0.1), [Prisma release status](https://www.prisma.io/docs/prisma-orm/release-status), [React Flow](https://reactflow.dev/whats-new), [BullMQ](https://docs.bullmq.io/changelog), [Node.js](https://nodejs.org/about/releases/), [Pydantic AI](https://pydantic.dev/docs/ai/project/version-policy/), [LangGraph](https://simple-repository.app.cern.ch/project/langgraph).
