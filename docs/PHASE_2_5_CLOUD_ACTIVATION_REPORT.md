# Phase 2.5 cloud activation and acceptance

## Cloud verification on 8 December 2026

The existing bootstrap check reached Auth and default Firestore for shivanshcrm using ADC with emulator switches off. The Embro workspace creator has an enabled, verified Auth identity. Both workspaces grant this same identity active administrator and owner access. Its discovery document lists both IDs.

| Workspace | State | Direct collection counts |
| --- | --- | --- |
| shivansh-development | Active, revision 2, owner grant, legacy timezone Asia/Kolkata | auditLogs 2, companyProfileVersions 1, settings 1, users 1 |
| shivansh-blanks | Active, Shivansh Blanks, owner grant | auditLogs 1, users 1 |

Embro has profile fields for name, slug, business type, description, product and service categories, logo and accent, languages, country, currency, timezone, working hours, email, phone, WhatsApp, website and address. Approved business policies use the company-scoped versioned knowledge workflow.

The existing provisioning script ran with the verified administrator UID in read-only mode. Exact proposed operations were `changes: []`. Seven writes apply to a fresh target. Both roots, memberships and discovery entries already satisfy the script. No cloud mutation was approved or performed. This snapshot cannot establish what existed before the earlier activation.

## Rules, Storage and tests

The active cloud.firestore release contained one source matching firestore.rules after line-ending and trailing whitespace normalization. It checks archived status, active membership, role, assignment and notification recipient. Direct writes and private discovery and routing reads have no allow rule. The legacy rule allows a qualifying membership under a missing root. Archive companies through Manage Companies to preserve their roots. An anonymous cloud conversation read returned HTTP 403 PERMISSION_DENIED. See the final acceptance section for the later signed-in cloud tests.

CRM Storage is disabled. The Firebase Storage bucket-list API returned IAM_PERMISSION_DENIED. The owner opened Storage in the shivanshcrm Firebase Console and saw a prompt to upgrade the project to use Storage. This completes the console availability check. The underlying bucket inventory remains unverified. No billing, indexes or services were changed.

Local checks passed for ESLint, strict TypeScript, 24 unit tests, production build, five rules/routing emulator checks and synthetic provisioning with seven initial operations and zero on rerun. One read-only cloud fixture test passed for repository queries. The project has one workspace marked synthetic. A live two-company write rehearsal requires approval for a second isolated fixture.

The Storage-free authenticated emulator suite passed, including specialized desktop/mobile workflows, session restart and re-login, multi-company data isolation, roles, stale-response and independent-tab tests. Both desktop and mobile Demo Mode Playwright tests passed.

During initial activation the live Embro profile had an empty serviceCategories array. The provisioning tool preserves this field. Proposed separate owner-authorized profile edit: add Embroidery, DTF printing, Screen printing and Puff printing through Company Profile with its version and audit history. Both configured company accents differ.

The initial production-mode localhost HTTP listener was unsuitable for secure session creation. The replacement development runtime uses real Firebase at http://localhost:3250. The web Auth project configuration is reachable, localhost is authorized and the existing owner supports password sign-in. The replacement login page returned 200, token validation rejected an invalid synthetic token with 401, and the private CRM endpoint rejected an anonymous request with 401. The owner confirmed successful sign-in, saw Shivansh Embro and Shivansh Blanks alongside the Manage Companies action, and successfully switched company in the signed-in cloud browser session. The owner refreshed separate Embro and Blanks tabs and browsed Products, Catalogues and other screens in Blanks while Embro stayed open in its own tab. Both tabs retained their company context. After selecting Blanks from Embro, the owner opened /dashboard in a new tab and confirmed it opened Blanks. The local Next.js development server then restarted on the same origin and reported ready. With the earlier tabs still open, the owner opened the general dashboard again after the restart. It opened Shivansh Blanks without prompting for sign-in. The owner signed out from Shivansh Blanks and opened the general dashboard. It prompted for sign-in. After signing back in with the existing account, the owner landed on Shivansh Blanks. The owner repeated rapid switches from Embro to Blanks several times and reported that Embro branding did not reappear in Blanks. This confirms the visible branding check. In Social Accounts, the owner confirmed that Instagram, Facebook, WhatsApp Business and YouTube each showed as disconnected in both Embro and Blanks.

