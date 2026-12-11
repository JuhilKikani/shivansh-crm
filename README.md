# Shivansh CRM

An Instagram inbox and sales CRM in development for Shivansh Embro, a B2B manufacturer of oversize T-shirts, polo T-shirts, hoodies and custom embroidery. It will help a sales team handle enquiries, qualify leads and track orders, with optional AI support for Gujarati, Hindi, English, Hinglish and Roman Gujarati.

**Status** — The Firebase-backed Phase 2 CRM is available for local verification. See the [Phase 2 implementation report](docs/PHASE_2_IMPLEMENTATION_REPORT.md), [Firebase setup](docs/FIREBASE_SETUP.md), [permission matrix](docs/ROLE_PERMISSION_MATRIX.md) and [data management guide](docs/DATA_MANAGEMENT.md).

For the Spark setup using Drive links, see [Firebase setup](docs/FIREBASE_SETUP.md) and the [Phase 2.1 report](docs/PHASE_2_1_IMPLEMENTATION_REPORT.md).

## Run the local demo

Use Node.js 22 or newer. Run `npm ci` followed by `npm run dev`, then open `http://localhost:3000`. In Windows PowerShell, use `npm.cmd` if the shell blocks npm's PowerShell shim. Leave Firebase variables unset to open the clearly labelled, loopback-only demo. Demo edits stay in memory while navigating within the workspace and reset on reload.

See [.env.example](.env.example) and [Testing](docs/TESTING.md) for Firebase emulator and staff session checks.

## Project documentation

| Topic | Document |
| --- | --- |
| Product scope and outcomes | [Product requirements](docs/PRD.md) |
| Services, events and send flow | [Architecture](docs/ARCHITECTURE.md) |
| Collections, indexes and data lifecycle | [Database schema](docs/DATABASE_SCHEMA.md) |
| Reply, lead and handover rules | [AI agent rules](docs/AI_AGENT_RULES.md) |
| Provider configuration and fallback | [AI provider architecture](docs/AI_PROVIDER_ARCHITECTURE.md) |
| Dynamic compatibility and reasoning settings | [Model capabilities](docs/MODEL_CAPABILITIES.md) |
| Meta permissions, webhooks and policy | [Instagram integration](docs/INSTAGRAM_INTEGRATION.md) |
| Workflows and interaction design | [UI/UX requirements](docs/UI_UX_REQUIREMENTS.md) |
| Access control and operational security | [Security](docs/SECURITY.md) |
| Planned application endpoints | [API reference](docs/API_REFERENCE.md) |
| Build order and release gates | [Development roadmap](docs/DEVELOPMENT_ROADMAP.md) |
| Environments, release and recovery | [Deployment](docs/DEPLOYMENT.md) |
| Automated coverage and rollout gates | [Testing](docs/TESTING.md) |
| Status and unresolved decisions | [Progress](docs/PROGRESS.md) |

Development follows the [roadmap](docs/DEVELOPMENT_ROADMAP.md) and [repo instructions](AGENTS.md).

## Company workspaces

Sign in once to access authorized companies. Use the company switcher or open a company URL at `/w/{workspace}/dashboard`. Owners manage companies and admins manage each company's staff. See the [architecture](docs/MULTI_COMPANY_ARCHITECTURE.md), [switching design](docs/WORKSPACE_SWITCHING.md), [omnichannel foundation](docs/OMNICHANNEL_ARCHITECTURE.md) and [approved provisioning process](docs/WORKSPACE_MIGRATION_PLAN.md).

## Phase 3 integration foundation

The shared engine supports signed synthetic ingestion, workspace-scoped projection, recovery and simulated outcomes. The Integrations page shows connection readiness and bounded administrator diagnostics. Live platform integration remains subject to channel review. See the [implementation report](docs/PHASE_3_IMPLEMENTATION_REPORT.md).
