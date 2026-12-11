# Progress

## Phase 0 completed on 6 December 2026

- Reviewed the project brief and inspected the MEXMO workspace. It was empty and had no project-scoped tracked files. Git resolved to the parent Desktop directory.
- Prepared product requirements, system and data designs, provider and Meta integration plans, security, experience, API contracts, roadmap, deployment and testing plans.
- Checked relevant official Meta, OpenAI, Anthropic, Firebase and Vercel references during planning. Live account permissions, app behavior, runtime versions and actual credential validity require implementation-stage verification.
- No application code was present for lint, type checking, automated tests or production builds.

## Phase 1 completed on 6 December 2026

- Implemented the responsive Next.js shell and local dashboard, inbox, lead and catalogue workflows.
- Added staff session and role checks, Firebase rules and indexes, and simulated AI and Instagram settings.
- Passed lint, strict TypeScript, eight unit tests, three rules emulator tests, Auth emulator session checks, two browser smoke tests and a production build. Verified that production does not enable the demo.
- Updated the approved pipeline to use Cold, Warm and Hot as priorities. Firebase workers are scheduled with live Meta processing in Phase 3.
- See the [Phase 1 implementation report](PHASE_1_REPORT.md) for files, setup and pending work.

## Phase 2 milestones A–F

- A–F delivered workspace-scoped Firestore repositories, private files, CRM workflows, training, staff access and actual dashboard counts.
- G verified lint, TypeScript, production build and authentication, 12 unit tests, 3 Rules tests, authenticated Firestore/Storage integration, desktop/mobile demo regression, seed rerun and persistence across app and browser restarts. See the [Phase 2 implementation report](PHASE_2_IMPLEMENTATION_REPORT.md).

## Phase 2.1

Storage is opt-in. The Spark workflow stores approved Google Drive and external links in Firestore. Lint, TypeScript, 14 unit tests, the Storage-free emulator suite, 2 Firestore Rules tests and the production build and authentication smoke check passed. Cloud verification awaits ADC and the first verified administrator. See the [Phase 2.1 report](PHASE_2_1_IMPLEMENTATION_REPORT.md).

## Phase 2.2

Fixed the Dashboard and Analytics Firestore aggregate query and CRM request cancellation. Live reads and isolated synthetic persistence passed in `shivanshcrm`. The approved Firestore rules and indexes were deployed, all 169 indexes are ready, and the published rules rejected an anonymous read. The owner's cloud browser session remains to be checked. See the [Phase 2.2 report](PHASE_2_2_CLOUD_FIX_REPORT.md).

## Phase 2.3

Audited the Phase 1 and Firebase routes and restored business-facing CRM controls over the existing authenticated repository. Read-only cloud verification used the existing isolated synthetic workspace. See the [audit](FEATURE_REGRESSION_AUDIT.md), [parity matrix](FEATURE_PARITY_MATRIX.md) and [implementation report](PHASE_2_3_IMPLEMENTATION_REPORT.md) for verified workflows and open acceptance items.

## Status

| Phase | Status |
| --- | --- |
| 0. Plan | Complete |
| 1. Foundation | Complete |
| 2. Manual CRM | Implemented and verified locally |
| 2.4. Multi-company and omnichannel foundation | Implemented and verified locally. Cloud provisioning and owner acceptance pending. |
| 3. Shared social integration infrastructure | Local implementation and acceptance evidence recorded in the Phase 3 report |
| 3A to 3D. Instagram, Facebook, WhatsApp Business and YouTube | Pending |
| 4 to 9. Providers, AI, automation, reporting, production testing and launch | Pending |

## Inputs and decisions

| Item | Needed by |
| --- | --- |
| Confirm project GitHub repository, maintainers, staging and production cloud ownership, region and billing responsibility. | Foundation |
| Confirm staff identities, inbox visibility rules, assignment and escalation responsibility, follow-up time and reporting timezone. | Manual CRM |
| Identify Meta professional account and app owners, tester account, account routing, actual scopes and App Review needs. | Meta channel |
| Approve product media, contacts, commercial facts, policy terms, scoring and qualification criteria, and examples across all target language styles. | Training and Copilot |
| Confirm AI providers allowed per customer data type, image sharing, cost budgets, retention and deletion rules, support SLAs and pilot thresholds. | Before processing real data or enabling pilot |
| Confirm volume targets, reviewer and incident ownership, backup retention and recovery expectations. | Production |

