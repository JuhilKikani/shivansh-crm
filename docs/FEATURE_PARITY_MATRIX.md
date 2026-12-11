# Phase 2.3 feature parity matrix

Demo Mode is a local, synthetic rehearsal. Authenticated Firebase Mode uses server-verified workspace membership and Firestore. The pre-change findings and source map are in [Feature regression audit](FEATURE_REGRESSION_AUDIT.md).

| Workflow | Authenticated Firebase | Demo | Verification or boundary |
| --- | --- | --- | --- |
| Dashboard and Analytics | Scoped KPI counts, lead-stage and product/task charts, daily and weekly enquiry buckets, source counts, operational queues, integration/provider status | Phase 1 synthetic dashboard, trends, activities and integration status | Runtime and authenticated browser suite. Date changes retain cancellation. Source distribution is exact for up to 500 matched leads. Meta/AI measurements remain unavailable. |
| Inbox | Three panels, customer and scoped work context, internal messages and notes, takeover, approved catalogue links, mobile conversation navigation | Phase 1 synthetic threaded inbox, local messages, notes and catalogue preview | Authenticated desktop and mobile workflow. Instagram history, real inbound and outbound, AI-generated drafts and external delivery belong to later phases. |
| Leads | Persistent Kanban/table, revision-protected stage changes, named customer/salesperson selectors, stage/priority/product, source/date filtering, details, notes, history, linked follow-up creation | Phase 1 local Kanban/table, local creation, filters, phase changes and draft notes | Browser and repository suites. Date, source and name search are separate query modes. Column totals describe the current page. |
| Follow-ups | Schedule, reschedule, complete, scoped due views and exact unfiltered counts with workspace timezone | Shared due cards/tabs and local task scheduling, completion and rescheduling | Authenticated and demo browser tasks, cloud due probes. Scheduled background reminders remain open. |
| Customers | Persistent profiles, scoped contact records, notes, activity and linked conversations, leads and follow-ups | Synthetic customer directory and inbox profile | Browser customer creation and integration scoping. Standalone demo customer editor remains open. |
| Products | Grid/table, searchable catalogue, structured variants and pricing, validated specifications and external links | Phase 1 grid/table with the shared variant and pricing editors | Authenticated and demo browser product workflows. |
| Catalogues | Drive or HTTPS links, related products, sharing approval, activation and archiving | Phase 1 local sample catalogue | Authenticated browser link and approval path plus sharing eligibility tests. Real external file access depends on sharing configuration. |
| Knowledge | Categorized list, approval, versioned content, language and product controls | Local category-specific drafts | Authenticated category and version flows, role restrictions from integration. Demo product linking and publication history remain open. |
| Training Studio | Ten sections, exact summary counts, versioned draft and approved instructions, structured messages, language, import, approval, feedback and version history | Shared section labels and structured conversation editor with local examples and revisions | Browser exercises example turns, reordering, instruction approval and saved revisions. Import saves draft examples for individual review. Demo instruction fields and approval history remain limited. |
| AI Providers | Configurable sample model capabilities, persisted non-secret routes, fallback and spending preferences | Same capability controls with session-local preferences | Browser exercises model config and safe credential placeholder. Live keys, model discovery, probes and enforceable spending controls require provider integration. |
| AI Playground | Shared context/capability controls and clearly labelled scripted comparison | Same | Browser checks scripted preview. Live context, generated comparison and real token usage require adapters. |
| Team | Existing staff invitation, member state/role edits, readable labels, scoped workload and confirmed order counts, and assignment links | Sample team and workload | Role, provisioning and workload integration. Historical per-person performance trends remain open. |
| Instagram comments | All/Post/Reel disconnected states | Synthetic Post/Reel list | Live groups, ingestion and reply actions depend on Phase 3. |
| Automation | Persistent draft scope, keyword, preferred language, working hours, escalation and lead scoring | Shared session-only preference form | Workspace settings transport. No live dispatch or scheduled workers. |
| Notifications | Scoped All/Unread/Read views, related entity links, read and mark-all actions | Sample notifications and read toggle | Read-state scopes verified in cloud and emulator. Read-state pages use stable document order. |
| Integrations and audit | Firestore health, channel and provider status, link workflow, authorized audit history with action filtering, actor resolution and related entity links | Safe connection preview and audit placeholder | Workspace security tests. Actor/date filtering remains open. |

Browser identity, rules and cloud query checks are independent. The owner's cloud browser session is still a separate acceptance check.

## Phase 2.4 additions

| Workflow | Authenticated Firebase | Demo |
| --- | --- | --- |
| Company profile | Persisted and versioned | Local preview |
| Company switching and staff membership | Authorized persistent companies | Single synthetic company |
| Product and customization offerings | Persisted in existing product flow | Local product editor |
| Social Accounts and Social Comments | Offline readiness, empty unsynchronized comments | Same readiness with explicitly labelled synthetic comment examples |
| Existing CRM modules | Existing specialized views with company-scoped data | Existing synthetic specialized views |

## Phase 2.5 cloud activation

See the owner acceptance checklist for live branding, workspace switching, independent tabs and the specialized modules. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).

## Phase 3 integration changes

Existing internal Inbox, product, catalogue, training, lead and follow-up workflows retain their previous authenticated and Demo Mode routes. The authenticated Inbox supports connected account filtering. Social Comments reads bounded company records while Demo Mode retains samples. Integration Operations requires a company administrator. The four live platform connections remain unavailable.

## Phase 3A

Existing manual CRM views are preserved. Instagram adds optional account authorization, inbound projection, manual reply controls and lead attribution for authorized workspaces. Demo Mode continues using its existing examples. Controlled live workflow results remain pending.
