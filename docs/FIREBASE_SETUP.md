# Firebase setup

## Local environments

The credential-free demo runs with `npm.cmd run dev` when Firebase environment variables are unset. It stores sample edits in memory. Emulator CRM is a separate authenticated workspace.

1. Install Node.js 22+ and put Java 21 on PATH. From the project root, start `npx.cmd firebase emulators:start --project demo-shivansh --only auth,firestore`. Add `--import=./.firebase/local --export-on-exit` when you want data across emulator restarts. The first run can create the export by using only `--export-on-exit=./.firebase/local`.
2. Set the development values below in `.env.local`. Keep this file out of Git.
3. In a second PowerShell window set `$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099'` and `$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:18080'`, then run `npm.cmd run seed:emulator`. Save the printed one-time emulator credentials. The seed leaves existing test accounts and records intact.
4. Run `npm.cmd run dev`. Open `http://localhost:3000/login` and use one of the emulator-only accounts.

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=demo-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-shivansh
NEXT_PUBLIC_FIREBASE_APP_ID=demo-app
NEXT_PUBLIC_FIREBASE_USE_EMULATORS=true
FIREBASE_PROJECT_ID=demo-shivansh
FIREBASE_WORKSPACE_ID=shivansh-development
FIREBASE_USE_EMULATORS=true
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:19099
FIRESTORE_EMULATOR_HOST=127.0.0.1:18080
APP_ORIGIN=http://localhost:3000
CRM_STORAGE_ENABLED=false
```

## Firebase Cloud from this PC

1. Save the service-account file outside the repository at `C:\FirebaseCredentials\shivanshcrm-admin.json`. In the PowerShell window that will start the app, set `$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\FirebaseCredentials\shivanshcrm-admin.json'`.
2. Run `node scripts/bootstrap-cloud.mjs --check`. This checks reachability of Firebase Auth and Firestore against `shivanshcrm` without printing account records or changing data. Ensure the default Firestore database exists and Email/Password is enabled in Firebase Auth. Leave emulator switches off and emulator host variables unset. The existing `.env.local` uses the intended project and `http://localhost:3000`.
3. Create the intended staff identity using trusted Firebase administration. If the email is unverified, sign in on the CRM login page, choose Send verification email, and open the Firebase link in your inbox. Run `node scripts/bootstrap-cloud.mjs --status <uid>` to check `disabled`, `emailVerified` and provisioning state without displaying the email. Copy only its UID. Run `node scripts/bootstrap-cloud.mjs --bootstrap <verified-uid>` to create missing workspace, membership and settings documents. Existing records are preserved, and the script refuses to promote an existing membership or create a second first admin.
4. Run `npm.cmd run dev` from the same PowerShell window. Sign in, open Settings and use Test Connection. Before cloud rules or index deployment, obtain explicit approval for the Firestore-only command targeting `shivanshcrm`.

Storage is disabled when `CRM_STORAGE_ENABLED` is unset or false. The bucket option is needed only for the legacy opt-in upload workflow. Add Drive URLs in Catalogues, verify their sharing settings externally, then mark the record active and approved for customer sharing. The workspace stores link references and does not fetch their contents.

## Production configuration

Use matched Firebase client and Admin project IDs, an existing workspace, valid Application Default Credentials from a narrowly scoped service identity and an exact HTTPS `APP_ORIGIN`. Build the Next.js app with the production public Firebase Web values. Keep emulator switches and emulator host variables out of production. Deploy Firestore rules and indexes only with explicit approval. Phase 2 does not deploy any cloud resources.

Provision the first administrator through trusted Firebase and Firestore administration. Create a verified staff identity and the matching workspace membership document by UID, with role `admin`, status `active`, `displayName` and normalized lowercase `searchName`. The Team page can grant an existing verified enabled Firebase identity a sales-executive membership. It can then update the role or deactivate membership. No email is sent by the provisioning workflow. Password reset delivery requires a configured Firebase template and action handler.

## Phase 2.5 cloud activation

ADC reached actual Auth and Firestore with emulators off. CRM Storage is disabled. The owner confirmed that the project console requires an upgrade to use Storage. The operator lacks permission to list buckets. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).
