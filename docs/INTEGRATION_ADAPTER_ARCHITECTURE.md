# Integration adapter architecture

An adapter identifies destinations and normalizes verified events into the shared channel types. Optional methods describe authorization, account inspection, refresh and disconnect, paginated synchronization, replies and typed provider errors. The registry checks planned support, installation, account status and account capability before returning an adapter. `liveAdapters` is empty in Phase 3. The synthetic adapter runs against the local demo Firestore emulator and uses signed fixture envelopes.

Each connected account belongs to one company. Platform, optional provider namespace and external account ID identify its global routing entry. The company and account must still be valid when an event is accepted and projected. A connection revision protects queued work from account reconnection. Use the [capability matrix](CHANNEL_CAPABILITY_MATRIX.md) to distinguish platform scope from currently enabled behavior.
