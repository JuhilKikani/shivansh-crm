# Phase 2.4 implementation report

## Scope and findings

Phase 2.3 already used company-rooted Firestore collections, per-record authorization, role-safe repository queries and specialized React components. Session checks and API requests selected one workspace from `FIREBASE_WORKSPACE_ID`. Phase 2.4 resolves each request from an explicit stable workspace ID and verifies the Firebase identity, company status, membership, role and record access. The configured workspace remains a backward-compatible entry point.

The parent Desktop Git repository still covers this directory and the project appears as untracked there. The intended project GitHub remote and recoverable dedicated baseline require owner confirmation. The implementation is in the project workspace.

## Decisions and implementation

- One Firebase identity can have independently authorized roles in more than one company. A private per-user index finds candidate memberships. The stored company membership is authoritative.
- The company switcher validates membership, remembers an authorized legacy-entry preference and opens a fresh company document. Tabs and scoped API requests use their own workspace IDs. In-flight requests retain the workspace captured at request creation.
- Owner grants are workspace-specific. Manage Companies creates, edits and archives companies. Company Profile edits use revisions, and Sales Team manages per-company permissions through the existing staff flow. Company management and staff changes are audited. Archiving blocks operational access while leaving records available for reactivation.
- Products and services use the existing product forms and records. Item types, customization details and optional stock are additive. Existing links, historical documents and collections remain readable.
- Knowledge and training records and provider and automation preferences use the selected workspace. External AI requests, provider credentials, model discovery and live automation remain future work.
- The channel capability matrix distinguishes private messaging and public comments. The server-side routing registry enforces one owner for a platform/provider account pair. Social Accounts, the three-panel Inbox and Social Comments show offline readiness. The connected-account Inbox filter is unavailable until account ingestion exists. There is no cross-company analytics view in this phase.
- Existing internal conversations, follow-up views, lead pipeline, customer details, product variants and pricing, catalogue approval, provider previews, notifications and existing audit views use the specialized surfaces from Phase 2.3.

## Files changed

- Workspace and access code in `src/app/w`, `src/app/api`, `src/lib/firebase`, `src/lib/crm/company.ts`, `src/components/company-switcher.tsx`, `src/components/workspace-links.tsx` and the existing shell.
- Company, product, Inbox and settings interfaces in `src/features`, navigation in `src/lib/navigation.ts` and channel contracts in `src/lib/integrations/channels.ts`.
- Provisioning in `scripts/provision-companies.mjs`, archived-access protection in `firestore.rules` and synthetic testing under `tests/auth`, `tests/rules` and `tests/unit`.
- Permanent rules in `AGENTS.md` and revised design and phase documentation under `docs`. Existing Firestore composite indexes were retained.

## Migration rehearsal

The local Auth and Firestore emulators confirmed a read-only dry run with seven expected document changes, one existing verified UID, preservation of the Embro workspace and legacy fixture, an empty Blanks business workspace, and zero changes on repeat dry run and apply. See the [workspace migration and rollback plan](WORKSPACE_MIGRATION_PLAN.md).

## Verification

| Gate | Result |
| --- | --- |
| ESLint and strict TypeScript | Passed |
| Unit tests | 24 passed across six files |
| Firestore and Storage rules and route ownership | Five emulator checks passed, including denied archived reads and concurrent external account ownership |
| Provisioning | Passed on Auth and Firestore emulators. Fresh dry run and apply reported seven changes. Repeat dry run and apply reported zero. |
| Authenticated CRM without Storage | Passed existing Auth, CRM persistence, restart, sign-out and sign-in, Phase 2.3 specialized desktop and mobile, and Phase 2.4 tenancy checks |
| Phase 2.4 independent tabs and switching | Passed on desktop and mobile with all requested screens opened, delayed responses, retained legacy entry preference and workspace-specific form submissions |
| Company Profile and archival | Profile round trip and revision history passed. Stale revision, inactive staff and archived workspace requests were rejected. |
| Demo Mode desktop and mobile | Two Playwright tests passed |
| Next.js production build | Passed, including scoped routes and application TypeScript |
| Cloud suites and production owner acceptance | Pending. Phase 2.4 verification used synthetic local fixtures. |
| Storage-enabled CRM runtime | Skipped. This phase verifies the Storage-free runtime and tests the deny-all rules separately. |

Synthetic workspace screenshots are in `test-results/phase24`. The Next.js development server can stream legacy redirects, so the browser regressions exercise explicit company URLs and keep a separate check for legacy entry.

## Remaining cloud and Phase 3 gates

The production dry run requires the verified owner's Firebase UID and access to the project. Confirm the dedicated GitHub repository and source baseline, review the cloud dry-run report, obtain explicit approval to apply the Firestore metadata, then validate the owner's existing cloud session and both company workspaces. Review and approve the revised Firestore rules before using archive controls in the cloud. Existing deployed rules do not apply the new archive check to direct client reads. Current Cloud Firestore records and configuration were untouched in this phase.

Phase 3 shared infrastructure can build on the local account registry and shared normalized contracts after the local gates documented above. Verify external platform permissions, durable event idempotency, revocation and send policy in the corresponding channel milestones. Keep live automation disabled through staged approval.
