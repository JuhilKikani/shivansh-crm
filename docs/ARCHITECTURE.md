# Architecture

## Phase 1 runtime

The Next.js shell uses server-side Firebase session verification and checks active workspace membership and page role. Local development without Firebase configuration uses synthetic fixtures on a loopback server. Authenticated Firebase sessions use an empty data state until production repositories are implemented. The mock repositories and integration interfaces have no live transport. Firebase Functions and Cloud Tasks enter the runtime when the Meta channel needs workers.

## Phase 2 CRM runtime

Firebase mode uses the authenticated CRM components inside the existing workspace shell. The same-origin Next.js Route Handlers verify the HttpOnly session cookie and derive workspace and role from server-backed membership. The repository applies record scope before queries and reads, then rechecks membership in mutation transactions. The demo branch still uses its independent local fixtures. Private uploads pass through a separate authenticated file route and are retrieved through the associated record’s permission check.

## Phase 2.1 Spark configuration

Firebase Auth and Firestore initialize independently of Storage. The administrator approves externally managed links, and the retrieval service returns only valid links for active, approved catalogue records matching a product or category. It does not fetch links or send messages.

## Components

| Runtime | Owns |
| --- | --- |
| Browser | Next.js UI with Tailwind, shadcn/ui and Lucide. Firebase Auth identity and workspace-scoped CRM requests. Future Firestore listeners must share the same scope. |
| Next.js on Vercel | Authenticated route handlers, authorization, DTO validation, admin configuration, uploads authorization and read APIs. Node runtime for Firebase Admin. |
| Firebase Functions | Public Meta webhook endpoint, task handlers, scheduled reconciliation, reminders and rollups. Separate runtime identities for ingress, credentials and workers where practical. |
| Cloud Tasks | Controlled concurrency and retry for ingest, history sync, evaluation and sends. Payloads carry workspace and operation references. |
| Firestore / Firebase Storage | Workspace records, immutable versions, send intent and audit. Private uploads in Storage with a separate approved sharing path. |
| Secret Manager | Meta signing and OAuth secrets, account tokens and provider credentials. Store version references in Firestore. |
| External APIs | Versioned Meta Instagram API, OpenAI Responses API and Anthropic Messages API behind server adapters. |

Scope all domain paths by company workspace and all channel credentials by verified connected account. Organize code around auth, inbox, integration, CRM, catalogue, training, automation and reporting. Share Zod schemas, domain policies and repositories between Next.js and Functions. Keep React, provider transports and channel transports out of domain rules.

```mermaid
flowchart LR
  Staff --> Web["Next.js on Vercel"]
  Web --> Data["Firebase Auth, Firestore and Storage"]
  Staff -. narrow live reads .-> Data
  Meta --> Ingress["Firebase webhook"]
  Ingress --> Data
  Data --> Dispatch["Outbox dispatcher"]
  Dispatch --> Queue["Cloud Tasks"]
  Queue --> Worker["Firebase workers"]
  Worker --> Data
  Worker --> Secrets["Secret Manager"]
  Worker --> AI["OpenAI / Anthropic adapters"]
  Worker --> Meta
```

## Inbound and backfill

Verify the webhook signature over raw bytes, normalize each envelope item, resolve the account to one workspace and durably record each event and dispatch intent before acknowledging. Deterministic event IDs and transactions absorb repeats. Enqueue after commit and run a sweeper to recover a failed enqueue. The task claims the event, upserts identities, conversation and message or comment, then schedules independent eligible work. Handle edits and read events as updates. Monotonic timestamps and provider IDs prevent older events from erasing newer state. Initial sync uses bounded cursors, upserts the same identities and never generates replies to imported material.

## Evaluation and outbound

Use a per-conversation lease with fencing and bounded expiry. Load the latest published knowledge and config, conversation mode and a minimum useful context. Invoke AI outside the transaction. Discard stale replies if a newer inbound message or mode revision supersedes the draft. The result may create a draft, update a lead, request handover or propose a send intent. Workers and staff share one channel policy evaluator.

Serialize send start and takeover through the conversation send gate. Immediately before dispatch, transactionally claim the unique intent and check the current conversation mode and revision, emergency switch and policy inputs. The send claim is the linearization point. A takeover cancels work that has yet to cross it; an already claimed request can be in flight when the takeover is acknowledged. Surface that state on the thread. Keep this interval short and reconcile abandoned claims. External requests run outside Firestore transactions.

An idempotency key covers the action, account and inbound target or user request. Persist Meta message IDs and correlate echoes where supported. A timeout or crash after possible acceptance becomes `unknown`. Reconcile via authoritative evidence or escalate for review. Retry only when the prior attempt is confirmed unsent. This protects against duplicate sends when a provider offers no reliable idempotency guarantee.

## Risks and tradeoffs

| Risk | Design response |
| --- | --- |
| Meta permission, quota, version or conversation ownership changes | Start review early, pin a tested version, use account-local pacing, feature flags and channel contract fixtures. |
| Out-of-order events and duplicate task execution | Deterministic keys, transactional claims, fencing, durable state and recoverable outbox. |
| Firestore fan-out, hotspots and full-text limitations | Cursor lists, bounded listeners, incremental rollups and explicit normalized field search. Assess full-text indexing against privacy and cost if needed. |
| Credential compromise or provider drift | Least privilege, versioned secrets, validated activation, periodic diagnostics and manual operation. |
| Unexpected bills or misleading generated content | Atomic spend reservation, approved facts, schema validation, release evaluations and kill switch. |

References [Firebase task queue functions](https://firebase.google.com/docs/functions/task-functions) and [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions).

## Phase 2.4 runtime

See the [company architecture](MULTI_COMPANY_ARCHITECTURE.md), [workspace switching](WORKSPACE_SWITCHING.md) and [omnichannel architecture](OMNICHANNEL_ARCHITECTURE.md). Firebase Admin routes take their repository root from the explicit authorized workspace. The browser preference only redirects legacy entry URLs. Phase 2.4 uses Firestore and Auth on Spark with external catalogue links.

## Shared integration engine

The server-only registry provides platform operations and capability guards. Verified account routes select the workspace. Firestore transactions enforce deduplication, connection revisions and queue leases during projection. See [adapter architecture](INTEGRATION_ADAPTER_ARCHITECTURE.md) and [event processing](EVENT_PROCESSING.md).
