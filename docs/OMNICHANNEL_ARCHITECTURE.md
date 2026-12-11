# Omnichannel architecture

The CRM models Instagram, Facebook, WhatsApp Business, YouTube and internal conversations. External adapters will verify raw provider requests, identify the verified connected account and normalize provider payloads to the shared message or public comment contract. The account and customer identity namespaces retain workspace, platform and account IDs. Usernames and display names are descriptive fields. Identity linking must be explicit and remain within a company.

Existing internal conversations and messages stay readable. External messages and comments carry stable provider event/object IDs, source attribution, direction or reply status, visibility and timestamps. A normalized YouTube event can represent a public comment. Social Account cards, Inbox channel filters and Social Comments are available as offline preparation. External ingestion, synchronization, credentials and sends belong to later phases.

Future ingress must verify signatures before routing, reject unknown accounts, use stable event identity for idempotency and record the resolved workspace in every job. Before external messaging, check the global switch, current workspace and account policies, capability, current provider permissions, conversation mode, opt-out and spend limits. Persist send intent and result across retries. Use versioned business policy and workspace-scoped AI context. Phase 2.4 has no live adapters registered.

## Phase 3 implementation

Signed batches, durable event processing, scoped customer identities, private message and public comment projections, sync checkpoints and policy-controlled synthetic output now share one server-side engine. See [adapter architecture](INTEGRATION_ADAPTER_ARCHITECTURE.md), [event processing](EVENT_PROCESSING.md) and [messaging policy](MESSAGING_POLICY_ENGINE.md).
