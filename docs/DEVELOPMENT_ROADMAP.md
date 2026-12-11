# Development roadmap

Each phase closes with lint, TypeScript checks, unit tests, emulator integration tests and production builds wherever code exists. Update progress and record the exact checks run. Use mocks and keep live auto-send disabled until the final release gate.

| Phase | Priority and dependencies | Scope and acceptance |
| --- | --- | --- |
| 0. Plan | Complete | Inspect workspace, write linked design and operating documents, identify external dependencies, decisions and risks. |
| 1. Foundation | P0. Phase 0 | Confirm the GitHub boundary before staging or deploying. Scaffold Next.js, shared types, the design shell, Firebase emulators, invite-only Auth, RBAC, rules, CI and development configuration. Build the dashboard, inbox, lead and catalogue mock workflows and provider, training and Instagram settings previews. Verify demo/production isolation, role enforcement and scoped Firebase rules. Introduce worker runtimes when Phase 3 connects Meta. |
| 2. Manual CRM | P0. Phase 1 | Use Firebase-backed customers, leads, internal conversations, follow-ups, catalogues, knowledge and training, team records and dashboards. Verify durable writes and private file authorization in the emulators before proceeding to Meta. |
| 2.3. Feature restoration | P0. Phases 2–2.2 | Audit Phase 1 and current authenticated surfaces, restore specialized business workflows over the secure repository, check demo and Firebase desktop/mobile flows and document pending integration and owner checks. |
| 2.4. Multi-company and omnichannel foundation | Phase 2.3 | Company memberships, workspace switcher, provisioning, isolated CRM, channel foundations and regression gates. |
| 3. Shared social integration infrastructure | Phase 2.4 | Verified account routing, normalized events, stable event identity, idempotent ingestion, permissions and safe send state. |
| 3A. Instagram integration | Phase 3 | Professional account authorization, direct messages, public comments, history and eligible manual replies. |
| 3B. Facebook integration | Phase 3 | Page authorization, Messenger and public Page comments with scoped account identity. |
| 3C. WhatsApp Business integration | Phase 3 | Business onboarding, number routing, supported messages, templates and delivery events. |
| 3D. YouTube integration | Phase 3 | OAuth, public comment sync, replies and quota handling. |
| 4. Dynamic OpenAI and Anthropic providers | Phase 2.4 | Secure credentials, validate models, configure task routes and costs. |
| 5. Company-specific multilingual AI sales agents | Phases 3 and 4 | Approved company knowledge, grounded drafts, multilingual evaluation and human handover. |
| 6. Omnichannel automation, qualification and takeover | Phases 3 to 5 | Begin in shadow mode. Verify current company, channel and account policy, opt-out and send state. |
| 7. Analytics, notifications and background processing | Phases 3 to 6 | Reconcile channel analytics and usage to fixtures. Verify worker retries and notification delivery. |
| 8. Security, privacy, performance and production testing | Phases 3 to 7 | Verify isolation, retention, permissions, load and recovery. |
| 9. Vercel deployment and controlled production launch | Phase 8 | Owner-approved rollout, tested rollback and measured pilot gates. |

Release modes are synthetic fixtures, staging with outbound stub, controlled Meta tester smoke with customer auto-send disabled, shadow mode, human Copilot and limited approved automation. Each step requires measured outcomes using [test gates](TESTING.md). Owner decisions and current status are in [Progress](PROGRESS.md).

## Phase 2.5 cloud activation

Phase 2.5 gates Phase 3 on cloud acceptance and a recoverable private project baseline. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).

## Final Phase 2.5 acceptance

The reviewed Firestore rules are deployed and verified. Signed-in cloud isolation passed with approved synthetic fixtures. The private recovery baseline is identified by phase-2.5-stable. Phase 3 starts after verification of that baseline.

## Phase 3 handoff

Phase 3 builds and tests the shared engine locally. The dedicated [implementation report](PHASE_3_IMPLEMENTATION_REPORT.md) records verification evidence and remaining work. Review that report before opening Phase 3A. Live authorization, approved provider policy, production credentials and runtime are channel-phase prerequisites.

## Phase 3A verification and activation

Local Instagram work proceeds against the approved Phase 3 baseline. Controlled live verification starts with Embro, then Blanks after the first-account checks and owner approval. Stable public HTTPS, access level, owner approvals and privacy requirements are tracked in the [Phase 3A report](PHASE_3A_IMPLEMENTATION_REPORT.md).

## Phase 3A.1 controlled live acceptance

Embro's controlled outbound DM passed. Complete the remaining Embro checks, then obtain approval for the independent Blanks connection and verify two-account isolation. See the [live activation report](PHASE_3A_1_LIVE_ACTIVATION_REPORT.md) for evidence and open gates before Phase 3B.
