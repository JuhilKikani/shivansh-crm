# Working on Shivansh CRM

Follow the [roadmap](docs/DEVELOPMENT_ROADMAP.md) and record scope, evidence and open risks in [progress](docs/PROGRESS.md) after every phase. Keep work within the requested development phase.

- Use Next.js App Router, TypeScript, Zod, Tailwind CSS, shadcn/ui and Lucide. Keep Firebase Admin, Meta, Secret Manager and provider code server-only. Share domain contracts between Next.js and Firebase workers.
- Verify identity, workspace membership, role and object access server-side. Test Firestore and Storage rules in the emulator. Keep request bodies, credentials and customer text out of operational logs.
- Keep manual CRM, catalogue and eligible manual Instagram replies independent of AI. Route AI through the provider interface and validate model capabilities, configuration and structured output.
- Use the official Meta API. Preserve event identity and send state across retries. Check the global switch, conversation mode and channel policy at send time. Keep live automation disabled through testing and staged approval.
- Store business policies and approved facts through versioned configuration. Use synthetic fixtures and stub all outbound Instagram requests in automated tests.
- Backend integration must never silently replace specialized user interfaces or remove previously approved functionality. Every development phase must preserve existing functional requirements and perform feature regression testing. Demo Mode and authenticated Firebase Mode must maintain equivalent supported business workflows wherever applicable.
- For each code phase run lint, TypeScript checking, unit tests, emulator integration tests and production builds. Log actual results and mark skipped checks explicitly. Update the relevant design docs when behavior changes.

Scope Git commands to this project. The initial Git root was the parent Desktop directory. Confirm the designated GitHub repository before staging, pushing or connecting a deployment.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Company isolation and channel boundaries

- Scope every business operation to an independently authorized company workspace.
- Route every social event to its verified connected account and workspace.
- Retrieve AI knowledge only from the authorized company.
- Keep switching, tabs, caches, requests and drafts isolated by workspace.
- Preserve approved specialized functionality and test it across both application modes.
- Present unsupported capabilities as unavailable and keep unconnected channels offline.

## Integration engine guardrails

Verify raw provider signatures before lookup. Bind events and credentials to the account and company. Recheck connection revisions at processing time. Keep provider sends and synchronization outside browser clients and keep every live adapter disabled until its channel phase is approved. Use local emulator fixtures for synthetic events and outgoing tests.

## Instagram Phase 3A

Use Business Login for Instagram and keep official endpoint calls server-only. Use mocked transport in automated tests. Public callback, live authorization, approved import and controlled manual replies each require the applicable owner approval.
