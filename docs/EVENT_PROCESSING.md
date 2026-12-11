# Event processing

Verified events enter the workspace queue as pending. Leasing is transactional. A claimant gets a unique lease and a sixty-second recovery window. Projection rechecks the current lease, connection revision, company and account. Customer identity, conversation or comment projection and terminal event state commit together. Duplicate event deliveries reuse the same record. A separate provider resource key also deduplicates overlaps across event IDs.

Concurrent receipts update delivery status monotonically. Deletion signals use tombstones so later history cannot repopulate a deleted resource. Older records cannot replace a newer projected message or comment. Unsupported signals are retained as sanitized status. Failed work keeps the minimum normalized data needed for replay. Processed and quarantined work drops the normalized payload.