At Phase 2.4 the project resolved to the parent Desktop Git root. Phase 2.5 verified a dedicated local Git root with a public origin and README-only HEAD. Confirm the dedicated GitHub layout before staging or pushing. Phase 3 remains pending.

## Phase 2.4 milestones A to C

- A confirmed that the existing session and API used the configured workspace for authorization, while CRM collections and aggregates already used a workspace root. Git resolves to Desktop and the project directory is untracked there. A dedicated baseline awaits owner approval.
- B designed stable workspace IDs, per-user discovery with authoritative per-company memberships, additive provisioning and an explicit owner grant.
- C introduced company URL routing, an explicit company parameter for CRM requests, independent browser documents when switching, and a validated preference for legacy routes. Verified with authenticated desktop and mobile switching and independent tabs.

## Phase 2.4 milestone D

- Added company profiles, versioned profile edits, owner-authorized creation and archival, and membership discovery updates from the existing Sales Team. Company roles remain independent and owner access is distinct from ordinary administration. Verified profile persistence, revision conflicts, company archival and per-company roles in the emulator.

## Phase 2.4 milestones E and F

- E extended existing product records with explicit offering types and optional garment, artwork, sampling, pricing-basis, stock and dispatch fields. Existing settings continue to store non-secret preferences under the selected workspace.
- F prepared normalized social contracts, channel capabilities, a transactional account routing registry, channel-aware CRM views, and per-channel automation drafts. External sync and customer messaging remain disabled.

## Phase 2.4 milestone G emulator regression

- Passed authenticated Phase 2 and 2.3 regressions and Phase 2.4 workspace isolation. Verified separate tab URLs, delayed response isolation, product saves scoped to the active company, membership changes and archival.
- Captured both synthetic companies on desktop and mobile. Firestore and Storage rules and concurrent account routing tests passed. The optimized production build and two Demo Mode browser tests passed. See the [Phase 2.4 implementation report](PHASE_2_4_IMPLEMENTATION_REPORT.md).

## Phase 2.4 milestone H documentation

Updated the company and channel architecture, permission matrix, API/context contracts, feature parity, migration instructions and staged roadmap. The emulator provisioning rehearsal passed with seven planned writes and zero on repeat. Production dry run, owner approval, cloud provisioning and cloud browser acceptance are pending.

## Phase 2.5 cloud activation

Both production company roots, owner grants and discovery are present. Dry run returned zero changes. The owner confirmed sign-in, both company entries and successful switching. The owner also confirmed that both tabs retained their companies after refresh and while navigating Products and Catalogues in Blanks. The owner selected Blanks from Embro and confirmed a fresh general dashboard opened Blanks. After the server restart, the owner opened the general dashboard and reached Blanks without signing in again. The owner confirmed that explicit sign-out required a fresh login at the general dashboard and that signing back in restored Blanks. The owner repeated rapid switching several times and confirmed that Blanks retained its branding. The owner confirmed all four social channels showed as disconnected in both companies. The owner opened Social Comments in both Shivansh Embro and Shivansh Blanks and confirmed that each displayed zero comments. The owner confirmed the Firebase Console shows an upgrade prompt to use Storage. The CRM continues to operate with Storage disabled. Remaining owner acceptance and the private source baseline are pending. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).

## Final Phase 2.5 acceptance

The intended GitHub repository is verified private. The owner approved the source baseline and annotated phase-2.5-stable tag. Lint, strict TypeScript, 24 unit tests, the production build, six emulator rules tests and one read-only cloud query test passed. The approved Firestore rules were deployed and verified against the local missing-root correction. The approved signed-in cloud isolation rehearsal passed using two temporary synthetic identities. Authenticated desktop and mobile regression and two Demo Mode browser tests passed.

## Phase 3 milestones

| Milestone | Local work and evidence |
| --- | --- |
| A | Verified the private Phase 2.5 tagged recovery clone and reviewed official provider documentation. Read-only Embro inspection did not find the exact DTF Printing, Screen Printing or Puff Printing entries. |
| B | Extended runtime adapter, capabilities and verified account routing contracts. |
| C | Added AEAD credential storage, transactional OAuth state and callback primitives. |
| D | Added bounded verified ingestion, deduplication, connection revision checks, durable claims and manual recovery. |
| E | Added scoped contact identity, message and public comment projection, tombstones and resumable sync. |
| F | Added fail-closed policy, takeover and emergency controls, catalogue validation and simulated outbound outcomes. |
| G | Added administrator Integration Operations, connected account Inbox filtering and authorized public comment reads. |
| H | Passed lint, strict TypeScript, 27 unit tests, eight emulator rules and integration tests, authenticated desktop and mobile regression, two Demo Mode browser checks and a production build. See the [Phase 3 implementation report](PHASE_3_IMPLEMENTATION_REPORT.md) for verification details and open criteria. |

