# UI and UX requirements

Build a responsive, accessible SaaS workspace using Tailwind CSS, shadcn/ui components and Lucide icons. Use consistent type, contrast, density, spacing and semantic colors in light and dark modes. Desktop uses a collapsible sidebar. Tablet condenses navigation and panels. Mobile uses a drawer plus single-pane inbox and CRM views.

| Surface | Interaction |
| --- | --- |
| Dashboard / Analytics | Direct links from actionable counts, date and team filters, trend and funnel charts, accessible tabular summaries and cost estimate labels. |
| Live Inbox | Conversation list, thread and customer detail panel. Use initial cursor page plus bounded real-time updates. Show mode, assignment, available send window, dispatch state, retry/review state and unread status. |
| CRM | Kanban and list views with filters for stage, owner, source, priority and follow-up. Support keyboard stage changes and accessible alternatives to dragging. |
| Comments | Filter by Reel or post, review state and trigger. Preview public replies and private send eligibility distinctly. |
| Catalogue / Knowledge | Product cards, published/draft labels, version history, approved asset picker, editor and revision preview. |
| Training Studio | Instruction and example tabs and two-column model comparisons with sample language, qualification, catalogue choices, latency, tokens and estimated costs. Stack comparisons on mobile. |
| AI Providers / Usage | Masked credentials and granular connection diagnostics, refresh and validation, capability-dependent controls, inheritance and fallback selectors, usage drill-down and limit status. |
| Automation / Integrations | Scoped rule preview, enable/disable state, global stop and connection, sync progress, expiry and remediation. |
| Team / Audit / Notifications | Role-scoped navigation, assignment and reminder inbox, audit search and notifications linked to the relevant record. |

Phase 2.3 uses searchable staff and customer names for authorized relationships and structured controls for product variants, pricing tiers and conversation turns. Follow-up work views use workspace time, and cards and dashboards show zero or contextual empty states. Operational charts identify their cohort and integration-dependent areas show their actual connection state. Rehearsal workflows and authenticated CRM screens are tracked in the [feature parity matrix](FEATURE_PARITY_MATRIX.md).

Search uses normalized supported fields and cursor pagination. Clearly label filter scope. Provide loading, empty, offline, permission, validation and service failure states and accessible toast feedback. Mark test data and pending sends. Use meaningful labels and focus order, keyboard support and reduced motion. Test Gujarati and Devanagari fonts, long customer names, mixed scripts, date/time rendering and charts without color cues.

## Phase 2.4

Desktop and mobile navigation include an authorized company switcher. The selected company provides the brand accent and logo or placeholder. Settings exposes Company Profile, Sales Team holds company access management and owners can archive or restore companies with confirmation. Integrations shows readiness for all four platforms. The three-panel Inbox adds channel preparation and Social Comments has platform, media and reply filters. Each screen retains the specialized controls from Phase 2.3.
