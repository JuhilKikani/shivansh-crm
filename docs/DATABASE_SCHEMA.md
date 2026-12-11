# Firestore database schema

Phase 1 reads active membership from `workspaces/{workspaceId}/users/{uid}`. Supported roles are `admin`, `sales_manager` and `sales_executive`. The first ruleset permits conversation and message reads by workspace administrators and managers or the assigned executive. Staff can read their own notifications. Client writes and direct Storage access are denied. The demo product and lead models use local in-memory repositories.

Phase 2 adds `followUps`, `productCategories`, private `assets`, `customerIdentities`, and file-operation rate-limit documents to the workspace. Customers, leads, conversations and follow-ups use `assignedTo`. Mutable business records use revision checks and a separate archive flag. Child `activity`, `notes`, `messages`, `versions` and `stageEvents` store history independently from parent document size. Active lead guards use a customer document ID. See [data management](DATA_MANAGEMENT.md).

Phase 2.3 adds optional lead purchase intent and optional instruction fields to versioned knowledge records and optional preview route and automation draft preferences to workspace settings. Internal conversation parents can store a bounded message preview. Existing documents require no migration.

Catalogue records add `driveUrl`, `externalUrl`, `language`, `approvedForSharing` and `internalNotes`. Product records add `imageUrls`, `drivePhotoUrl` and `catalogueUrl`. Existing asset references are preserved when Storage is disabled. Future message records can use a catalogue ID and exact URL snapshot for share history.

Planned paths are relative to `workspaces/{workspaceId}` except where stated. Use server timestamps in UTC, provider event time separately, stable string identifiers, controlled enums and `schemaVersion` on evolving documents. Use a monotonic revision on concurrent editable records. Organization reporting uses a configurable IANA timezone. Scope lookups to the workspace from verified membership.

| Path | Key fields and invariants |
| --- | --- |
| `users/{uid}` | Role, status, display name, queue visibility, invitation timestamps. Firebase Auth UID is the key. |
| `customers/{id}` | Account ID, Instagram-scoped user ID, username, name, optional phone/WhatsApp, city, brand, language, retention metadata. Account and scoped ID form the stable identity. |
| `conversations/{id}` | Customer/account IDs, Meta thread ID, mode and mode revision, assignment, latest customer message time, last activity, unread counter, state, safe display preview. |
| `conversations/{id}/messages/{id}` | Provider message ID or local intent reference, direction, actor, source, text, attachments by reference, timestamps and latest supported delivery or read status. |
| `conversations/{id}/notes/{id}`, `/drafts/{id}` | Author, text, timestamp and revision. Drafts additionally reference trigger, route and published evidence version. |
| `leads/{id}` | Customer and conversation IDs, contact snapshots as needed, all requirement fields from the [PRD](PRD.md), score rule version, priority, status, source, assignment, follow-up and stage dates. |
| `leads/{id}/stageEvents/{id}` | From/to, actor, timestamp and reason. |
| `activeOpportunities/{key}` | Account and customer keyed guard pointing to one active lead at launch. Create/release with stage transitions in a transaction. Confirm parallel opportunities with the owner before extending the key. |
| `products/{id}`, `catalogues/{id}` | Draft/publication state, version, locale, approved structured facts, public asset references and publication metadata. |
| `knowledgeBase/{id}`, `trainingExamples/{id}` | Category, locale, draft/published/archived state, active revision, facts or example, source and approval provenance. Keep immutable revisions in `versions` subcollections. |
| `comments/{id}`, `automations/{id}` | Account/media/comment IDs, created time and moderation/reply states. Rules include enabled status, scope, keyword, priority, approved content revision and mode. Resolve competing rules deterministically. |
| `aiProviders/{id}`, `aiProviders/{id}/models/{id}` | Provider type, enabled state, credential version reference, masked label, connection status and last success. Nested models hold discovery/capability data and validation timestamps. |
| `aiModelConfigurations/{id}`, `aiTaskConfigurations/{id}` | Primary/fallback references, capability version, provider-specific parameters, inheritance, limits and revision. Active version pointer published atomically. |
| `aiConfigurationHistory/{id}`, `aiPricing/{id}` | Immutable actor/timestamp/version snapshots without credentials or secret references. Pricing records contain effective dates, provider/model, billing units, currency and rate dimensions. |
| `aiUsageLogs/{attemptId}`, `aiSpendPeriods/{key}` | Request/attempt ID, purpose and optional attribution IDs, provider/model, tokens, latency, outcome, retry/fallback and pricing version. Period documents hold reservations, settled and uncertain totals per workspace/provider. |
| `webhookEvents/{id}`, `jobs/{id}`, `sendIntents/{id}`, `conversationLocks/{id}` | Dedupe identity, state, timestamps, retry/lease metadata and policy inputs. Send intents carry local key, payload reference, channel result and uncertainty state. |
| `notifications/{id}`, `auditLogs/{id}`, `settings/{id}` | Recipient/type/state and related entity ID. Server-written audit records contain actor, scope and sanitized changes. Settings include AI kill switch, policies and scoring revision. |
| `integrations/{id}`, `oauthStates/{id}` | Account ID, scopes, status, expiry, token reference, sync checkpoint. Server-only OAuth state is hashed, one-time and expiring. |
| `reportRollups/{id}`, `deletionJobs/{id}` | Date/dimension counts with watermarks. Deletion jobs track scoped purge steps and final verification. |

