# CRM data management

## Records and lifecycle

Firestore records are scoped beneath `workspaces/{workspaceId}`. Lists fetch up to 25 rows via cursors. Search uses a normalized case-insensitive name prefix. Scope is included in cursor validation. The app supports Customer ID and assignee UID filters plus exact stage, priority, category, product, language, status or conversation mode where available. There is no substring search or fuzzy matching. Follow-up status filtering in the UI applies to the current page.

Customer identity claims use an exact normalized Instagram identity/handle, email, and supported phone formats. Display phone input is retained. Names alone do not trigger a merge. Existing identity claims remain reserved when a customer is archived. One nonterminal lead per customer is enforced transactionally. Changing a lead’s stage, archiving it or restoring it updates the guard. No cascading deletes are performed.

Notes and messages live in child collections. Retry keys prevent duplicate entries when the same request is retried. Local messages have internal channel and local delivery status. Sales activity and administrative audits are separate. Audit records store changed field names and stage where applicable. Knowledge and training save immutable revision snapshots. Active knowledge must be approved for staff access and future retrieval.

## Storage and imports

Private files use generated IDs under `workspaces/{workspaceId}/private/{assetId}`. File metadata and parent authorization are checked before each read. Direct client Storage access is denied. The default 3 MB limit is configurable within 1 KB–4 MB. The server checks file signatures for JPEG, PNG, WebP and PDF. Product assets accept images. PDFs download as attachments. Removing a file first detaches it and makes it unavailable, then removes the object. If removal fails after detaching, the same file ID can be retried through the authenticated endpoint. File replacement is an upload followed by removal of the old file. Images can be ordered in the parent form.

An approved catalogue can carry an explicitly configured HTTPS sharing link, which is persisted as metadata. Its visibility and expiry depend on the external link host. Private Storage assets have no public links or expiration URLs in this phase.

Training import accepts a JSON array of up to 25 examples. Paste it into the preview, remove any unnecessary personal information and review the validated drafts. A partial import reports how many rows succeeded and leaves the remaining rows ready to retry. Imported entries start as drafts. Manual customer records are entered through the CRM. Production data seeding and bulk customer import are outside this phase.

## Reporting

All dashboard counts come from indexed Firestore aggregate queries. Customers and leads are current non-archived totals. The date filter uses a rolling UTC interval for lead creation. Orders count leads in that cohort currently in Order Confirmed. Conversion is confirmed orders divided by leads in the same cohort. Follow-ups are current pending records, and overdue means their due timestamp is earlier than now. Product and team breakdowns are bounded to configured categories and the first 20 active staff, respectively. Follow-up times are displayed in the configured business IANA timezone with Asia/Kolkata as the default.
