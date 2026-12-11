# Channel capability matrix

These are implementation targets. Exact permissions, account eligibility, windows and limits are verified during each channel's integration phase. All external operations are offline in Phase 2.4.

| Capability | Instagram | Facebook | WhatsApp Business | YouTube |
| --- | --- | --- | --- | --- |
| Private messages | Planned | Planned | Planned | Outside scope |
| History and conversation sync | Planned | Planned | Re-evaluate provider support | Outside scope for private conversations |
| Public comments and replies | Planned | Planned | Outside scope | Planned |
| Eligible private reply to a comment | Planned | Planned | Outside scope | Outside scope |
| Approved message templates | Outside scope | Outside scope | Planned | Outside scope |
| Attachment references | Planned | Planned | Planned | Outside scope |
| Delivery or read status | Read status target | Delivery and read targets | Delivery and read targets | Outside scope |
| Real-time webhook ingestion | Planned | Planned | Planned | Outside scope for comments |
| Comment polling and cursor sync | Reconciliation design during integration | Reconciliation design during integration | Outside scope | Planned |

See [Instagram Messaging](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/), [Meta webhooks](https://developers.facebook.com/docs/graph-api/webhooks/) and [YouTube comment operations](https://developers.google.com/youtube/data/guides/implementation/comments).

## Phase 3 availability

The matrix above describes provider targets. The runtime registry has no live adapters. Instagram uses a professional account and the matching OAuth permissions. Facebook Messenger and Page comments require separate operation permissions and subscriptions. WhatsApp Cloud API targets consent-based exchanges, approved templates and status events. YouTube targets public video and Shorts comments with bounded polling and public replies. Verify the account's actual grants and provider policy during each channel phase. [Instagram API](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login) ? [Messenger](https://developers.facebook.com/docs/messenger-platform/getting-started/quick-start) ? [Facebook Page Webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-pages/) ? [WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform) ? [YouTube comment API](https://developers.google.com/youtube/data/guides/implementation/comments)
