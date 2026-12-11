# Security design

## Access

Use Firebase Auth with invite-only staff onboarding. Verify server-side session or ID token, active membership, role and object-level access on every application request. Admins own integration, provider credentials, configuration, retention, team and audit. Salespeople can act in authorized queues, claim or update allowed conversations and leads, use approved catalogue items and read their own notifications. Confirm whether all staff share an inbox or use assigned queues. Until defined, grant assigned or explicitly permitted queue access.

Use deny-by-default Firestore and Storage rules. Direct client access is limited to scoped inbox projections, authorized message reads and personal notifications. Keep mutations on authorized server APIs except any explicit narrow rule reviewed in Phase 1. Admin SDK bypasses client rules, so check scope in server data access and restrict IAM identities. Revoking membership and sessions must cut access promptly. Verify destructive and credential operations with fresh admin authentication where supported. Rate-limit auth, admin probes, uploads and sends, and validate Zod payloads and pagination. For cookie sessions require secure, HttpOnly settings and CSRF controls on mutations.

## Phase 2 controls

CRM mutations require a verified session and exact configured Origin. The repository enforces workspace and record scope independent of Firestore client rules. Mutation transactions recheck membership and reject a stale record revision. Private uploads are administrator-only, bounded by size and request frequency, and checked for supported file signatures. Access to each stored file derives from its parent record. PDFs are downloaded with sandbox and no-sniff headers. Content signature validation does not perform antivirus or deep PDF inspection.

## External links

Catalogue and photo URLs require HTTPS, and designated Drive URLs must use the exact Google Drive or Docs host. The server stores and returns references without requesting their content. Sharing requires active status and explicit approval. Approval records staff intent, while access still depends on the external host. The disabled upload endpoint cannot initialize Storage.

## Secrets and data

Separate Secret Manager resources by project, workspace and integration. Store references in server-private Firestore documents and inject only server-side. A write-only admin form sends candidate keys over TLS and clears the value on completion. Avoid browser storage, public environment variables, project history, tracing fields and provider error bodies. Restrict who can create and access secret versions. On rotation, validate an alternate version before switching, revoke the old credential and audit outcome. Confirm emergency revoke and reauth ownership.

Treat model input and output as untrusted. Use minimized transcript snippets, scoped approved sources and validated structured actions. Remove contact data from model context unless necessary. Set allowed providers and media sharing separately. Confirm provider data retention and regional requirements before enabling processing. Restrict uploads by media type and size, validate decoded bytes, quarantine untrusted files as needed and constrain remote fetches to approved sources. Keep public share assets separate from private uploads and transcripts.

## Integrity and operations

Verify Meta signatures and OAuth state. Authenticate tasks using Google-managed identities and validate referenced job state. Use transactional send and lead guards, leases with fencing and bounded retry budgets. Maintain audit entries for role changes, credentials, config versions and restores, spending limits, emergency mode, fallback and deletion. Log correlation IDs with redacted metadata, apply rate limits, and alert on invalid signatures, repeated auth failures, unknown sends and spikes in fallback or spend.

Define retention per record class with the business owner. Provide admin deletion workflow for customer records, attachments, derived data and configured exports or backups, with a minimal audit trail and documented exceptions. Ensure restores preserve deletion history. Confirm the applicable privacy process and who can authorize exports and deletions before production.

References [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims), [Firestore IAM](https://firebase.google.com/docs/firestore/security/iam), and [Secret Manager best practices](https://cloud.google.com/secret-manager/docs/best-practices).

## Phase 2.4 company isolation

The workspace parameter selects a target. Verified Firebase cookie, active membership and role checks authorize the request. CRM mutations recheck company status and role inside the write transaction. Reference resolution stays inside the authorized workspace. Archived access is limited to an owner's management operations. Discovery indexes, company records, routing and sensitive metadata use server-only access. Reject external account reuse transactionally and verify future signatures before resolving events. See the [company permissions](COMPANY_PERMISSION_MATRIX.md).

## Phase 2.5 cloud activation

Published default Firestore rules matched the local source after newline normalization. An anonymous cloud conversation read returned 403 PERMISSION_DENIED. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).

## Final Phase 2.5 acceptance

Local membership resolution and Firestore rules now require an existing workspace root. A root without status remains compatible with older active workspaces. The active Firestore release was verified against the reviewed rules after deployment. Both business roots were confirmed present. Anonymous direct cloud access returned 403. Approved synthetic cloud tests confirmed signed-in access restrictions, direct-write denial and archived access protection. The rules-only deployment was approved separately.

## Integration security

Verify raw signature and registered account ownership before persisting a normalized payload. Revalidate account revision and company at projection. Keep OAuth state single-use and ciphertext bound to its workspace, account and purpose. Browser clients remain subject to the existing deny-by-default rules for integration paths. See [credential security](INTEGRATION_CREDENTIAL_SECURITY.md), [OAuth security](OAUTH_SECURITY.md) and [integration privacy](INTEGRATION_PRIVACY.md).

## Instagram Phase 3A

Use a session-bound, single-use login state and encrypted draft, with active-admin confirmation at account claim. Validate signed webhook bodies and resolve workspace through registered account ownership. Keep provider secrets, raw payloads and OAuth query strings out of operational logs. Keep the local worker endpoint private and restrict controlled sends to approved recipients. See [Instagram authorization](INSTAGRAM_OAUTH.md) and [local runtime](INSTAGRAM_LOCAL_RUNTIME.md).

## Phase 3A.1 Instagram replies

The provider receipt and message projection job are committed together after Meta accepts a DM. The worker verifies account revision during projection. Provider message identity deduplicates the projected message when a webhook echo follows. Historical messages are excluded from the reply-window timestamp. Ambiguous provider outcomes keep their original action state for manual review.
