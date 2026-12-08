# Multi-company architecture

Shivansh CRM runs in one Next.js App Router application and one Firebase project. Firebase Auth identifies a person. Firestore determines what that person can do in each company.

| Element | Authority |
| --- | --- |
| Company identity | Stable document ID under `workspaces` |
| Company branding | Company profile on the workspace document |
| Membership and role | `workspaces/{workspace}/users/{uid}` |
| Membership discovery | `workspaceMemberships/{uid}` plus the configured legacy workspace |
| Application context | `/w/{workspace}/{section}` and explicit API workspace selection |
| CRM data | Collections below the authorized workspace root |

The discovery index supplies candidate workspace IDs. Active membership and company status are read from their authoritative documents. Existing members of the configured bootstrap company continue to resolve without an index entry. Sales Team provisioning and edits maintain the discovery index transactionally.

Shivansh Embro keeps `shivansh-development`. The provisioning script targets `shivansh-blanks` for Shivansh Blanks. Future companies receive opaque immutable Firestore IDs from the same create workflow. Slugs are profile metadata and can be edited without changing URLs or references.

Company profiles capture contact details, branding, categories, preferences and status. Profile writes use revisions and private version history. Company timezone edits also update the existing business timezone setting. Archival restricts CRM and direct Firestore access and keeps the records available for reactivation.

There is no platform-wide administrator. Only an authorized owner may create a company from an active owned company. Creation grants ownership of the new company to that identity. Each membership carries its own role. All existing CRM business surfaces continue to use their specialized components.

Companies share the Firebase project's Spark quotas. Bounded queries, scoped aggregates and membership-index lookups limit reads. Future delivery jobs need durable infrastructure with explicit approval. Browser sessions and in-memory work cannot provide continuous automation.

## Phase 2.5 cloud activation

Both production workspace roots now exist. The same verified Embro creator identity has an active administrator membership and owner grant in each. Discovery includes both IDs. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).
