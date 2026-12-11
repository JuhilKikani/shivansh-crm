# Phase 3 implementation report

11 December 2026 ? Shared omnichannel integration engine

## Source recovery and preflight

The repository root resolves to the Shivansh CRM directory. GitHub identifies `JuhilKikani/shivansh-crm` as private. The annotated `phase-2.5-stable` tag resolved locally and remotely to `1dfbc8bf051c87f37e0dfadbcf4a56d64f086520`. A fresh private clone resolved the same commit and tree. The baseline sensitive-file review found no committed credentials or customer exports. Read-only inspection of Shivansh Embro did not find the exact category labels DTF Printing, Screen Printing or Puff Printing.

## Architecture and files

The baseline already had independent company sessions and URLs, role-scoped CRM, branded company navigation, a three-panel Inbox, a platform capability contract and an account routing registry. It lacked a shared durable integration queue, projections, credential vault and send policy gateway.

| Area | Files and changes |
| --- | --- |
| Provider contracts | `src/lib/integrations/channels.ts`, `adapter-registry.ts` and `synthetic-adapter.ts` define the contracts, capability gates and emulator fixture provider. |
| Account ownership and access | `src/lib/firebase/social-routing.ts`, `src/lib/integrations/security.ts`, `credential-vault.ts` and `oauth-flow.ts` handle routing, connection revision, raw request verification, encryption and one-use state. |
| Inbound engine | `event-engine.ts` and `synchronization.ts` implement transactional work claims, replay-safe projections, recovery and resumable account pages. |
| Outbound and CRM | `outgoing.ts`, `policy.ts`, `src/lib/crm/resources.ts` and the CRM repository and route validate capabilities, controls, catalogue links, safe account display and Inbox filters. |
| Interfaces | `src/features/integration-operations.tsx`, `integration-recovery.ts`, `settings.tsx`, `workspace-page.tsx`, `crm-inbox.tsx` and `crm-client.ts` add bounded diagnostics, recovery, filters and public comment reads. |
| Verification | `tests/unit/integration-security.test.ts`, `tests/rules/integration-engine.test.ts`, `tests/rules/integration-actions.test.ts` and the existing desktop and mobile workflow in `tests/auth/phase24-companies.mjs`. |

The engine stores workspace-scoped event work, identities, comments, sync checkpoints, credentials and synthetic outgoing dispositions. Account routing and hashed authorization-state lookups use global server-only collections. Existing manual CRM writes and Firestore access rules continue through their original paths. See [data schema](DATABASE_SCHEMA.md) and [event processing](EVENT_PROCESSING.md).

## Acceptance evidence

| Check | Result |
| --- | --- |
| ESLint and strict TypeScript | Passed |
| Vitest unit suite | 27 passed |
| Firestore and Storage rules on emulators, including synthetic integration | 8 passed |
| Auth and Firestore emulator CRM regression with Edge | Passed on authenticated desktop and mobile |
| Demo Mode Playwright | 2 passed on desktop and mobile |
| Optimized Next.js build | Passed |

The authenticated regression covered session expiry and restart behavior, sign-in and sign-out, workspace selection, independent tabs and company-scoped reads and writes. It exercised Dashboard, Inbox, Leads, Follow-ups, Products, Catalogues, Training, Knowledge Base, AI Providers, Playground, Automations, Social Comments, Sales Team, Notifications, Analytics, Company Profile, Manage Companies and Integrations. The Playwright navigation timeout is 90 seconds for this suite's company-tab regression to allow cold development compilation. The assertions are the existing feature checks.

The emulator fixtures combine signature validation, duplicate event IDs, shared external customer identifiers in separate workspaces, public comment separation, interrupted lease recovery, stale-connection quarantine, OAuth state rules, paginated synchronization, credential revocation, send cancellation and ambiguous outcomes. Browser regression uses synthetic company memberships and separate tabs to exercise CRM navigation alongside existing feature workflows.

## Phase boundaries and open work

- Live platform capabilities require each channel's authorized account, provider review, scope and policy verification. Phase 3A requires review and approved Instagram setup.
- The synthetic service persists drafts, queued actions, cancelled actions and simulated outcomes in Firestore. A durable in-flight send stage and provider reconciliation require the live transport design. No network sends occurred.
- The schema and adapter contracts cover message and comment basics. Full attachment metadata, provider-specific moderation, verified sender and recipient semantics, richer attribution into manual lead conversion, and platform-specific sync coverage need further validation and implementation.
- Emulator-only administrator recovery is bounded. Continuous execution, production monitoring, live credential provisioning, provider deletion callbacks and approved retention jobs require operational decisions. See [runtime options](BACKGROUND_PROCESSING_OPTIONS.md) and [privacy](INTEGRATION_PRIVACY.md).
- Storage is disabled in the CRM, catalogue links use existing HTTPS URLs, and Firebase billing remains on its current plan. Phase 3 validation uses local emulators and synthetic records.

Official capabilities and cost references are recorded in the [channel capability matrix](CHANNEL_CAPABILITY_MATRIX.md) and [background processing options](BACKGROUND_PROCESSING_OPTIONS.md).
