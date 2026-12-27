# API

**Available now:** Auth, `GET` and `PATCH /organization`, `GET /dashboard`, Health. The rest is the agreed design for later phases.

REST under `/api/v1`, JSON, validated with the schemas in `packages/contracts`. OpenAPI is generated from those schemas.

- **Organization**: signed-in routes act on the one in the `X-Organization-Id` header, after membership is checked.
- **Lists**: `?cursor=&limit=` (50 by default, 100 at most), returning `{ items, nextCursor }`.
- **Missing and forbidden rows** in another organization both answer 404.
- **Minimum role** is shown in the last column. Viewer means any member.

| Area | Endpoint | Purpose | Role |
| --- | --- | --- | --- |
| Auth | `POST /auth/register`, `/login`, `/logout`, `/refresh` | Session | Public |
| | `POST /auth/forgot-password`, `/reset-password`, `/verify-email` | Account recovery | Public |
| | `POST /auth/resend-verification`, `/auth/logout-everywhere` | New confirmation link; end every session | Signed in |
| | `GET` `PATCH /auth/me` | User, organizations, roles; change name | Signed in |
| Organization | `POST /organizations` | Create | Signed in |
| | `GET /organization` | Read | Viewer |
| | `PATCH /organization` | Rename, time zone | Admin |
| | `DELETE /organization` | Delete | Owner |
| Team | `GET /members` | List | Viewer |
| | `PATCH` `DELETE /members/:id` | Change role, remove | Admin |
| | `GET` `POST /invitations`, `DELETE /invitations/:id` | Invite, revoke | Admin |
| | `POST /invitations/accept` | Join | Signed in |
| Workflows | `GET /workflows`, `GET /workflows/:id` | Library, details | Viewer |
| | `POST /workflows`, `PATCH /workflows/:id`, `POST /workflows/:id/duplicate` | Create, rename, copy | Member |
| | `DELETE /workflows/:id` | Delete with history | Admin |
| | `GET /workflows/:id/draft` | Graph and revision | Viewer |
| | `PUT /workflows/:id/draft` | Save the whole graph; 409 if the revision is stale | Member |
| | `POST /workflows/:id/validate` | List problems by step | Viewer |
| | `POST /workflows/:id/publish`, `/pause`, `/resume` | Go live, stop, restart | Member |
| | `GET /workflows/:id/versions`, `POST …/versions/:versionId/restore` | History, restore to draft | Viewer, Member |
| Generator | `POST /generations`, `GET /generations/:id` | Draft from a sentence | Member |
| | `POST /generations/:id/answers` | Answer open questions | Member |
| | `POST /generations/:id/accept` | Open as an editable draft | Member |
| Executions | `POST /workflows/:id/executions` | Run, or test the draft | Member |
| | `GET /executions`, `GET /executions/:id` | History, details with steps | Viewer |
| | `GET /executions/:id/logs?after=` | Logs since a number | Viewer |
| | `POST /executions/:id/cancel`, `/retry` | Stop, continue from the failed step | Member |
| Approvals | `GET /approvals`, `GET /approvals/:id` | Pending and past | Viewer |
| | `POST /approvals/:id/decision` | Approve or reject, optional comment | Assigned |
| | `POST /approvals/:id/comments` | Comment | Member |
| Integrations | `GET /integrations` | List, never secrets | Viewer |
| | `POST /integrations`, `PATCH` `DELETE /integrations/:id` | Manage | Admin |
| | `POST /integrations/:id/test` | Make a real call and report it | Admin |
| | `GET /integrations/oauth/:provider/start`, `/callback` | Slack, Google | Admin |
| Data | `GET /collections`, `GET /collections/:id/records` | Browse saved records | Viewer |
| | `POST /collections`, `PATCH` `DELETE /collections/:id` | Manage | Member |
| Insight | `GET /dashboard?days=7,14,30`, `GET /analytics?from=&to=` | Aggregates | Viewer |
| Notifications | `GET /notifications`, `POST /notifications/read` | Own only | Viewer |
| Plan | `GET /subscription`, `GET /usage` | Plan, limits, usage | Viewer |
| | `POST /subscription/checkout` | 501 `BILLING_NOT_CONFIGURED` until a provider is set | Owner |
| Audit | `GET /audit-logs` | Who did what | Admin |
| Webhooks | `POST /hooks/:token` | Start a workflow; 202 with the execution id | Token |
| Health | `GET /health/live`, `/health/ready` | Process up; dependencies reachable | Public |

## Errors

```json
{ "error": { "code": "WORKFLOW_INVALID", "message": "2 steps need attention before publishing.",
  "details": [{ "nodeKey": "send_confirmation", "field": "to", "message": "Add a recipient." }],
  "requestId": "…" } }
```

401 not signed in, 403 role too low, 404 not found, 409 conflict, 410 link expired or used, 422 failed validation, 429 rate or plan limit, 503 dependency down.

## Real-time events

Join `organization` or `execution:<id>`. Events: `execution.updated`, `node.updated`, `execution.log`, `approval.created`, `approval.decided`, `notification.created`.
Each carries ids, status and `logId`, not step data.

## Internal routes

Not exposed by the proxy, and signed with `INTERNAL_SERVICE_SECRET`.

| Route | From → to |
| --- | --- |
| `POST /v1/generate` | api → ai |
| `POST /v1/agent/run` | worker → ai |
| `POST /tools/:name` | ai → worker, with the step's token |

## Workflow definition

What the builder saves and the generator produces. The database stores it as rows.

```json
{ "schemaVersion": 1,
  "nodes": [
    { "key": "contact_form", "type": "TRIGGER", "name": "Contact form submitted", "config": { "kind": "WEBHOOK" } },
    { "key": "email_valid", "type": "CONDITION", "name": "Is the email valid?",
      "config": { "match": "all", "rules": [{ "field": "contact_form.email", "operator": "is_email" }] } },
    { "key": "save_lead", "type": "DATABASE", "name": "Save the lead",
      "config": { "action": "insert", "collection": "Leads", "values": { "email": "{{contact_form.email}}" } } },
    { "key": "done", "type": "END", "name": "End", "config": {} } ],
  "connections": [
    { "source": "contact_form", "handle": "out", "target": "email_valid" },
    { "source": "email_valid", "handle": "true", "target": "save_lead" },
    { "source": "email_valid", "handle": "false", "target": "done" },
    { "source": "save_lead", "handle": "out", "target": "done" } ] }
```