A server-private root index maps Meta account IDs to one active workspace binding per deployment. Storage paths use the workspace and record ID. Keep customer-supplied files private and place approved share assets on a separate distribution path.

## Queries, consistency and retention

Define composite indexes from query fixtures. Initial combinations include conversations by assignment/mode plus descending activity, leads by stage or assignee plus updated time and by status plus follow-up date, comments by account/media/status plus created time, notifications by recipient/read state plus created time and usage by provider/model/outcome plus recorded time. Page using the ordered field and document ID tie-breaker. Bind API cursors to the workspace and active filters. Cap page sizes and exclude large bodies, raw maps and unused fields from indexing.

Use deterministic IDs for messages, webhook events and notifications where stable source identity exists. Reserve spends and claim send intents transactionally. Restrict clients to approved projections and query shapes. Use Admin SDK with explicit authorization for mutations and server-private data.

Set TTL only where expiry semantics are understood and retain dedupe metadata for the full chosen replay horizon. Deletion jobs explicitly walk subcollections, generated summaries, private assets and projections, then verify completion. Design backups and restores to honor deletion records. See [Firestore TTL](https://firebase.google.com/docs/firestore/ttl) and [Firestore rules and queries](https://firebase.google.com/docs/firestore/security/rules-query).

## Phase 2.4 additive fields

- `workspaces/{id}` holds status, versioned company profile and company revision. `companyProfileVersions` stores profile snapshots.
- `workspaces/{id}/users/{uid}` remains authoritative. Its optional `owner` grant is server-managed. `workspaceMemberships/{uid}` is a private discovery index.
- `socialAccountRoutes/{key}` reserves a platform/account pair. Company collections `socialAccounts` and future `socialComments` store account-level metadata and comments. External customer identity includes company, platform and internal account ID.
- Products can have an optional item type and garment, customization, artwork, sampling, dispatch and ready stock fields. Blank stock and pricing stay unknown. Existing record IDs and catalogs are supported without migration.
- Leads keep their legacy source and can carry normalized optional attribution. Existing internal conversations remain internal. Future external events have explicit public or private visibility and provider identities.

## Phase 3 integration collections

The global `socialAccountRoutes` key covers platform, optional provider namespace and external account. Under each workspace, `socialAccounts` stores revisions and non-secret health, `integrationEvents` stores normalized jobs and due times, `externalIdentities` provides transactional customer uniqueness, and `socialComments` stores public thread projections. `conversations/{id}/messages` holds private message projections. `socialAccounts/{id}/sync/checkpoint` stores cursor and progress, `outgoingActions` stores send disposition and approved catalogue references, and `socialAccounts/{id}/credentials` is server-only. The global `integrationAuthorizationStates` collection stores expiring single-use OAuth digests. See [normalized message fields](UNIFIED_MESSAGE_SCHEMA.md).
