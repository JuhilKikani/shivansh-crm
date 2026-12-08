# Workspace switching

Authenticated navigation uses `/w/{workspace}/{section}`. Both tab URLs and ordinary in-company links retain the workspace ID. Legacy section URLs resolve an authorized preference, fall back to the configured bootstrap workspace when available, then fall back to another active membership. The preference is an HTTP-only cookie that affects legacy entry points alone.

The switcher confirms membership through an origin-checked request and then opens a fresh document at the target dashboard. The keyed workspace tree and document navigation isolate all component state, draft forms, notifications and optimistic changes. Unsaved edits are discarded when switching. Existing CRM read effects abort on cleanup. A request that reaches the server before a switch may finish in the company captured by its original URL. The previous document cannot apply its response to the new company.

CRM reads are private and uncached. Repository cursors include company, actor, role and filters. Private file links carry the same explicit workspace parameter. No direct browser subscriptions are active. Future subscriptions and shared caches must include workspace and clear on workspace teardown. A restored browser back-forward cache page revalidates by reloading.

Company status and roles are checked at page or API entry. The switcher removes archived entries, and owners can restore archived companies through Manage Companies. A revoked or invalid preference falls back to an authorized company.
