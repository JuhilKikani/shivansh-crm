# Phase 1 implementation report

## Delivered

- Next.js App Router foundation with strict TypeScript, Tailwind and shadcn-style Radix components. The responsive sidebar, search, breadcrumbs, keyboard shortcuts and persistent theme and sidebar preferences are available across the workspace.
- A sample dashboard with ten KPIs, six chart views, recent sales activity, follow-ups and integration status. The inbox includes five language styles, mode controls, a local composer, sample drafts, catalogue sharing, internal notes and a customer panel.
- Kanban and table lead views with filtering, manual creation and editing, internal notes and activity. Product grid, list and add/edit flows accept local image previews and keep commercial fields unconfigured in the initial fixtures.
- Simulated OpenAI and Anthropic settings, capability-specific model selections, spending limits, task overrides, side-by-side scripted playground, and a local AI Training Studio. Instagram settings show the channel disconnected and explain when OAuth and sync become available.
- Firebase Auth and Admin configuration, session cookie exchange, server-side workspace/role checks, email/password sign-in and password reset screens, an optional Google sign-in button, Firestore and Storage rules and indexes, and CI checks. The admin-only functions available in Phase 1 are local simulations.

## Files and dependencies

| Area | Added or updated |
| --- | --- |
| Runtime and config | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `.gitignore`, `.env.example` |
| Firebase | `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `src/lib/firebase/`, `src/app/api/session/route.ts` |
| Application | `src/app/` layouts, routes and styles, `src/components/`, `src/features/`, `src/lib/crm/`, `src/lib/integrations/`, navigation and auth policy |
| Verification | `tests/`, `playwright.config.ts`, Vitest configurations and `.github/workflows/checks.yml` |
| Documentation | README, AGENTS, product requirements, architecture, schema, roadmap, testing, progress and this report |

Runtime dependencies include Next.js, React, Firebase, Firebase Admin, Zod, Lucide, Recharts, React Hook Form, Radix UI, next-themes and Sonner. Tailwind/PostCSS, ESLint, Vitest, Playwright, Firebase CLI and Rules Unit Testing support development. See the lockfile for exact versions.

## Run locally

From MEXMO, run `npm ci` and `npm run dev`. Use `npm.cmd` where Windows PowerShell blocks the npm shim. Open `http://localhost:3000`. The demo uses loopback and starts with no environment configuration. Edits to mock data last for the current workspace navigation session and reset on reload.

For Firebase sign-in, configure the public Firebase Web settings in [.env.example](../.env.example), matching `FIREBASE_PROJECT_ID`, a `FIREBASE_WORKSPACE_ID`, and an exact `APP_ORIGIN` (HTTPS in production). Provide Admin credentials through Application Default Credentials outside the repository. Use `NEXT_PUBLIC_GOOGLE_SIGN_IN` to show the Google option after configuring Firebase. For local emulators, use `demo-shivansh`, enable both emulator switches and set `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:19099` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:18080`. Create verified staff identities and matching active membership records in the emulator. Configure the Firebase password-reset action handler URL as `/reset-password` on the chosen application origin for that screen. Staff account creation is an admin provisioning step.

## Verification on 6 December 2026

| Check | Result |
| --- | --- |
| ESLint and strict TypeScript | Passed |
| Vitest | 8 unit tests passed |
| Firebase rules emulator | 3 tests passed, including assigned conversation reads, workspace isolation and denied Storage mutations |
| Firebase Auth emulator | Passed session issuance and protected-page checks for anonymous, uninvited, invited, wrong-role and inactive users. Foreign-origin requests were rejected. |
| Playwright in Edge | 2 desktop/mobile tests passed. Covered theme persistence, navigation, lead and product creation, an inbox reply, model discovery simulation, Instagram connection dialog and browser errors. |
| Additional local browser smoke | All 19 sidebar routes responded. Verified rendered charts, date filtering and mobile viewport width. |
| Next.js production build and smoke | Passed. An unauthenticated request redirected to sign-in without rendering demo content. |
| Production dependency audit | Zero vulnerabilities reported by npm audit after dependency updates. |

## Security and limits

The server verifies Firebase ID tokens before issuing a short-lived HttpOnly cookie and rechecks active workspace membership for protected pages. Production requires HTTPS for session setup and never accepts local demo mode. Client writes and Storage reads/writes are denied by the initial rules. AI credentials are represented by a marker in a modal and no real key is accepted by that interface.

Firebase-authenticated staff see the protected shell and empty data states until real repositories are connected. Google sign-in and actual password-reset email delivery depend on provider and template configuration. Customer data, Meta OAuth, webhooks, provider calls, secure runtime storage of provider keys, workers and deployment remain pending. Keyboard and mobile smoke coverage is narrower than a full accessibility audit. Product and training edits are demo-local.

## Next development phase

Phase 2 connects the CRM domain repositories to Firestore and implements durable lead, conversation, product and follow-up operations. Confirm the dedicated GitHub repository before staging or wiring CI. Phase 3 connects Meta after permissions and account routing are verified.
