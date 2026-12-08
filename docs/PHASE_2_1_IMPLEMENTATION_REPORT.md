# Phase 2.1 implementation report

## Configuration and scope

The local Web configuration identifies `shivanshcrm`, with workspace `shivansh-development`, Auth domain `shivanshcrm.firebaseapp.com` and origin `http://localhost:3000`. Both emulator switches are off for cloud mode. The Web API key is present and remains in ignored local configuration. The Admin SDK already uses Application Default Credentials outside emulator mode. No ADC path variable, credential file at the intended location, or default gcloud ADC file was available in this session. Live Firebase reachability, first-admin login and cloud persistence remain unverified.

## Implementation

- Authentication and Firestore do not require a Storage bucket. A server-side `CRM_STORAGE_ENABLED=true` opt-in retains legacy uploads. Disabled file methods return 404 before Firebase initialization or writes. Existing file associations are preserved on record edits.
- Catalogues support Drive sharing links, optional alternative HTTPS links, language, active status, approval and internal notes. Products support optional photo and catalogue links and an image placeholder. Browsers open links on demand. The app neither fetches file contents nor infers public access from a URL.
- The authenticated catalogue retrieval service accepts product or category, prefers a matching language and only returns active, explicitly approved links. It preserves the exact stored URL. A typed share-history reference is ready for a future sender.
- The shell shows the current database environment. Settings shows project, workspace, session, role, Storage status and a Firestore connection check.
- Business queries retain bounded pagination and aggregate reports. The UI loads related records when the editor needs them. Session validation is reused within a server render, and Firestore limit errors return a retryable status. Spark quotas still apply.
- The project-targeted bootstrap script can check Auth and Firestore or create missing workspace data for an existing email-verified UID. It does not create passwords or overwrite an existing membership.

## Verification

- ESLint, strict TypeScript and the production build passed. All 14 unit tests passed.
- `test:crm:links` passed with Auth and Firestore only and an empty Storage bucket setting. It verified Auth and role enforcement, customer and lead changes, internal conversations, follow-ups, product records with and without external photos, catalogue creation and approval, access to approved links, disabled file methods, knowledge and training, and a lead read after restarting Next.js.
- Firestore Rules suite passed both Firestore tests. The legacy Storage rule case was skipped by design.
- Local production smoke confirmed the dashboard routes unauthenticated users to sign-in, the CRM API returns 401 and the demo does not render. No paid cloud resources were used.

Cloud write and persistence checks require working ADC and a verified administrator. After setup, use synthetic CRM data to verify the cloud flows and read back their records. Firestore rules and indexes require a separate explicitly authorized deployment targeting `shivanshcrm`. The legacy Storage configuration is for optional local testing. No billing, cloud infrastructure, live messaging or provider calls were enabled.

Use the [Firebase setup guide](FIREBASE_SETUP.md) for the credential check and first-admin procedure. Phase 3 remains pending.
