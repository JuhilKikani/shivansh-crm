import "server-only";
import { Card } from "@/components/ui/primitives";
import { adminContext } from "@/lib/firebase/admin";
import { requireStaff } from "@/lib/firebase/session";
import { instagramDraft } from "@/lib/integrations/instagram/connection";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { confirmInstagram, startInstagram } from "./instagram-actions";

export async function InstagramConnection({ workspace, draftId }: { workspace: string; draftId?: string }) {
  const staff = await requireStaff("admin", workspace);
  const config = instagramConfig();
  if (!config) return null;
  const draft = draftId ? await instagramDraft(adminContext().db, workspace, staff.uid, draftId) : null;
  return <Card id="instagram-authorization" className="card-pad stack"><h2>Instagram account authorization</h2>
    <p>{config.unifiedConfigId ? "Unified Login" : "Instagram Login"}, API {config.version}</p>
    {draft ? <><dl><dt>Instagram account</dt><dd>{draft.name} (@{draft.username})</dd>
      <dt>Professional account ID</dt><dd>{draft.externalAccountId}</dd><dt>Company workspace</dt><dd>{workspace}</dd>
      {draft.providerBusinessId && <><dt>Meta business portfolio ID</dt><dd>{draft.providerBusinessId}</dd></>}
      <dt>Granted permissions</dt><dd>{draft.permissions.join(", ")}</dd></dl>
      <form action={confirmInstagram.bind(null, workspace, draftId!)}><button type="submit" className="button primary">Confirm account for this company</button></form></>
      : <>{draftId && <p role="status">The account review is unavailable. Start a new connection.</p>}
        <form action={startInstagram.bind(null, workspace)}><button type="submit" className="button primary">Authorize Instagram account</button></form></>}
  </Card>;
}
