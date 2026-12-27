# ProcessPilot

Describe it. Automate it. Scale it.

**Status: Phase 2 of 9.** Accounts, organizations, dashboard, settings and the start page. The workflow builder is Phase 3.

## Run it locally

You need Node 24, pnpm 10 and Docker.

```sh
pnpm env:init      # creates .env and generates its secrets
pnpm install       # writes pnpm-lock.yaml the first time; commit it
pnpm services      # PostgreSQL, Redis and a local mail catcher
pnpm db:migrate
pnpm db:seed       # adds the plans
pnpm dev
```

Open <http://localhost:3000>. Emails the app sends appear at <http://localhost:8025>.

## Test it

```sh
pnpm test:db       # rebuilds a separate test database, checks it against the Prisma schema, tests its rules
pnpm test          # colour contrast, shared logic, and the API against real PostgreSQL and Redis
pnpm typecheck
```

## Change plan limits

Edit the `plans` table; it applies at once. To set them from the repository, edit `packages/db/prisma/plans.json` and run `pnpm db:plans`.
An empty value means unlimited. The current numbers are placeholders.

## Read

| | |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Services, data model, execution engine, AI, security, versions |
| [Decisions](docs/DECISIONS.md) | What was chosen, why, and what it costs |
| [API](docs/API.md) | Endpoints, roles, errors |
| [Design system](docs/DESIGN_SYSTEM.md) | Identity and interface rules |
| [Roadmap](docs/ROADMAP.md) | Phases and their exit tests |
| [Phase 2 report](docs/PHASE_2.md) | What works, what was tested and how, what is left |
