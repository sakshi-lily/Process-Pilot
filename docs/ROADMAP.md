# Roadmap

A phase is finished when its exit test passes, not when its screens exist. Each ends with a report and your approval.

| Phase | Builds | Exit test |
| --- | --- | --- |
| **1. Architecture** (done) | Documents, schema, design system | Database rules and contrast tests pass |
| **2. Foundation** (written, see [phase report](PHASE_2.md)) | Monorepo, local database and Redis, first migration, auth, organizations, app shell, landing page, dashboard | Register, reset a password, sign in and see a real empty dashboard. A stolen refresh token is rejected |
| **3. Builder** | Workflow library, canvas, all 10 configuration panels, validation, save, versions, undo and redo | Build the contact-form workflow, reload, find it identical. Two tabs saving at once: the second is told |
| **4. Generator** | AI service, schema-bound drafting, questions, review | Both sentences in the brief give valid drafts. 20 test prompts scored on every change, against two providers. No path to run without a click |
| **5. Engine** | Triggers, queue, claim and advance, retries, timers, sweeper, logs. HTTP, Email, Condition, Delay, Database, Notification, End | The contact-form workflow really sends mail. Kill the worker mid-execution: it finishes, with nothing repeated |
| **6. Agents and integrations** | Agent step, tool gateway, credentials, Slack, Google Sheets | An injected instruction in a form cannot use a tool that was not allowed |
| **7. People and live view** | Approvals, execution pages, live updates | Approve in one browser and watch it resume in another. Survives a restart while waiting |
| **8. Organization and insight** | Analytics, team management, invitations, plan limits, billing interface | Every route tried as each role. One execution past the plan's limit is refused, and raising the limit in the database allows it |
| **9. Release** | End-to-end and load tests, security review, images, pipeline, AWS runbook | A clean machine runs it from the README. A backup is restored |

Two ordering choices:

- **Tenant isolation and role checks start in Phase 2**, not Phase 8. Adding them after six phases of queries is how data leaks. Phase 8 adds the screens.
- **The canvas arrives before the engine**, so in Phases 3 and 4 the Run and Publish buttons say the engine is not available yet. They do not pretend.
