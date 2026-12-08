# Workspace provisioning and rollback

Use the same verified Firebase Authentication UID for both companies. Confirm that it is the owner's current active administrator identity in `shivansh-development`. The script validates the named project, verification and membership. It accepts `demo-shivansh` with the configured local Auth and Firestore emulator endpoints or `shivanshcrm` with Application Default Credentials and cleared emulator variables.

## Read-only plan

```powershell
node scripts/provision-companies.mjs --dry-run shivanshcrm <verified-owner-uid>
```

Review the reported paths and fields with the owner. A fresh target normally yields seven document operations covering additive Embro profile/status metadata, an Embro owner grant, its audit row, the Blanks profile, its owner membership and audit row, and the owner's discovery index. Existing configured fields, workspace IDs, Auth identities, catalogue links and business collections stay in place. A conflicting Blanks root or staff membership aborts the transaction.

## Apply after explicit owner approval

```powershell
node scripts/provision-companies.mjs --apply shivanshcrm <verified-owner-uid> --approve-project=shivanshcrm
```

Re-run the dry run and confirm zero remaining changes. Sign in as the existing owner and verify both workspaces, distinct empty Blanks records and the preserved Embro workflows. This step updates Firestore metadata only. No rules or indexes are deployed by the script.

## Rollback

Keep the reviewed dry-run report and record pre-migration profile, status, membership and discovery metadata in a secure operator record. If the launch must be reversed, first archive Blanks through Manage Companies to stop access without deleting records. If needed, restore previous company metadata and discovery fields with an approved forward transaction based on the saved values. Preserve the existing Embro administrator and business data. An owner grant should only be changed after verifying continuing administrator access. For an application rollback, use a known recoverable project baseline with the prior bootstrap configuration.

## Verification

The emulator exercised dry run, seven planned document changes, apply, existing data preservation, a new company with empty products, and zero changes on repeat. Production dry run, cloud apply and owner browser acceptance are pending.

## Phase 2.5 cloud activation

The production dry run found an empty change set. No apply or rollback is needed for this inspection. Earlier cloud provisioning predates this inventory. See the [activation report](PHASE_2_5_CLOUD_ACTIVATION_REPORT.md).
