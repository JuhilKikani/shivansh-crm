# Social account routing

The server-only registry reserves a unique SHA-256 key over the platform and verified provider account ID in `socialAccountRoutes`. A transaction ties the reservation to an internal account record below its company. The same external identity cannot be registered with another company or a different internal account ID. A repeat for the same owner is safe. The transaction checks company status and preserves the internal account identity.

Future verified ingress resolves the platform and external account ID through the registry. Resolution confirms an active company and a matching connected account document before returning safe routing identifiers. Disconnected, missing, inconsistent and archived destinations are rejected. Browser workspace selection never participates. Direct client rules deny routing and credential metadata. Ownership transfer or release requires a separately authorized workflow.

The per-account model supports multiple accounts and optional server-side credential references, not secret values. No public write or webhook entry point is active in Phase 2.4. Later workers must validate signatures before extracting routing keys and atomically maintain event identities.

## Phase 3 verified routing

Platform plus the external account and any provider namespace maps transactionally to one company and one internal account. The legacy key remains valid when the namespace is absent. Registration increments the connection revision. Ingestion records that revision, and processing quarantines jobs when the account revision or status has changed. Browser route and active company preferences have no role in incoming delivery.
