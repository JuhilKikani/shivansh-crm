# API reference

## Implemented Phase 2 endpoints

- `GET /api/crm/{resource}` lists 25 records. Options include `q` for normalized name prefix, `state`, `cursor`, and `customerId` or `assignedTo` where supported. Pass `id` for a single record, or `id` and `kind` for paged child history.
- `POST /api/crm/{resource}` takes an action. `save` accepts `data` and an optional `id` and expected `revision`. `archive` accepts an `id`, revision and archive flag. `notes` and `messages` accept a parent ID, a retry key and text. `read` is for personal notifications. `provision` accepts a verified account’s email on the users resource.
- `GET /api/crm/dashboard?days=30` returns authorized counts and date-cohort breakdowns.
- `POST /api/crm-files?resource=products&entityId=…&name=…` accepts bounded raw bytes with a matching MIME header. `GET /api/crm-files?id=…` returns a private file. `DELETE /api/crm-files?id=…` detaches and removes it.

Cross-origin mutations fail with 403. Schema errors return 400, stale revisions and duplicate identity claims return 409, and provider failures return a generic 503. All CRM responses are private and uncached.

## Planned external integration endpoints

Application paths are relative to `/api/v1/workspaces/{workspaceId}`. Use same-origin authenticated staff sessions for browser calls. Admin and salesperson actions enforce active membership and row-level access. All contracts are proposed for implementation and OpenAPI publication as features ship.

| Method and path | Role | Contract |
| --- | --- | --- |
| GET /dashboard, /reports | Staff | Date, assignment and source filters. Return scoped metrics, freshness and pagination as applicable. |
| GET /conversations, /conversations/{id}/messages | Staff | Cursor pagination, query filters, mode, assignment and thread history. |
| PATCH /conversations/{id} | Scoped staff | Update permitted assignment or mode with expected revision and reason. |
| POST /conversations/{id}/notes | Scoped staff | Add internal note with bounded text. |
| POST /conversations/{id}/drafts | Scoped staff | Request asynchronous copilot draft or summary. |
| POST /conversations/{id}/messages | Scoped staff | Queue manual text or approved catalogue/media reply. Accept `idempotencyKey`, expected mode revision and optional draft ID. |
| GET /leads | Staff | Filter by stage, owner, priority, source or due date. |
| POST /leads, PATCH /leads/{id} | Scoped staff | Create/reuse opportunity or update requirements, stage, assignment and follow-up with revision. |
| GET /comments | Staff | Filter by media and reply state. |
| POST /comments/{id}/replies | Scoped staff | Queue public or private reply, validate channel eligibility and enforce unique private reply. |
| GET /products, /catalogues, /knowledge | Staff | Return approved records and revisions. |
| POST /{resource}, PATCH /{resource}/{id}, POST /{resource}/{id}/publish | Admin | Resources include products, catalogues, knowledge, instructions and training examples. Use revision checks and immutable publication versions. |
| POST /assets/uploads | Admin | Authorize narrow, expiring upload with metadata and validate before publication. |
| GET /ai/providers, GET /ai/providers/{id}/models | Admin | Masked provider metadata and capabilities, with staleness and pagination. |
| PUT or DELETE /ai/providers/{id}/credential | Admin | Replace secret with write-only body or disconnect provider. Audit result. |
| PATCH /ai/providers/{id}, POST /ai/providers/{id}/test, POST /ai/providers/{id}/models/refresh | Admin | Enable or disable provider, test connection or start discovery refresh. |
| GET or PUT /ai/configuration, POST /ai/configuration/validate, POST /ai/configuration/restore | Admin | Global/task routes, fallback and settings. Validate candidate against connected providers. Restore a non-secret version with audit. |
| POST /ai/playground/runs, GET /ai/playground/runs/{id} | Admin | Submit synthetic message and one or two model configurations. Return result, usage, estimate and elapsed time. |
| GET /ai/usage, PUT /ai/pricing/{id}, PUT /ai/spending-limits | Admin | Usage filters and rollups, effective pricing version and atomic limit edits. |
| GET or PUT /automations/{id}, PATCH /settings/automation | Admin | Read or update rule, policies and emergency switch. |
| GET /integrations/instagram, POST /integrations/instagram/{action} | Admin | Health, OAuth start, sync or disconnect. OAuth callback at `/api/v1/integrations/instagram/callback` checks state and session. |
| GET /team, POST /team/invitations, PATCH /team/{uid} | Admin | Scoped invitations, role and active status. |
| GET /notifications, PATCH /notifications/{id} | Recipient | List and mark read. |
| GET /audit, POST /customers/{id}/deletion-jobs | Admin | Sanitized audit filters and asynchronous deletion workflow. |
| GET /operations/{id} | Scoped staff | Status of an authorized async action and sanitized failure code. |

Reads return JSON with opaque `nextCursor` for paged lists. Async commands return HTTP 202 and an operation ID. Use a stable error envelope `{code, message, correlationId}`, 401 for missing identity, 403 for role or permission, 404 for unavailable resources, 409 for stale revision, conflicting idempotency payload or channel policy conflict, 422 for invalid input or unsupported model settings, and 429 for throttling. Bind idempotency keys to actor/workspace/action plus payload fingerprint. Omit credential values, provider stack traces and raw webhook payloads from responses.

Meta webhook GET and POST use a dedicated Firebase HTTPS endpoint. Cloud Tasks worker endpoints use IAM-authenticated invocation with record references. Client apps cannot invoke either worker path as a staff action.

## Phase 2.4 API workspace context

All authenticated CRM, database-health and file requests require exactly one `workspace` query parameter. Session creation discovers authorized memberships. Mutations require the configured trusted origin. Missing context returns 400 and denied membership returns 403. Inaccessible resource IDs produce the scoped missing-record response.

| Method and path | Purpose |
| --- | --- |
| `GET /api/companies?workspace={id}` | Discover the caller's authorized company memberships |
| `POST /api/companies?workspace={id}` | Owner create/status or admin profile update with validated input and revisions |
| `POST /api/workspace-selection?workspace={id}` | Verify active membership and remember the workspace for legacy URLs |

## Phase 3 read paths

The authenticated CRM API supports workspace-scoped connected-account labels and account filtering on Inbox queries. The account field identifies an account within the selected workspace. Account secrets and integration payloads have no public endpoint. Administrator recovery uses a company-authorized server action that only runs against an eligible synthetic emulator workspace.