The owner opened Social Comments in both Shivansh Embro and Shivansh Blanks and confirmed that each displayed zero comments.

## Owner acceptance checklist

1. Sign in privately with the existing account. Confirm both names in the switcher. Switch Embro to Blanks and back. Check both URLs, names, profiles and branding.
2. Open one company per tab. Refresh each, navigate independently and switch rapidly during list loading. Confirm that records, notifications and unsaved drafts belong to the company in the URL.
3. Check last-company selection through the unscoped dashboard. Repeat after a server restart and after signing out and back in.
4. On desktop and mobile, open Dashboard, Live Inbox, Leads (Kanban and table), Follow-ups, Products and Services, Catalogues, Customers, AI Training Studio, Knowledge Base, AI Providers, AI Playground, Automations, Sales Team, Analytics, Notifications, Social Accounts, Social Comments, Company Profile and Manage Companies in both workspaces.
5. Check contact, category, description, branding and language fields and versioned policies. Save only genuine owner-approved information. Verify independence from the other company's profile and product/service editors.
6. Confirm Instagram, Facebook, WhatsApp Business and YouTube are disconnected, YouTube uses public comments, external traffic is absent and automatic replies are disabled.

## Recovery and open gates

Git resolves to the CRM directory and its own .git directory. Local HEAD 66be247 tracks only README.md. The configured origin names JuhilKikani/shivansh-crm. The initial activation check found that GitHub returned public visibility without authentication. A local scan of 159 candidate files found no matches for common private key, Firebase service account, Google key, OAuth token, GitHub token or provider key patterns. No Git configuration, staging, commit or push occurred. After owner confirmation and baseline approval, review candidate files and scan for secrets, stage the intended sources, commit and verify recovery from the approved private remote.

Phase 2.5 is open for owner acceptance, authenticated live isolation and a recoverable source baseline. Phase 3 remains pending.

## Final Phase 2.5 acceptance

GitHub's authenticated API verified that JuhilKikani/shivansh-crm is private and main is its default branch. Before the baseline, local main and remote HEAD both pointed to 66be247, which tracked README.md. The staging area was empty. The reviewed baseline adds 158 project files. The local review list is artifacts/private/phase-2.5-stage-candidates.txt. A pattern scan found zero credential matches in the candidate sources and reachable Git history. The environment template has empty credential values and safe defaults. The owner approved the baseline commit, annotated phase-2.5-stable tag and push. The tag identifies the baseline commit. The recovery check compares a fresh private checkout with the tagged commit.

The real cloud returned 403 PERMISSION_DENIED for an anonymous Firestore read. The read-only synthetic query suite passed. The single existing synthetic workspace has the real owner as its only member, so it cannot establish signed-in nonmember isolation. After explicit approval, two temporary verified synthetic Auth identities used CRM session cookies and direct Firestore ID tokens. Authorized reads passed. The nonmember could neither read nor write the other workspace through the CRM, and direct Firestore denied a nonmember read and a client write by a member. The CRM rejected foreign record IDs and linked records. Settings stayed independent, the same identity had different roles in the two workspaces, and archived access was denied. The temporary accounts, grants and direct-rule probe records were removed. The new synthetic workspace was archived with its synthetic CRM records.

Local authorization now requires a workspace root for both server access and direct Firestore reads. Existing roots without status retain their legacy default, and both business roots exist in cloud. The owner separately approved publication. Only Firestore rules were deployed. The active cloud release matched the reviewed local source and rejected an anonymous conversation read with HTTP 403 after deployment.

Embro has four saved service category entries. Embroidery matches the requested name. DTF Printing, Screen Printing and Puff Printing are absent under a case-insensitive comparison. Review the category names under Company Profile and save the approved labels there.

ESLint, strict TypeScript, 24 unit tests, the production build, and six Firestore and Storage emulator checks passed. The authenticated emulator browser regression passed on desktop and mobile, including specialized screens, workspace URLs and stale-response isolation. Two Demo Mode browser tests passed. The full screen walkthrough used a synthetic workspace. The owner-browser acceptance covered both real companies as recorded above. The approved private recovery baseline is the last infrastructure gate before Phase 3.
