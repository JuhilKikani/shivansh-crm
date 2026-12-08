# Deployment plan

## Environments and configuration

Use local Firebase emulators, a dedicated development/staging Google Cloud and Firebase project with a Meta test setup, and an isolated production project with the approved Meta app/account. Separate Vercel preview and production settings and never route previews into production dependencies. Set Firebase and workers in compatible regions based on business requirements. Verify billing, quotas and region compatibility before provisioning.

| Scope | Planned inputs |
| --- | --- |
| Browser | Public Firebase Web App configuration and application origin. Public Firebase identifiers carry no server privileges. |
| Vercel server | Firebase project ID, trusted origins, GCP workload identity pool/provider and scoped service account, server feature flags and session settings. |
| Firebase runtime | Region, account binding, explicit Meta API version, callback origin, queue names and operational policy settings. |
| Secret Manager | Meta app secret, webhook verify token, scoped access tokens and runtime-managed provider credentials. OAuth redirect values are configuration. |
| GitHub | Protected branch, required CI checks and environment-specific deployment identity. |

Prefer workload federation from Vercel with short-lived credentials. Verify the chosen Firebase Admin credential flow against Firestore, Auth and queue access during Phase 1. Use Cloud Functions runtime service identities for Google Cloud resources. [Vercel OIDC for GCP](https://vercel.com/docs/oidc/gcp), [Firebase task queues](https://firebase.google.com/docs/functions/task-functions).

## Release order

1. Confirm the repository boundary. Provision environment projects, enable services, configure Firebase Auth, Firestore, Storage, Secret Manager and Cloud Tasks, and bind least-privilege IAM.
2. Run CI against mocks and emulators. Deploy additive Firestore indexes and compatible rules before routes depend on them. Verify index readiness and run schema migration checks on fixture data.
3. Deploy versioned Firebase Functions and Cloud Tasks settings, then deploy Next.js to Vercel. Verify sign-in, staff roles, denied access, queue dispatch, feature flags and rollback capability.
4. Register exact Meta callback URLs and subscriptions in the correct environment, verify scope and signature behavior, connect the test account and validate sync. Production starts with automation off.
5. Complete production smoke and approved pilot checks. Enable features per workspace/account with logged rollout decisions and agreed thresholds.

## Monitoring and recovery

Alert on webhook durability failures, subscription/token health, oldest queued job, retry spikes, unknown sends, invalid provider config, quota, budgets, fallback and endpoint errors. Expose dashboards linked by correlation ID with redacted metadata. Assign someone to triage each alert and test notifications in staging.

For an incident, disable affected automation, preserve inbound processing when healthy, and pause outbound queues where necessary. Review unknown sends before replay. Roll back Vercel to the previous healthy deployment and redeploy the previous verified Functions artifact with compatible rules and indexes. Restore prior non-secret configuration through the app. Use backups and rehearsed forward fixes for data migrations, apply deletion history after restore and verify service health before resuming. Define recovery time and data loss targets with the owner.