## Phase 3A local milestones

The private Phase 3 recovery tag was pushed and verified. Phase 3A adds Instagram Login, company confirmation, signed ingestion, account synchronization, local processing, manual reply handling, and CRM attribution. Lint, strict TypeScript, 31 unit tests, nine emulator checks, authenticated and Demo Mode desktop and mobile checks, and the production build passed. See the [Phase 3A report](PHASE_3A_IMPLEMENTATION_REPORT.md) for items pending owner authorization.

## Phase 3A Meta console continuation

The owner confirmed Meta portfolio ownership of the Embro professional account and linked the CRM app to that portfolio. The dashboard requires Unified Login for the new app. The local connector now supports this configuration. Lint, strict TypeScript, 32 unit tests, nine emulator checks and the production build passed. The owner selected a plan for temporary HTTPS testing. The owner approved the temporary tunnel. The scoped HTTPS pilot was started and the public route checks confirmed the staff gate, CRM sign-in, blocked worker and unrelated CRM routes, and inactive provider callbacks. The owner registered the exact Meta redirect URL. The owner saved the Meta App Secret in the ignored pilot environment file. The authorization-only pilot was rebuilt and verified on the registered HTTPS origin. The callback rejected a browser without the scoped Firebase session. Webhook, reply and worker routes remained unavailable publicly. The owner signed in and Meta returned a Unified Login draft. The CRM review schema rejected the draft's configuration ID and displayed an expiry message. Fixed the review schema, verified it with nine emulator checks and a production build, and restarted the pilot on the same host. The prior draft expired. The owner reauthorized through Unified Login and confirmed the Embro account. A read-only Firestore check verified the connected Embro record and its route, with no matching account in Blanks. The owner ran the first post-connection health check. Meta accepted the saved credential and the CRM updated the account display name and last successful request on 11 December 2026 at 19:47 IST. The owner approved the controlled Embro inbound test. The HTTPS verification challenge passed and the receiver denied a wrong token and unsigned POST. The worker heartbeat was verified in Firestore for Embro only. In this pilot the receiver accepts only the designated inbound test text on the Embro account. Outbound replies and history remain disabled. The owner registered the webhook, enabled the v27.0 messages field and completed the account-level subscription. A real DM trial did not produce a queued event. Meta's dashboard sample reached the public receiver with a signature and returned HTTP 200. Updated the DM parser to handle numeric-string timestamps and field-wrapped message payloads, with a regression fixture. The pilot logs only status and match counts. Two further controlled DMs produced no signed requests at the receiver, and no jobs appeared in Embro or Blanks. The worker heartbeat was current. The tester invite was accepted. A subsequent DM could not reach the pilot because Cloudflare had expired the temporary tunnel and its endpoint returned HTTP 530. Replaced the tunnel, restored the Embro worker heartbeat, verified the HTTPS challenge and unsigned POST denial, and retained the existing account binding. The owner saved the replacement callback in Meta and kept messages v27.0 subscribed. The public gateway logged two signed HTTP 200 deliveries. The worker processed two matching incoming DMs into one Embro conversation. A targeted Firestore read found no matching event or conversation in Blanks. History, comments and outbound testing remain outside the approved inbound pilot.

## Phase 3A.1 controlled activation

Embro passed live credential, routing, HTTPS and worker preflight. One owner-approved CRM reply reached the existing tester and appeared once in the Embro Inbox, with no matching Blanks outbox record. Sending is paused again. The owner approved a bounded history page. Meta transport timed out, leaving a retry checkpoint and zero imports. The owner selected the Reel for the comments test. The test is waiting for Meta media ownership and webhook subscription verification. The final static, unit, rules, browser and production build regressions passed. Blanks authorization and the remaining acceptance gates are covered in the [activation report](PHASE_3A_1_LIVE_ACTIVATION_REPORT.md).
