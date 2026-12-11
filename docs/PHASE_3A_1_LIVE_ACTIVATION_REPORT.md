# Phase 3A.1 live Instagram activation

## Controlled Embro acceptance on 11 December 2026

| Check | Evidence |
| --- | --- |
| Unified Login and Graph API | The existing Embro account passed the v27.0 profile and token checks. The verified grant includes `instagram_basic`, `instagram_manage_messages` and `instagram_manage_comments`. |
| Credential and routing | The encrypted credential and the connected account were both at revision 1. The global account route resolved to `shivansh-development`. Blanks had no account binding for Embro. |
| HTTPS and worker | The existing restricted HTTPS webhook returned the expected verification challenge. The worker heartbeat was current. Meta reported the `messages` subscription. Live comments require their own subscription and test. |
| Inbound DMs | Phase 3A recorded two signed Meta messages in one Embro conversation with no matching events or conversations in Blanks. The last qualifying inbound for the manual reply arrived at 20:40:47 IST. |
| Manual DM | The owner approved the exact reply to the existing tester and sent it from the loopback CRM. Firebase showed one durable Sending action before Meta accepted it, then one Accepted action with a provider message ID and one outgoing Inbox message. No matching outgoing action appeared in Blanks. The owner confirmed one delivery in Instagram. The Embro send stop was restored and the loopback runtime was restarted with outbound disabled. |
| Echo handling | The live Inbox message was projected from Meta's send receipt. The restricted inbound pilot still filters webhook echoes. The emulator verifies that a later echo updates the same message instead of creating a duplicate. |
| Source baseline | The private origin reported `main` at `e58578f0cd510dcfe5bdd2a55d4625d914b3adaf` and `phase-3-stable` at `6aaab17f2c53a3c4876d59d90ce57a0269fe1a97`. The Phase 3A.1 stable tag is reserved for completed live acceptance. |

Meta's standard window for the controlled direct reply was 24 hours from the qualifying inbound. [Meta messaging policy](https://developers.facebook.com/docs/messenger-platform/send-messages/#limits)

## History and remaining live checks

The owner approved an initial page from one Embro conversation, capped at ten messages. The updated loopback worker accepts the existing Embro queue and ignores historical messages when evaluating reply eligibility. The initial history request and one controlled retry both timed out before Meta returned an HTTP response. The checkpoint is in `retry` with an empty cursor. Zero conversations and zero messages were imported. The existing test conversation and its qualifying inbound timestamp were preserved. Direct checks of the basics and the tester-only conversation lookup hit transport timeouts too. A successful provider list response is required before the next one-page import.

The owner selected an existing Embro Reel for the comment test. The local filter matches the selected media, approved tester username and exact test text. Live setup is pending because the read-only Graph media request timed out before returning ownership evidence. The active account subscription was last verified for `messages` only. No test comment was requested or accepted.

Pending live checks include Reel comments, public and eligible private replies, approved catalogue sharing, authorized lead conversion, Blanks authorization and inbound/outbound tests, two-account isolation, media placeholders, and full restart and recovery evidence. The first live DM establishes the Embro pilot send path. Full controlled acceptance and production readiness remain pending.

## Regression and privacy

ESLint, strict TypeScript, 34 unit tests, nine Firestore and Storage emulator tests, authenticated Edge desktop and mobile CRM regression, two Demo Mode browser tests and the optimized production build passed. The emulator verdict includes the durable send receipt, matching echo deduplication and preserved reply eligibility after history projection. The production build ran in a separate checkout without live credentials. Automated provider calls used mocked transports. Keep provider deletion and revocation callbacks, approved retention, attachment previews, continuous hosting, monitoring and Meta access review open.

A future attachment preview should resolve a provider media reference server-side for an authorized workspace member, enforce the same conversation and account binding as the message, check expiry, allow only documented HTTPS media hosts, recheck each redirect and prevent private-network access. Bound content type and size and use short-lived scoped responses. Current message ingestion keeps attachment type metadata and neither retrieves nor displays the media.
