# Instagram integration

## Authorization and access

Start with Business Login for Instagram and a Business or Creator account. Use `graph.instagram.com` with an explicit supported version and the Instagram user access token. Request `instagram_business_basic`, `instagram_business_manage_messages` and `instagram_business_manage_comments` for the respective workflows. Review the actual access level per permission, account ownership and webhook subscription in the Meta App Dashboard. Meta documents Standard Access for owned or managed accounts added to the app for Conversations API and Advanced Access for third-party accounts. Confirm production webhook delivery and complete App Review, business verification and required privacy/data-deletion steps where applicable. Reserve a Meta tester account and eligible test content early. [Instagram Conversations API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/conversations-api), [Meta changelog](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog/).

Admin starts OAuth with a single-use, short-lived state tied to session, workspace and redirect. Exchange the code server-side, verify the account and scopes and store the token in the existing encrypted credential vault. Persist expiry and last health, renew when supported and alert before expiration or on revocation. Disconnect disables sends immediately, deactivates the account binding, removes subscriptions when possible and retires the token. Review account reauthorization, required routing ownership and Graph version upgrade in staging.

## Webhooks and sync

Handle verification GET with the configured verify token and challenge. For POST, verify `X-Hub-Signature-256` against raw bytes and Meta app secret using a constant-time comparison, then validate envelope and known account. Subscribe in the app dashboard and at account level where required. Confirm available fields for inbound messages, echoes, seen or other delivery signals, comments and edits in the pinned version. Maintain normalized event IDs, durable jobs and sanitized failures. Filter self-generated events out of automation.

Sync conversations and paginated message history through the Conversations API. Merge webhook and sync records using provider identity while retaining timestamps. Resume on saved cursors and display scope, partial results and errors. History is limited by what Meta exposes, including exclusion of message requests inactive for 30 days and the absence of group messaging. Some media shares expose only a URL. [Conversations API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/conversations-api), [Meta Send API collection](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api?entity=request-23987686-26e7999c-fc7e-44c8-8f71-ab2de8d35c32).

## Sending policy

| Action | Policy |
| --- | --- |
| Direct reply | Standard launch policy uses an eligible customer-initiated thread and 24 hours from the applicable customer message. Recheck using provider timestamp at send time. |
| Ad-origin conversation | Meta documents a possible extended standard window for eligible Click-to-Direct ad conversations. Keep this extension disabled pending explicit eligibility verification. |
| Human Agent | Optional approved exception for genuine manual replies within Meta's documented seven-day window and scope. Keep disabled until permission and eligibility are confirmed. AI and scheduled outreach never use this tag. |
| Public comment reply | Validate ownership, eligible comment, moderation state, approved content and applicable permissions. Avoid customer-specific details. |
| Private comment reply | One private reply using the comment ID within seven days of an eligible owned post or Reel comment. Additional messages require a response from the customer and must be within 24 hours of that response. Live is outside launch scope. |

[Meta messaging changelog](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog/), [Message tags](https://developers.facebook.com/docs/graph-api/reference/page/messages), [Private replies](https://developers.facebook.com/documentation/instagram-platform/private-replies).

Use approved branded links or supported image attachments within verified format and size limits. Validate Meta-fetchable asset URLs before offering media. Apply account and endpoint rate limits, bounded backoff and response classification. Display queued, accepted by Meta, failed, unknown and read when supported. Mark delivery only when supported evidence confirms it. Use message echoes and authoritative reconciliation for ambiguous sends. [Graph API rate limits](https://developers.facebook.com/docs/graph-api/overview/rate-limiting).

## Phase 3A implementation

The current local implementation stores encrypted per-account credentials in the existing vault. It binds draft approval, account routing and credential activation in one transaction. Refer to the [Phase 3A report](PHASE_3A_IMPLEMENTATION_REPORT.md) for actual checks and the [Meta setup guide](META_SETUP_GUIDE.md) for the first account.
