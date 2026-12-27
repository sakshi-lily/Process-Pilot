# Phase 2 report

## Works

- **Accounts**: sign up, sign in, sign out, sign out everywhere, email confirmation, password reset.
- **Sessions**: short access tokens renewed silently, rotating refresh tokens, a reused token ends the session.
- **Organizations**: created at sign-up, name and time zone editable by owners and admins, changes audited, isolation by API and database.
- **Dashboard**: totals, daily trend, latest executions and recent workflows, from stored rows, by the organization's own days. Loading, empty and error states.
- **Pages**: start page, five account pages, dashboard, settings, not found, error. Desktop, tablet and phone.
- **Foundation**: two migrations, seed, structured logs with secrets removed, one error format, start-up checks of the environment.

## Tested, and how

The environment this was written in could not download packages. Express, Zod, jose, React, Tailwind CSS, PostgreSQL 16 and Redis 7 were present and used
for real. **Next.js, Prisma, ioredis, Nodemailer and lucide-react were not**, and small stand-ins took their place.

| Check | Result |
| --- | --- |
| Database rules in SQL, on the real migrations | 24 passed |
| 60 parallel starts against a limit of 25; 40 workers for one step | Exactly 25; exactly 1 |
| API over HTTP, against PostgreSQL and Redis | 25 passed |
| Shared logic: roles, time zones, input | 3 passed |
| Account, dashboard and settings flows in Chrome | Passed, no page errors |
| Sideways scrolling at 820 and 375 px | None |
| Colour contrast | 31 pairings passed |

**Still to confirm on a machine with network access**, in this order:

1. `pnpm install` resolves, and `pnpm db:check` reports no difference. The first migration was generated outside Prisma to its naming rules, and this command compares the two.
2. `pnpm test:db && pnpm test` pass with the real Prisma client and ioredis.
3. `pnpm typecheck && pnpm build` pass with the real Next.js.
4. An email reaches the local mail catcher.

Phase 2 is not finished until these pass.

## Not yet

- **New workflow** on the empty dashboard is switched off, and says why, until Phase 3.
- The sidebar lists only pages that exist. Each phase adds its own.
- The start page describes the finished product. Do not publish it before the features exist.
- The Content Security Policy does not yet limit scripts; that comes with nonces in Phase 9.
