# Webhook ingestion

The bounded raw-body reader rejects oversized requests, including streamed bodies without a declared content length. The signature helper compares a fixed SHA-256 HMAC against the raw bytes using constant-time comparison. The subscription challenge is a separate verification step. The engine identifies accounts and resolves the verified route only after the signature check.

A delivery can be replayed after partial persistence. The engine stores one event per workspace, platform, internal account, event type and provider event ID. Successful acknowledgement in a future HTTP endpoint must follow durable writes. An unknown destination fails closed. The live route, providers' response semantics, ingress rate limits and flood controls belong to the respective activation phases. [Meta Webhooks](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/)
