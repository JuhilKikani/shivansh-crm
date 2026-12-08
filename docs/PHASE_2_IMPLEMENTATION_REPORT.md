# Phase 2 implementation report

## What changed

- Added server-only Firebase CRM repositories and API contracts for customers, leads, internal conversations and messages, products and categories, catalogues, workspace staff, follow-ups, knowledge, training, notifications, audit and non-secret settings.
- Connected the authenticated workspace to Firestore while retaining the credential-free demo. The UI uses the existing shell, forms, badges, cards and dialogs. Leads have a persistent Kanban with drag-and-drop and a stage menu, plus a table view.
- Added normalized customer identity and active-lead guards, revision checks, transactional assignment and audit records, paged notes and messages, and version history for training and knowledge.
- Added private Firebase Storage uploads and authorization through parent records, file signature and size validation, image previews, attachment ordering, removal and upload cancellation.
- Added scoped aggregate counts, date ranges, current-stage and product breakdowns, team assignments and a cohort conversion calculation. Instagram and live AI remain disconnected.

## Files changed

| Area | Files |
| --- | --- |
| Data and security | `src/lib/crm/resources.ts`, `file-types.ts`, `src/lib/firebase/crm-auth.ts`, `crm-repository.ts`, `crm-response.ts`, `firestore.indexes.json` |
| HTTP and UI | `src/app/api/crm/[resource]/route.ts`, `src/app/api/crm-files/route.ts`, authenticated workspace page, navigation and `src/features/crm-*.ts(x)` / `firebase-crm.tsx` |
| Local setup and verification | `.env.example`, `package.json`, `scripts/seed-emulator.mjs`, CRM unit and Auth/emulator integration tests |
| Documentation | README, progress, architecture, schema, API, security, roadmap and testing, plus [Firebase setup](FIREBASE_SETUP.md), [permissions](ROLE_PERMISSION_MATRIX.md) and [data management](DATA_MANAGEMENT.md) |

The existing Firebase Rules remain deny-by-default. Repository access uses the verified session’s workspace and role, never a client-selected workspace. The Firebase Admin SDK stays server-side. Queries return bounded pages; indexes cover exact field filters and normalized prefix searches. Lifecycle metadata uses server timestamps, and timed follow-ups use UTC instants displayed in the workspace timezone.

## Verification on 6 December 2026

| Check | Result |
| --- | --- |
| ESLint, strict TypeScript, production build | Passed |
| Vitest | 12 tests passed |
| Firebase Rules | 3 tests passed |
| Firebase Auth, Firestore and Storage integration | Passed. Covered invalid input, CSRF, workspace and role isolation, duplicate identities and leads, stale revisions, notes, internal messages, catalogue files, approvals, notifications and audit integrity. |
| Browser persistence | Authenticated Kanban stage persisted across navigation, refresh and a new Edge process. The stage also persisted after restarting Next.js against the same running Firestore emulator. |
| Phase 1 browser regression | 2 tests passed, desktop and mobile |
| Production authentication smoke | Passed. Dashboard redirected to sign-in, the CRM API returned 401, and demo data did not render. |
| Emulator seed | Seed and repeat seed both passed |
| Dependency audit | Production-only audit reported zero findings. See the tooling audit note below. |

## Tooling audit

The full development-tree audit reported 14 moderate and one high finding in transitive development tooling. The high-severity advisory affects the Firebase CLI’s `tar` dependency. A targeted update within the existing ranges did not replace `tar@7.5.24`. The registry’s patched line is a new major version. Keep this finding open until a compatible Firebase tooling upgrade is verified. The production-only dependency audit remained clean.

## Known limits and operational decisions

- CRM workflows in this phase use internal messages. Meta OAuth, webhooks, actual sends, external notifications, AI provider calls and credentials, and deployment are separate phases.
- Staff provisioning starts from an existing verified Firebase Authentication identity. Invitation email delivery is not implemented. Due notifications are created when a follow-up is entered or rescheduled with an already-due time. Scheduled reminders need a future worker.
- Staff-entered catalogue HTTPS links can be recorded. Private Storage files are available only to authorized staff. PDF bytes are checked for a signature and delivered as attachments. Antivirus scanning and public, expiring customer share links are future work.
- Notification bulk-read operates in bounded batches of up to 200. Searches are name-prefix and exact-field filters. Follow-up due-state filtering applies within the current page. Training supports JSON import and manual redaction in the editor. Product variants, pricing tiers, conversations with multiple turns, and per-task AI preferences use validated JSON form fields.
- Hard deletion is available for attached files. Customer, lead and product records are archived to preserve operational history. A business-data erasure workflow remains open.
- The project moved from MEXMO to `Desktop/Shilansh CRM`. Git still resolves to the parent Desktop directory and its remote remains unverified. All work stayed local.

See [Firebase setup](FIREBASE_SETUP.md) for the emulator commands and the production configuration contract. Phase 3 has not started.
