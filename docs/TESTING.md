# Testing plan

Run lint, type check, unit tests, Firebase Emulator Suite integration tests and production builds for Next.js and Functions after each code phase. Pin tool versions in Phase 1 and give CI independently invocable commands. Use deterministic clocks, synthetic multilingual data, mocked provider HTTP and a stubbed Meta adapter. Block unapproved network egress in automated tests.

| Area | Required coverage |
| --- | --- |
| Auth, RBAC and Firebase rules | Anonymous, revoked, disabled, admin and salesperson users. Cross-workspace/account access, assignment, unauthorized queries, forbidden writes and restricted Storage objects. |
| Webhooks and sync | Challenge, valid and invalid raw signatures, unknown accounts, duplicate batches, out-of-order edits and read events, interrupted enqueue, retry, cursor resume and import without replies. |
| Channel and catalogue | Open/closed policy boundaries, public/private separation, duplicate comment replies, self echoes, rate limits, media/approved links and ambiguous Meta acceptance. |
| Provider contracts | OpenAI Responses and Anthropic Messages with mocked responses, connection and invalid key, model list/pagination, manual IDs, provider switching, structured output, tool allowlist, usage and image capability. |
| Capabilities and routing | Unsupported reasoning, deprecated legacy budgets, thinking/sampling combinations, verified config activation, no-key operation, task inheritance, transient retries, single fallback and no loop on refusal or permanent failure. |
| Spending | Concurrent reservations, day/month boundaries, fallback limits, missing pricing, cache/reasoning accounting, uncertain usage and deduplicated alerts. |
| Agent and lead | Gujarati, Hindi, English, Hinglish and Roman Gujarati, approved grounded facts, injection resistance, structured validation, repeated qualification and lead dedupe. |
| Takeover and locks | Manual mode, change during generation, duplicate workers, lease expiry, emergency switch before send claim, pending in-flight state and handoff when AI fails. |
| User interface | Responsive, keyboard and screen-reader checks, preview-only playground, realtime reconnection, pending/failed/sent UI and CRM lifecycle. |
| Data recovery | Retention sweep across subcollections and Storage, replay of safe jobs, duplicate-send avoidance and restore/deletion reconciliation. |

Before production, run load and failure-injection exercises with synthetic fixtures. Measure queue delay, delivery uncertainty, policy rejection, provider spend and support workload. Review language evaluations and Copilot acceptance with Shivansh staff. Use human-approved staging smoke with a designated Meta tester account only. Release to a restricted cohort after an emergency-stop and rollback drill, and expand once owner-approved thresholds hold.

## Phase 2.3 checks

Set `CRM_FIREBASE_BROWSER=1` and `CRM_PHASE23_BROWSER=1`, then run `npm run test:crm:links` for the authenticated restoration workflows. This covers structured product and training edits, named relationships, lead and follow-up workflows, sharing approval, inbox messaging, provider and playground previews, dashboard sections and an authenticated mobile inbox. Browser screenshots are written to `test-results`. Run `npm run test:browser` with Firebase settings unset to exercise the Demo Mode desktop and mobile flows, including the shared product and training editors, local revision history, follow-up scheduling and completion.

For read-only cloud checks, configure ADC, clear emulator hosts, set `CRM_CLOUD_VERIFY_EXISTING=shivanshcrm` and run `npx vitest run --config vitest.cloud.config.ts tests/cloud/phase23-queries.test.ts`. This checks the new queries using the existing isolated Phase 2.2 fixture. Specify the test filename to avoid the separate opt-in fixture creation test.

## Phase 2.2 checks

Run `npm test` for cancellation lifecycle and missing-index diagnostics. Set `CRM_FIREBASE_BROWSER=1` and run `npm run test:crm:links` for authenticated Playwright checks on Auth and Firestore emulators. Use `PLAYWRIGHT_CHANNEL=msedge` to run with installed Edge. This covers empty Products, zero dashboard counts, rapid filter changes, route navigation, refresh, a new browser instance, an application restart, and a new sign-in. Run `npm run test:rules:firestore` for Firestore Rules coverage.

For the opt-in live persistence test, configure ADC for `shivanshcrm`, turn off emulator switches, unset emulator host variables, and set `CRM_CLOUD_VERIFY=shivanshcrm`. Run `npx vitest run --config vitest.cloud.config.ts`. This test writes labelled synthetic records to a new isolated workspace in the live project and leaves the fixture available for inspection. Use the normal emulator suite for routine local tests.

## Phase 2.1 checks

