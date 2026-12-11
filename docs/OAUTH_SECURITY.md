# OAuth security

The foundation issues opaque random state, stores only its digest, and binds it to the authorized workspace, actor and platform. It expires after five minutes and is consumed transactionally. Consumption rechecks current administrator membership and workspace status. Callback URLs require exact membership in a server allowlist. The PKCE helper supplies an S256 challenge when the later provider flow supports PKCE. Future endpoints must choose their redirect configuration on the server and keep authorization codes out of URL logging.

Phase 3 contains no live exchange endpoint. Recheck each provider's redirect URI, PKCE, review and deauthorization requirements when implementing its adapter. [OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700.html)
