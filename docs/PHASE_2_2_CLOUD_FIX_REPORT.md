# Phase 2.2 cloud database and runtime fix

## Cloud diagnosis

The earlier cloud list failures returned Firestore code 9 (`FAILED_PRECONDITION`). At that point the project had no ready composite indexes. By the start of Phase 2.2, Firestore reported all 169 indexes in `firebase.indexes.json` ready, and the default list queries, including Products, succeeded against the live workspace.

The Dashboard and Analytics still failed. The aggregate for leads in the selected date range applies `archived == false` and a lower bound on `createdAt`. Without an explicit sort the administrator query required a `leads` collection-scope index ordered by `archived ASC, createdAt ASC`. This index was absent. The repository now explicitly uses `createdAt DESC`. Both required collection-scope indexes were already in the checked-in configuration and ready in Cloud Firestore.

| Query scope | Composite index used |
| --- | --- |
| Administrator | `leads (archived ASC, createdAt DESC)` |
| Sales executive | `leads (archived ASC, assignedTo ASC, createdAt DESC)` |

Live probes confirmed the corrected date-range count for both scopes and the existing stage, priority, product, assignment and overdue count queries. Counts use the same filters and include the same records.

The bootstrap check authenticated to Firebase Auth and the default Firestore database in `shivanshcrm` using ADC. SDK reads confirmed `shivansh-development` and an active administrator whose Firebase account was enabled and email verified. The local cloud configuration targets that project and workspace with emulator switches disabled.

## Firestore deployment

The initial live rules contained an unconditional allow. The checked-in rules restrict access by workspace and membership. Following owner approval, the Firebase CLI successfully published the reviewed rules and index configuration:

```powershell
npx.cmd firebase deploy --only firestore:rules,firestore:indexes --project shivanshcrm
```

Post-deployment verification confirmed that the live rules match the repository, an anonymous direct Firestore document read returned HTTP 403, and all 169 composite indexes are ready. The CRM server uses the Firebase Admin SDK and its IAM credentials. The index error occurred on that path independently of Security Rules. The deployment was scoped to Firestore rules and indexes. Firebase Storage remains disabled.

## Browser runtime and errors

The source in the error overlay aborted its fetch during effect cleanup without an explicit reason. Next.js reported the resulting `AbortError` at that cleanup line during the dashboard effect lifecycle. CRM effect-driven reads now share a lifecycle helper covering Strict Mode setup and cleanup, route changes, rapid filters and refreshes. It avoids starting work discarded in the same turn, aborts requests already in flight, and prevents cancelled results and errors from updating the page. The client traces the signal through response parsing.

Lists distinguish empty results from fetch failures. Dashboard metric counts show zero for an empty workspace. CRM API failures return structured codes and a correlation ID. The server logs the safe code, status and ID for backend failures, and the API uses safe messages for index, connectivity, credential, permission, query, quota, validation and resource errors.

## Module and persistence coverage

Cloud Firestore default queries passed for Live Inbox, Leads, Follow-ups, Products, Product Categories, Catalogues, Customers, AI Training Studio, Knowledge Base, Sales Team, Notifications and Settings. The corrected shared Dashboard and Analytics queries also passed. These checks used the Firebase Admin SDK, including the application repository path. A further 34 live query probes passed across prefix search, archived lists, field filters, staff assignment, customer scope and approved knowledge.

A separate, explicitly labelled synthetic workspace was used for real Cloud Firestore writes. The test created a product, customer, lead, catalogue with an external URL, follow-up, knowledge entry and training example. It changed the lead to Qualified and read the records back through a new Firebase Admin app. Dashboard counts reflected the writes and a read-only follow-up check confirmed the persisted catalogue URL and product association. The isolated synthetic records were retained for inspection. No existing business records or Firebase Authentication accounts were modified.

## Verification

| Check | Result |
| --- | --- |
| ESLint and strict TypeScript | Passed |
| Unit tests | 19 passed, including lifecycle cancellation and safe missing-index diagnostics |
| Auth and Firestore integration | Passed against the Storage-free emulator suite |
| Firestore rules | 2 passed, with the Storage rules test skipped |
| Authenticated Playwright with Edge | Passed for empty Products, zero Dashboard counts, delayed response during a rapid filter change, route navigation and CRM persistence after refresh and a new browser instance. The runtime regression recorded no browser page errors. |
| Application restart and reauthentication | Against the same Firestore emulator, an authenticated read found the saved lead after restarting Next.js. Sign-out cleared the session cookie, the unauthenticated read returned HTTP 401, and signing back in restored access to the same lead. |
| Cloud persistence | Passed through the real application repository and an independent Firebase Admin app |
| Production build | Passed |

## Files changed

- `src/lib/firebase/crm-repository.ts` and `src/lib/firebase/crm-response.ts`
- `src/lib/crm/read-request.ts` and `src/lib/crm/backend-error.ts`
- `src/features/crm-client.ts`, `src/features/crm-dashboard.tsx`, `src/features/crm-details.tsx` and `src/features/firebase-crm.tsx`
- `tests/unit/crm-runtime.test.ts`, `tests/auth/crm-runtime.mjs`, `tests/auth/crm-cases.mjs` and `tests/auth/session.mjs`
- `tests/cloud/crm-persistence.test.ts` and `vitest.cloud.config.ts`
- `docs/PROGRESS.md`, `docs/TESTING.md` and this report

## Remaining verification and Phase 3

Authenticated browser testing used the Firebase emulators. The owner's signed-in browser against `shivanshcrm` remains to be checked, including refresh, navigation, browser restart, Next.js restart and signing out and back in. Cloud repository verification and the Firestore deployment are complete. Phase 3 remains pending owner review.
