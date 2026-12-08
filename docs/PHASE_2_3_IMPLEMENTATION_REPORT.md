# Phase 2.3 implementation report

## Restoration

The Phase 1 modules largely survived in Demo Mode. The authenticated route had switched manual CRM resources to a shared list, generic toolbar and generic editor. The Phase 2.3 audit records the route coverage, feature origins and dependencies. See [Feature regression audit](FEATURE_REGRESSION_AUDIT.md) and [Feature parity matrix](FEATURE_PARITY_MATRIX.md).

- Restored authenticated Training Studio sections, manual instruction drafts and approval, editable conversation turns, language and knowledge views, and saved example history.
- Restored the three-panel Inbox, named relationship selection, lead scheduling, follow-up due views/counts, entity-specific actions and structured product variant and pricing controls.
- Expanded catalogue lifecycle and link controls, product availability filters, provider configuration previews, automation preferences, integration health and dashboard operations. Added staff workload/confirmed-order totals and audit action filtering.
- Preserved scoped Auth/Firestore entry points, transaction revision checks, audit writes, phase 2.2 cancellation, the existing rules and ready indexes, and the Storage-free link path.

## Data and implementation choices

Instruction fields are optional on versioned knowledge entries. Purchase intent is optional on lead records. Draft and approved configurations are named separately and approval retains the draft. New provider and automation preferences are optional under the existing workspace settings document. Existing documents can be opened without migration. New internal conversations store a short preview with each newly saved internal message. Existing threads display their saved summary when available.

Follow-up date counts use the workspace timezone. A pending task due before the current instant belongs to Overdue, including earlier on the same day. Upcoming starts on the next workspace day. Counts cover the authorized active queue. Search and assignment filtering are offered under All follow-ups to preserve the existing indexed due-state queries.

Dashboard trends count Firestore lead records in rolling UTC reporting windows. Conversion and pipeline stages reflect current stored stage values within the cohort. Trend data does not stand in for Instagram event counts. Source distribution reads a bounded projection and asks for a shorter period when the cohort exceeds 500 records. AI cost, real provider status and channel metrics remain unavailable pending their respective integrations.

## Verification

- The read-only cloud suite passed against the existing isolated Phase 2.2 synthetic workspace and exercised new query shapes as administrator and executive. Existing Phase 2.2 cloud writes were used as fixtures. No business workspace was populated.
- Firestore rules tests passed with two Firestore checks and one Storage check skipped by scope.
- ESLint, strict TypeScript, 22 unit tests and the optimized production build passed.
- Authenticated Edge desktop and mobile workflow tests passed against the Auth and Firestore emulators. They exercised named customer and staff selection, lead creation/editing, linked follow-up completion, structured product pricing and variants, Drive catalogue approval/activation, instruction approval, multi-turn example revisions, internal inbox messages, safe provider preferences and dashboard queues.
- Authenticated runtime and repository checks covered rapid filter changes, route navigation, empty states, role/workspace isolation, due counts across pages, browser/application restarts and a new sign-in. Browser runtime checks reported no page exceptions.
- Demo desktop and mobile checks passed, including shared turn and product editors, local feature history, follow-up scheduling and completion, and the existing sidebar, theme, lead and inbox flows.
- Reviewed authenticated desktop Dashboard and Inbox and the mobile Inbox screenshots from synthetic emulator sessions. Screenshot paths are `test-results/phase23-dashboard-desktop.png`, `test-results/phase23-inbox-desktop.png` and `test-results/phase23-inbox-mobile.png`.

## Source map

| Area | Files |
| --- | --- |
| CRM routing and persistence | `src/app/(workspace)/[section]/page.tsx`, `src/app/api/crm/[resource]/route.ts`, `src/lib/firebase/crm-repository.ts` |
| Validation and time | `src/lib/crm/resources.ts`, `src/lib/crm/domain.ts`, `src/lib/crm/product-structure.ts`, `src/lib/crm/business-time.ts` |
| Specialized workflows | `src/features/crm-inbox.tsx`, `src/features/crm-training.tsx`, `src/features/crm-followups.tsx`, `src/features/crm-dashboard.tsx`, `src/features/firebase-crm.tsx` |
| Shared controls and local workspaces | `src/features/crm-relations.tsx`, `src/features/crm-structured.tsx`, `src/features/crm-editor.tsx`, `src/features/crm-details.tsx`, `src/features/crm-fields.ts`, `src/features/crm-client.ts`, `src/features/ai.tsx`, `src/features/settings.tsx`, `src/features/products.tsx`, `src/features/demo-store.tsx`, `src/app/features.css` |
| Regression coverage | `tests/auth/phase23-workflows.mjs`, `tests/auth/crm-cases.mjs`, `tests/browser/workspace.spec.ts`, `tests/cloud/phase23-queries.test.ts`, `tests/unit/phase23-domain.test.ts`, `playwright.config.ts` |

## Pending acceptance

The owner's authenticated browser against `shivanshcrm` remains pending. The parity matrix records remaining differences between Demo Mode and Firebase, including local customer editing, catalogue approval, and the structured instruction form. Historical team performance, actor/date audit filters, live Instagram and AI, and scheduled reminders remain open. Phase 3 remains pending.
