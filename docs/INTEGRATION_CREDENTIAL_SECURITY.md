# Integration credential security

The server-only CredentialVault stores AES-256-GCM envelopes in a private workspace subcollection. Associated data binds the workspace, platform, account, purpose and key ID. The keyring lives outside Firestore. The envelope records its key version and AES-256-GCM requires a 32-byte key. Provisioning, rotation and revocation use transactional revisions. Revocation replaces the active envelope and advances the revision. An expired or revoked credential cannot be read through the vault.

Production provisioning requires an approved backend key source, recovery and key rotation procedures, access review and a credential incident process. Firebase Admin credentials and provider tokens stay out of operational logs and browser responses. Account health shows credential metadata only. Existing Firestore rules deny direct client access to private integration paths.
