# Phase 3A Instagram implementation report

## Recovery baseline

The private GitHub repository has the annotated `phase-3-stable` tag at Phase 3 commit `6aaab17f2c53a3c4876d59d90ce57a0269fe1a97`. Verified the Git root, the already-pushed `main`, the prior 48-file credential-pattern screening and the peeled remote tag. The tag preserves the Phase 3 recovery point.

## Current status

**Embro Unified Login and the controlled inbound DM test passed.** Meta delivered two signed test DMs. The local worker processed both into one Embro Inbox conversation. Firestore showed zero matching events or conversations in Blanks. The current Meta app uses Unified Login and Graph API v27.0. Its HTTPS address is temporary and the worker runs locally.

Phase 3A builds on the verified Phase 3 baseline tagged `phase-3-stable`.

## Local implementation

- Instagram Login uses the Instagram application credentials and actual granted scopes. Account confirmation claims the shared route and stores an encrypted credential transactionally. Administrative actions cover health, manual token refresh, bounded historical import, subscription repair and disconnect from the CRM.
- Signed webhook ingestion requires a worker heartbeat and a routed account in an approved workspace. The shared event engine persists accepted jobs before acknowledgement and validates account revisions at processing time. Attachments retain type metadata. The CRM never fetches or exposes provider attachment URLs.
- Manual reply actions use the shared policy and workspace outbox with a durable Sending state, approved test-recipient gating, ambiguous outcomes, an account-level private-reply guard per comment, and matching provider echoes where the provider message ID is known.
- The three-panel Inbox and Social Comments use normalized projections. Existing manual CRM lead creation is reused for Instagram attribution. Catalogue sharing revalidates the stored URL in the conversation's workspace. Other CRM sections retain their existing routes.

The original local Instagram Login adapter was developed against a supported Graph API version. The controlled Embro pilot uses Unified Login and v27.0. References were reviewed on 11 December 2026. [Graph API versioning](https://developers.facebook.com/docs/graph-api/guides/versioning/) ? [Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) ? [Instagram Conversations API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/conversations-api)

## Initial local verification

| Check | Result |
| --- | --- |
| ESLint and strict TypeScript | Passed |
| Unit tests | 31 passed, including a mocked history cursor resume |
| Firestore and Storage rules and integration emulator tests | 9 passed |
| Authenticated Edge desktop and mobile regression | Passed with Instagram disabled |
| Demo Mode desktop and mobile | 2 passed |
| Optimized production build | Passed |

The mocked Instagram tests verify official hosts, granted scopes, HMAC, direction, public comment identity, history cursor resumption and fail-closed policy boundaries. The emulator verifies one account cannot be claimed by two companies, credential revocation, and preservation of an ambiguous send without another call. Existing browser workflows exercise company switching, separate tabs and specialized CRM sections. Those initial browser and emulator checks preceded the live Meta pilot. The later Unified Login and live webhook evidence appears below.

## Remaining work

- Live comments and owner-approved bounded history remain open. The Embro login, account subscription and controlled incoming DM checks passed through the temporary pilot.
- Live replies require separate approval for the send and test participant. Blanks requires separate authorization after Embro passes. Two distinct live accounts and their isolation remain unverified.
- Attachment metadata is supported without previews. Automatic provider-side deletion and revocation callbacks, protected media previews, approved retention, continuous hosted processing and monitoring remain open. The local disconnect clears the CRM credential. Revoke the provider grant in Instagram when required. Unidentified ambiguous sends need human review.
- Live configuration and credentials are stored locally outside Git. The temporary pilot exposes a scoped HTTPS callback. No outbound Instagram reply was sent from the CRM. Firebase Storage remains disabled and billing is unchanged.

[Meta setup](META_SETUP_GUIDE.md) ? [Local worker and HTTPS options](INSTAGRAM_LOCAL_RUNTIME.md) ? [App Review and privacy](META_APP_REVIEW_CHECKLIST.md)

## Unified Login setup update

The owner created the Shivansh CRM Meta app, verified the Embro Instagram asset belongs to the Shivansh Embro portfolio, linked the app to that portfolio and selected its Unified Login configuration. The console states the earlier Instagram Login setup is unavailable for newer apps.

The local connector adds Unified Login with Meta app credentials, configuration-bound state, token introspection, client business and assigned account lookup, explicit account confirmation, configuration-aware encrypted credential use and the v27.0 Meta Graph host. After this change, ESLint, strict TypeScript, 32 unit tests, nine emulator checks and the production build passed. Earlier browser regression results are recorded above. Subsequent webhook normalization changes passed 33 unit tests and the production build. Automated provider requests used mocks. The owner approved a route-restricted temporary HTTPS pilot, registered its redirect in Meta, and manually authorized and confirmed Embro through Unified Login. A read-only Firestore check verified the route points to Embro and no matching account is registered in Blanks. The owner ran the connection test and the last successful request advanced to 19:47 IST on 11 December 2026. Live inbound DM delivery passed for Embro after the temporary tunnel was replaced and the owner registered the new callback. Two signed deliveries matched the pilot text and were processed into one Embro inbox conversation. No matching event or conversation appeared in Blanks. Live comments, historical import, controlled replies and second-account authorization remain pending. [Meta Unified Login setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)

## Phase 3A.1 follow-up

The owner confirmed one approved manual reply from Embro to the existing Instagram tester on 11 December 2026. Meta accepted it and the CRM projected one outgoing message from the stored receipt. The [Phase 3A.1 activation report](PHASE_3A_1_LIVE_ACTIVATION_REPORT.md) records current verification and open gates.
