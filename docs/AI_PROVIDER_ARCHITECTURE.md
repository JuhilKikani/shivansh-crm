# AI provider architecture

## Service boundary

Server-only modules under `src/lib/ai` are planned for types, provider interface/registry, capabilities, configuration, routing, fallback, usage and response validation. Adapters live under `providers/openai` and `providers/anthropic`. Task modules define required capabilities, context builders and Zod output schemas. Adding another provider involves an adapter, capability translator, normalized error mapping and contract tests.

| Contract | Responsibility |
| --- | --- |
| `testConnection`, `listModels`, `getCapabilities` | Use credentials server-side, page the official model API, normalize status, capabilities and display data. |
| `generate`, `generateStructured` | Accept validated messages, bounded image input, model configuration and deadline. Map onto the provider API and normalize text, structured data, tool requests, stop reason and usage. |
| `ToolRequest`, `ToolResult` | Represent provider tool requests. A server executor checks the task allowlist and schema before a scoped read. Bound tool rounds and validate the final output. |
| `ProviderError` | Carry safe error code, retryability, provider request ID when safe, and optional retry delay. Keep exception bodies private. |

Conversation records, retrieval, prompts and approved examples belong to the CRM. Build each provider call from the same minimized application context. Store model-specific reasoning settings and only normal reply text, selected outputs and token counts.

## Admin lifecycle and task routing

Admin can add, replace, remove, enable and disable providers. Write candidate credentials to a new Secret Manager version and probe narrowly before publishing its reference. Retain the active configuration on a failed replacement. Audit connection changes, status and last successful check while returning only masked metadata. Disable routing immediately on disconnect and retire or destroy superseded credential versions according to the rotation policy. Rate-limit probes and refreshes.

Resolve global default plus optional task override for customer replies, comment replies, qualification, intent detection, summarization, complex requirements, sales analytics and image or design understanding. A task route defines primary and optional fallback provider/model/settings. Group compatible reply, extraction and intent in one structured call when route, privacy and approved context permit. Pin the config version to each run, recheck disable/privacy settings at dispatch and revalidate any restored configuration against currently connected providers.

Support request timeout, max retries and context cap alongside model-specific controls. Retry transient timeouts, throttling and server errors within the task deadline and budget, respecting Retry-After. Move to at most one fallback when transient attempts are exhausted and its model, privacy and budget all pass. Permanent auth/config errors, unsupported requests and refusals stop that route and alert or hand over as appropriate. No eligible provider leaves the inbox and CRM usable.

## Usage and spending

Write one attempt record per actual request including retries and fallback. Capture provider/model, latency, success, error class, attempt purpose, token counts including cached and reasoning when reported, applicable price version and estimated cost. Separate provider-specific cache dimensions and avoid charging reasoning twice when included in output. Distinguish absent usage from zero. Aggregate requests, failure/fallback rates, average latency, daily/monthly spending, estimated cost per AI-assisted conversation and per attributed qualified lead with explicit period and denominator. Include playground and probes in spend controls.

Set effective-dated admin pricing in a single reporting currency with explicit units. Compute a conservative spend reservation from bounded inputs/outputs and applicable rates. Reserve atomically against applicable daily and monthly workspace/provider limits before dispatch, then settle against reported usage and keep uncertain reservations pending review. Where enforceable limits apply, refuse a call with unknown pricing. On exhaustion, pause affected automation, emit deduplicated alerts and preserve manual handling. Label every cost estimate separately from actual provider billing.

## Company configuration

Non-secret provider, model, thinking, fallback, task and spend preferences use the workspace settings document. Future credentials may be company-dedicated or owner-managed with explicit per-company grants. Usage and spend attribution include workspace, channel, connected account and AI task. Credentials remain server-only. Phase 2.4 provider previews use scripted samples.
