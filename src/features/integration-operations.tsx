import "server-only";
import { requireStaff, requireWorkspace } from "@/lib/firebase/session";
import { accountRecord, channelNames } from "@/lib/integrations/channels";
import { adminContext } from "@/lib/firebase/admin";
import { recoverIntegrationEvents } from "./integration-recovery";
import { Card } from "@/components/ui/primitives";

export async function IntegrationOperations({ workspace }: { workspace: string }) {
  await requireStaff("admin", workspace);
  const { root, company } = await requireWorkspace(workspace);
  const [accounts, events, actions] = await Promise.all([
    root.collection("socialAccounts").limit(25).get(),
    root.collection("integrationEvents").orderBy("receivedAt", "desc").limit(25).get(),
    root.collection("outgoingActions").orderBy("updatedAt", "desc").limit(25).get(),
  ]);
  const asOf = accounts.readTime.toMillis();
  const states = ["pending", "processing", "processed", "ignored", "retry", "failed", "quarantined"];
  const checkpoints = await Promise.all(accounts.docs.map(doc => doc.ref.collection("sync").doc("checkpoint").get()));
  const synthetic = adminContext().emulator && company.get("synthetic") === true;
  return <Card className="card-pad stack"><h2>Integration operations</h2>
    {accounts.empty ? <p>No accounts registered for this company.</p> : <ul>{accounts.docs.map((doc, index) => {
      const parsed = accountRecord.safeParse(doc.data());
      if (!parsed.success) return <li key={doc.id}>Account configuration requires review.</li>;
      const account = parsed.data;
      return <li key={doc.id}><strong>{account.name}</strong> ? {channelNames[account.platform]} ? {synthetic && "Emulator fixture ? "}{account.status}
        <details><summary>Account details</summary><p>Permissions: {account.permissions.join(", ") || "None granted"}</p>
          <p>Capabilities: {account.enabledCapabilities.join(", ") || "None enabled"}</p><p>Last synchronization: {account.lastSyncAt ?? "Never"}</p>
          <p>Last event: {account.lastEventAt ?? events.docs.find(event => event.get("accountId") === account.accountId)?.get("receivedAt")?.toDate().toISOString() ?? "None"}</p>
          <p>Last successful request: {account.lastSuccessAt ?? "None"}</p>
          <p>Credential status: {account.revokedAt ? "Revoked" : account.expiresAt && Date.parse(account.expiresAt) <= asOf ? "Expired" : account.credentialRef ? "Stored" : "Unavailable"}</p>
          <p>Rate limit: {account.rateLimitedUntil && account.rateLimitedUntil > asOf ? new Date(account.rateLimitedUntil).toISOString() : "No active limit recorded"}</p>
          <p>Synchronization: {checkpoints[index].exists ? checkpoints[index].get("complete") === true ? "Page sequence finished" : "Checkpoint saved" : "No checkpoint"}</p>
        </details></li>;
    })}</ul>}
    {events.empty ? <p>No integration events received.</p> : <><h3>Latest {events.size} events</h3><dl>
      {states.map(state => <div key={state}><dt>{state}</dt><dd>{events.docs.filter(doc => doc.get("state") === state).length}</dd></div>)}</dl></>}
    {actions.empty ? <p>No outgoing actions recorded.</p> : <><h3>Latest {actions.size} outgoing actions</h3><ul>{actions.docs.map(doc =>
      <li key={doc.id}>{doc.get("accountId")} ? {doc.get("state")}{doc.get("simulated") && " ? Simulated"}</li>)}</ul></>}
    {events.docs.filter(doc => ["failed", "quarantined"].includes(doc.get("state"))).map(doc => <div key={doc.id} className="row wrap">
      <span>{doc.get("accountId")} ? {doc.get("state")} ? {doc.get("errorCode")}</span>
      {synthetic && doc.get("state") === "failed" && !doc.get("manuallyRetriedAt") && <form action={recoverIntegrationEvents.bind(null, workspace, doc.id)}>
        <button className="button outline" type="submit">Retry event</button></form>}
    </div>)}
    {synthetic && events.docs.some(doc => ["pending", "processing", "retry"].includes(doc.get("state"))) &&
      <form action={recoverIntegrationEvents.bind(null, workspace, undefined)}><button className="button outline" type="submit">Process eligible events</button></form>}
  </Card>;
}