Run `npm run test:crm:links` against only Auth and Firestore emulators. The suite starts the app without a Storage bucket, exercises authenticated CRM persistence, tests Drive-link approval and checks all file methods return a disabled response. CI also uses `npm run test:rules:firestore` for direct rules checks. The older `test:crm` remains available for explicitly opted-in Storage regression tests.

## Phase 1 checks

| Command | Scope |
| --- | --- |
| `npm run lint` | ESLint for the application and test sources |
| `npm run typecheck` | Generate App Router types and check strict TypeScript |
| `npm test` | Role policy, demo isolation, input validation and mock repository contracts |
| `npm run test:rules` | Firestore and Storage emulator permissions |
| `npm run test:auth` | Auth and Firestore emulators with real session issuance through a local Next.js server |
| `npm run test:browser` | Playwright desktop and mobile use of the local demo |
| `npm run build` | Optimized production build |

Phase 2 adds `npm run test:crm` for authenticated CRUD, conflict and permission checks against Auth, Firestore and Storage. Set `CRM_FIREBASE_BROWSER=1` to additionally exercise the authenticated Kanban in Playwright, including navigation, reload and a new browser process using the same database. The CRM test also restarts the application while the emulator remains running. Run the CRM, auth and demo browser suites sequentially because they start a dev server in the same checkout.

The Firebase emulator tests use `demo-shivansh` and Java 21. Default project ports are 19099 for Auth, 18080 for Firestore and 19199 for Storage. The auth smoke test starts Next.js on 3310 and creates and cleans up synthetic accounts. Run browser and auth suites sequentially because both start a Next.js dev server for the same project. For browser checks install Chromium with `npx playwright install chromium` or set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. Run the browser suite with Firebase variables unset.

## Phase 2.4 gates

Run lint, typecheck, unit tests, production build, and the authenticated emulator and Playwright suites. `CRM_FIREBASE_BROWSER=1` enables authenticated browser regression within `npm run test:crm:links`. `npm run test:rules` runs Firestore and deny-all Storage rules against emulators. Storage stays disabled for the runtime CRM run. Test provisioning separately with `npx firebase emulators:exec --project demo-shivansh --only auth,firestore "node tests/auth/phase24-provision.mjs"`. Synthetic screenshots are written to `test-results/phase24` during the authenticated browser checks.

Run only the company acceptance suite with `npx firebase emulators:exec --project demo-shivansh --only auth,firestore "node tests/auth/session.mjs --companies-only"`. Set `CRM_FIREBASE_BROWSER=1` for both desktop and mobile coverage.

## Phase 2.5 cloud activation

One read-only repository query test passed against the existing synthetic cloud workspace. Two-workspace cloud write isolation and owner browser acceptance remain open. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).

## Final Phase 2.5 acceptance

Final acceptance added coverage for direct conversation, message and notification denials under an absent root, and a server-side session rejection when its bootstrap membership has no root. Six local rules checks, authenticated desktop and mobile regression, and two Demo Mode browser tests passed. The existing isolated synthetic cloud query test passed with read-only access. An approved signed-in two-company cloud run passed with two temporary synthetic identities. The active cloud rules matched the reviewed source after deployment, and an anonymous read was denied. See the activation report for checked operations and cleanup.

## Phase 3 integration checks

`npm test` exercises credential envelopes, signature checks and streamed request limits. `npm run test:rules` includes signed fixture ingestion and durable projection, same-identity company isolation, expired lease recovery, resumable sync, vault revocation, takeover, emergency stop and simulated outbound ambiguity. Set `CRM_FIREBASE_BROWSER=1` and `CRM_PHASE23_BROWSER=1` for authenticated desktop and mobile CRM regression under `npm run test:crm:links`. See the [implementation report](PHASE_3_IMPLEMENTATION_REPORT.md) for actual results.

## Phase 3A

The Instagram unit suite exercises official endpoint construction with an injected transport, raw signature checks, echo versus customer direction, comments, safe attachment metadata and policy windows. The emulator suite tests cross-company account claims, draft confirmation, credential revocation and durable ambiguous outcomes. Run the existing authenticated desktop and mobile workflows with Instagram disabled. See the [Phase 3A report](PHASE_3A_IMPLEMENTATION_REPORT.md).

## Phase 3A.1 live and emulator evidence

One approved live Embro DM moved from durable Sending to Accepted. The owner confirmed a single Instagram delivery. An emulator fixture exercised the provider-receipt projection, a matching echo and a history record without a live reply-window timestamp. Follow the [activation report](PHASE_3A_1_LIVE_ACTIVATION_REPORT.md) for the current test and acceptance status.
