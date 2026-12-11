"use client";

import { WorkspaceLink as Link } from "@/components/workspace-links";
import { channelAvailability, channelNames, platforms } from "@/lib/integrations/channels";
import { Instagram, Plug, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Card, DataTable, Empty, Field, Input, Modal } from "@/components/ui/primitives";
import { languages, schemas, type CrmRow } from "@/lib/crm/resources";
import { changeCrm, convertInstagramLead, sendInstagramReply } from "./crm-client";
import { useWorkspaceHref } from "@/components/workspace-links";
import { mockInstagram } from "@/lib/integrations/mock";
import { useDemoStore } from "./demo-store";
import { PageHead } from "./shared";

export function InstagramSettings({ cloud = false }: { cloud?: boolean }) {
  const [open, setOpen] = useState(false);
  const state = mockInstagram.getStatus();
  return <>
    <PageHead title="Integrations" description="Review social account and synchronization readiness for this company." />
    <Card className="card-pad stack"><div className="card-head"><div className="row"><Instagram size={23} /><div><h2>Instagram professional account</h2><p>Official Meta integration</p></div></div><Badge tone="amber">{state.status}</Badge></div>
      <dl className="form-grid detail-list">{[
        ["Connected account", state.account ?? "None"], ["Webhook", state.webhook], ["Permissions", state.permissions],
        ["Last synchronization", state.lastSync ?? "Never"], ["Messages", state.messages], ["Comments", state.comments],
        ["Integration error", state.error ?? "No connection attempted"],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="row wrap"><Button variant="primary" onClick={() => setOpen(true)}><Plug size={16} /> Connect Instagram</Button><Button disabled>Disconnect account</Button><span className="small muted">A connected account is required to disconnect.</span></div>
    </Card>
    <div className="settings-grid">{platforms.filter(platform => platform !== "instagram").map(platform => <Card key={platform} className="card-pad stack">
      <div className="card-head"><h2>{channelNames[platform]}</h2><Badge>Not Connected</Badge></div>
      <p className="muted">{platform === "youtube" ? "Public comment support is planned. " : ""}{channelAvailability(platform, "sendPrivate")}</p>
      <Button disabled>Connect {channelNames[platform]}</Button>
    </Card>)}</div>
    {cloud && <div className="settings-grid"><Card className="card-pad stack"><h2>AI providers</h2><p>OpenAI and Anthropic Claude are disconnected.</p><Link className="table-link" href="/ai-providers">View provider preferences</Link></Card><Card className="card-pad stack"><h2>Catalogue links</h2><p>Share approved Google Drive or external HTTPS links from the catalogue.</p><Link className="table-link" href="/catalogues">Manage catalogues</Link></Card></div>}
    <Modal open={open} onOpenChange={setOpen} title="Instagram authorization is pending" description="Live Instagram authorization, synchronization and webhooks are scheduled for the Meta integration phase.">
      <div className="actions"><Button onClick={() => setOpen(false)}>Close</Button></div>
    </Modal>
  </>;
}

export type PublicComment = { id: string; name: string; platform: string; media: string; text: string; status: string; account?: string; mediaId?: string; time?: string; parent?: string; privateEligible?: boolean };

export function OfflineComments({ demo = false, comments = [], instagramReplies = false, instagramLeads = false }: { demo?: boolean; comments?: PublicComment[]; instagramReplies?: boolean; instagramLeads?: boolean }) {
  const [media, setMedia] = useState("All media");
  const [status, setStatus] = useState("All statuses");
  const [platform, setPlatform] = useState("All platforms");
  const [account, setAccount] = useState("");
  const rowsWithAccounts = [...new Set(comments.flatMap(row => row.account ? [row.account] : []))];
  const rows = (demo ? ([
    { id: "demo-1", name: "Diya Patel", platform: "Instagram", media: "Reels", text: "Can you embroider a logo?", status: "Lead opportunity" },
    { id: "demo-2", name: "Kabir Joshi", platform: "Instagram", media: "Posts", text: "Catalogue share kar do please.", status: "Unreplied" },
  ] satisfies PublicComment[]) : comments).filter(row => (!account || ("account" in row && account === row.account)) && (platform === "All platforms" || platform === row.platform) && (media === "All media" || media === row.media)
    && (status === "All statuses" || status === row.status || (status === "Unreplied" && row.status === "Lead opportunity")));
  return <><PageHead title="Social Comments" description="Review public comments when a supported account is connected."><Badge tone="amber">{demo ? "Demo Mode" : comments.length ? "Synchronized" : "Not Connected"}</Badge></PageHead>
    <div className="toolbar">
      <label>Platform <select className="field" value={platform} onChange={event => setPlatform(event.target.value)}>{["All platforms", "Instagram", "Facebook", "YouTube"].map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Media <select className="field" value={media} onChange={event => setMedia(event.target.value)}>{["All media", "Posts", "Reels", "Shorts", "Videos"].map(item => <option key={item}>{item}</option>)}</select></label>
      {rowsWithAccounts.length > 0 && <label>Account <select className="field" value={account} onChange={event => setAccount(event.target.value)}><option value="">All accounts</option>{rowsWithAccounts.map(name => <option key={name}>{name}</option>)}</select></label>}
      <label>Reply status <select className="field" value={status} onChange={event => setStatus(event.target.value)}>{["All statuses", "Replied", "Unreplied", "Lead opportunity"].map(item => <option key={item}>{item}</option>)}</select></label>
    </div>
    <Card>{rows.length ? <DataTable headings={["Customer", "Platform", "Media", "Comment", "Status"]}>{rows.map(row => <tr key={row.id}><td>{row.name}</td><td>{row.platform}{demo ? " sample" : ""}</td><td>{row.media}{"mediaId" in row && row.mediaId && <small> ? {row.mediaId}</small>}</td><td>{row.text}
        {"time" in row && row.time && <span className="small muted"> ? {row.time}</span>}
        {"parent" in row && row.parent && <span className="small muted"> ? Reply to {row.parent}</span>}
        {!demo && row.platform === "Instagram" && (instagramReplies || instagramLeads) && <InstagramCommentControls row={row} canReply={instagramReplies} canLead={instagramLeads} />}</td>
        <td>{row.status}{"account" in row && row.account && <span className="small muted"> ? {row.account}</span>}</td></tr>)}</DataTable>
      : <Empty title={comments.length ? "No matching comments" : "No synchronized comments"} description={comments.length ? "Change the filters to see more comments." : "Comments, attribution and reply status will appear after a supported account is connected."} />}</Card>
  </>;
}

function InstagramCommentControls({ row, canReply, canLead }: { row: PublicComment; canReply: boolean; canLead: boolean }) {
  const path = useWorkspaceHref();
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  async function reply(type: "replyPublic" | "privateCommentReply") {
    if (!text.trim() || busy) return;
    setBusy(true); setMessage("");
    const requestId = key || crypto.randomUUID();
    setKey(requestId);
    try {
      const result = await sendInstagramReply({ type, resource: row.id, key: requestId, text });
      setMessage(result.message);
      if (result.message === "Instagram accepted the reply.") { setText(""); setKey(""); }
    } catch { setMessage("Could not complete the Instagram action."); } finally { setBusy(false); }
  }
  return <div className="stack">
    {canReply && <><input className="field" aria-label="Instagram comment reply" maxLength={1000}
      value={text} disabled={busy} onChange={event => { setText(event.target.value); setKey(""); }} />
      <div className="row wrap"><Button disabled={busy || !text.trim()} onClick={() => void reply("replyPublic")}>Reply publicly</Button>
        <Button disabled={busy || !text.trim() || !row.privateEligible} onClick={() => void reply("privateCommentReply")}>Reply privately</Button></div>
      {!row.privateEligible && <p className="small muted">Private reply requires a verified eligible comment timestamp.</p>}</>}
    {canLead && <Button disabled={busy} onClick={async () => {
      setBusy(true); setMessage("");
      try { const lead = await convertInstagramLead("comment", row.id); window.location.assign(path("/leads?id=" + lead.id)); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Lead creation failed."); } finally { setBusy(false); }
    }}>Create lead</Button>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function AutomationPreferences({ preferences }: { preferences?: CrmRow | null }) {
  const [saved, setSaved] = useState(preferences);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const draft = saved?.automationDraft as { keyword: string; language?: string; hours: string; escalation: string; scope: string } | undefined;
  return <><PageHead title="Automations" description="Prepare workspace rules for review."><Badge>Live automation disabled</Badge></PageHead>
    <Card className="card-pad stack"><form className="stack" onSubmit={async event => {
      event.preventDefault(); const form = new FormData(event.currentTarget);
      const value = (key: string) => String(form.get(key) ?? "").trim();
      const current = Object.fromEntries(Object.keys(schemas.settings.shape).filter(key => saved?.[key] !== undefined).map(key => [key, saved?.[key]]));
      setBusy(true); setMessage("");
      try {
        const data = schemas.settings.parse({ ...current, automationPreference: form.has("enabled"), channelAutomationDrafts: Object.fromEntries(platforms.map(platform => [platform, form.has("channel-" + platform)])), automationDraft: { keyword: value("keyword"), ...(value("language") ? { language: value("language") } : {}), hours: value("hours"), escalation: value("escalation"), scope: value("scope") }, quantityPoints: Number(value("quantity")), budgetPoints: Number(value("budget")), timelinePoints: Number(value("timeline")) });
        if (preferences !== undefined) setSaved(await changeCrm("settings", { action: "save", id: saved?.id, revision: saved?.revision, data }));
        setMessage(preferences === undefined ? "Draft kept for this session." : "Automation preferences saved.");
      } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Preferences could not be saved."); }
      finally { setBusy(false); }
    }}>
      <label className="row"><input type="checkbox" name="enabled" defaultChecked={saved?.automationPreference === true} /> Enable AI preference</label>
      <fieldset className="stack"><legend>Channel automation drafts</legend>
        {platforms.map(platform => <label key={platform} className="row"><input type="checkbox" name={"channel-" + platform}
          defaultChecked={(saved?.channelAutomationDrafts as Record<string, boolean> | undefined)?.[platform] === true} /> {channelNames[platform]}</label>)}
      </fieldset>
      <h2>Comment-to-DM rule draft</h2>
      <div className="form-grid">
        <Field label="Media scope"><select name="scope" className="field" defaultValue={draft?.scope ?? "All media"}>{["All media", "Post", "Reel"].map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Keyword"><Input name="keyword" defaultValue={draft?.keyword} maxLength={100} /></Field>
        <Field label="Preferred language"><select name="language" className="field" defaultValue={draft?.language ?? ""}><option value="">Match customer language</option>{languages.map(item => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Working hours"><Input name="hours" maxLength={150} defaultValue={draft?.hours} placeholder="Days and workspace-local time" /></Field>
      </div>
      <Field label="Human escalation preference"><textarea className="field" name="escalation" maxLength={1500} defaultValue={draft?.escalation} /></Field>
      <h2>Lead scoring</h2><div className="form-grid">{[["quantity", "Quantity", "quantityPoints"], ["budget", "Budget", "budgetPoints"], ["timeline", "Expected timeline", "timelinePoints"]].map(([key, title, stored]) => <Field label={title + " points"} key={key}><Input type="number" min={0} max={100} required name={key} defaultValue={Number(saved?.[stored] ?? 20)} /></Field>)}</div>
      <div><Button type="submit" variant="primary" disabled={busy}>Save preferences</Button></div>
    </form>{message && <p role="status">{message}</p>}</Card></>;
}

export function Auxiliary({ page }: { page: string }) {
  const { conversations } = useDemoStore();
  const [unread, setUnread] = useState([true, true]);
  if (page === "automations") return <AutomationPreferences />;
  if (page === "customers") return <><PageHead title="Customers" description="Customer profiles from the synthetic inbox." /><Card><DataTable headings={["Name", "Handle", "Language", "Interest", "Assigned to"]}>
    {conversations.map(customer => <tr key={customer.id}><td>{customer.name}</td><td>{customer.handle}</td><td>{customer.language}</td><td>{customer.product}</td><td>{customer.assignee}</td></tr>)}</DataTable></Card></>;
  if (page === "team") return <><PageHead title="Sales Team" description="Sample team assignments. Staff invitation tooling is planned." /><Card><DataTable headings={["Name", "Role", "Assigned demo threads"]}>
    {["Mira Desai", "Dev Patel", "Nisha Rao"].map((person, index) => <tr key={person}><td>{person}</td><td>{index ? "Sales executive" : "Sales manager"}</td><td>{conversations.filter(thread => thread.assignee === person).length}</td></tr>)}
  </DataTable></Card></>;
  if (page === "notifications") return <><PageHead title="Notifications" description="Review local sample activity." /><Card className="card-pad stack">
    {["Demo follow-up reminder", "Sample lead qualified"].map((item, i) => <div key={item} className="status-row"><strong>{item}</strong><Badge tone={unread[i] ? "violet" : "neutral"}>{unread[i] ? "Unread" : "Read"}</Badge>
      <Button onClick={() => setUnread(unread.map((value, index) => i === index ? !value : value))}>{unread[i] ? "Mark read" : "Mark unread"}</Button></div>)}
  </Card></>;
  if (page === "settings") return <><PageHead title="Settings" description="Workspace configuration." /><div className="settings-grid">
    <Card className="card-pad stack"><Sparkles size={22} /><h2>AI Providers</h2><p className="muted">Review supported settings and task routes.</p><Link className="button outline" href="/ai-providers">Open AI Providers</Link></Card>
    <Card className="card-pad stack"><ShieldCheck size={22} /><h2>Integrations</h2><p className="muted">Inspect Instagram connection readiness.</p><Link className="button outline" href="/integrations">Open Integrations</Link></Card>
  </div></>;
  const details = {
    automations: ["Automations", "Automation is disabled", "Automation rules and live dispatch are scheduled for a later phase."],
    "ai-usage": ["AI Usage and Costs", "No provider usage", "The playground only runs scripted examples."],
    audit: ["Audit Logs", "No audit events", "Persistent activity and change history will appear when backend workflows are connected."],
  } as const;
  const [title, heading, description] = details[page as keyof typeof details] ?? ["Workspace", "No records", "There are no records for this page."];
  return <><PageHead title={title} description={description} /><Card><Empty title={heading} description={description} /></Card></>;
}
