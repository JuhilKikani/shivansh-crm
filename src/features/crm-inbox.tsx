"use client";
import { useWorkspaceHref } from "@/components/workspace-links";
import { useEffect, useState } from "react";
import { ArrowLeft, Instagram, MessageCircle, MessagesSquare, Package, PlaySquare, StickyNote, UserRound } from "lucide-react";
import { Badge, Button, Card, Empty, Input, Modal, Select, Skeleton } from "@/components/ui/primitives";
import type { Role } from "@/lib/auth-policy";
import { channels, channelNames, channelAvailability } from "@/lib/integrations/channels";
import { modes } from "@/lib/crm/domain";
import { startCrmRead } from "@/lib/crm/read-request";
import { initialCategories, type CrmRow } from "@/lib/crm/resources";
import type { CatalogueShare } from "@/lib/crm/catalogue-links";
import type { Page } from "@/lib/firebase/repositories";
import { changeCrm, getCrm, sendInstagramReply, convertInstagramLead } from "./crm-client";
import { CrmEditor } from "./crm-editor";
import { fields, formatDate } from "./crm-fields";
import { crmName, CrmReferences } from "./crm-relations";
import { Avatar, PageHead } from "./shared";

const channelIcons = { instagram: Instagram, facebook: MessagesSquare, whatsapp: MessageCircle, youtube: PlaySquare, internal: StickyNote };

function ChannelBadge({ value }: { value: unknown }) {
  const channel = channels.find(channel => channel === value) ?? "internal";
  const Icon = channelIcons[channel];
  return <Badge><Icon size={12} aria-hidden="true" /> {channelNames[channel]}</Badge>;
}

const errorText = (error: unknown) => error instanceof Error ? error.message : "The inbox is unavailable.";

export function CrmInbox({ role, zone, recordId }: { role: Role; zone: string; recordId?: string }) {
  const [selected, setSelected] = useState(recordId ?? "");
  const [search, setSearch] = useState("");
  const [channel, setChannel] = useState("All channels");
  const [list, setList] = useState<{ page?: Page<CrmRow>; error?: string }>();
  const [accounts, setAccounts] = useState<{ id: string; name: string; manualReply?: boolean }[]>([]);
  const [account, setAccount] = useState("");
  useEffect(() => startCrmRead(async signal => {
    const rows = await getCrm<{ id: string; name: string; manualReply?: boolean }[]>("connected-accounts", new URLSearchParams(), signal);
    if (!signal.aborted) setAccounts(rows);
  }, error => setList({ error: errorText(error) })), []);
  const [mode, setMode] = useState("All modes");
  const [cursor, setCursor] = useState("");
  const [direct, setDirect] = useState<CrmRow>();
  const [reload, setReload] = useState(0);
  const [editor, setEditor] = useState<{ row?: CrmRow }>();
  const refresh = () => setReload(value => value + 1);
  useEffect(() => startCrmRead(async signal => {
    const params = new URLSearchParams({ q: search, cursor });
    if (account) params.set("accountId", account);
    if (channel !== "All channels") params.set("channel", channel);
    if (mode !== "All modes") { params.set("filter", "mode"); params.set("value", mode); }
    const page = await getCrm("conversations", params, signal);
    if (!signal.aborted) setList({ page });
  }, error => setList({ error: errorText(error) })), [search, mode, channel, account, cursor, reload]);
  useEffect(() => {
    if (!selected) return;
    return startCrmRead(async signal => {
      const row = await getCrm<CrmRow>("conversations", new URLSearchParams({ id: selected }), signal);
      if (!signal.aborted) setDirect(row);
    }, error => setList(previous => ({ ...previous, error: errorText(error) })));
  }, [selected, reload]);
  const items = list?.page?.items ?? [];
  const thread = items.find(row => row.id === selected) ?? (direct?.id === selected ? direct : undefined) ?? (!selected ? items[0] : undefined);
  return <>
    <PageHead title="Live Inbox" description="Manage customer context and conversations by channel."><div className="row wrap"><Badge>{accounts.length ? "Social accounts connected" : "Social accounts disconnected"}</Badge><Button variant="primary" onClick={() => setEditor({})}>New Conversation</Button></div></PageHead>
    <Card className={"inbox-layout phone-" + (selected ? "thread" : "list")}>
      <section className="inbox-list" aria-label="Conversation list">
        <div className="stack inbox-controls">
          <form className="row" onSubmit={event => { event.preventDefault(); const value = new FormData(event.currentTarget).get("search"); setCursor(""); setSearch(String(value ?? "").trim()); }}>
            <Input name="search" aria-label="Search conversations" placeholder="Search conversations…" maxLength={100} /><Button type="submit">Search</Button>
          </form>
          <label className="sr-only" htmlFor="inbox-channel">Channel</label>
          <select className="field" id="inbox-channel" value={channel} onChange={event => { setChannel(event.target.value); setSelected(""); setCursor(""); setList(undefined); }}>
            <option>All channels</option>{channels.map(channel => <option value={channel} key={channel}>{channelNames[channel]}</option>)}
          </select>
          <label className="small muted" htmlFor="inbox-account">Connected account</label>
          <select id="inbox-account" className="field" value={account} disabled={!accounts.length} onChange={event => {
            setAccount(event.target.value); setSelected(""); setCursor(""); setList(undefined);
          }}><option value="">{accounts.length ? "All accounts" : "No connected accounts"}</option>
            {accounts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <Select label="Conversation filter" options={["All modes", ...modes]} value={mode} onChange={value => { setMode(value); setCursor(""); }} />
        </div>
        {list?.error && <div className="card-pad"><p role="alert">{list.error}</p><Button onClick={refresh}>Retry inbox</Button></div>}
        {!list && <Skeleton />}
        {list?.page && !items.length && <Empty title="No conversations yet" description={channel === "All channels" || channel === "internal" ? "Start an internal conversation or change your search." : "This channel has no synchronized conversations."} />}
        {items.map(row => <button key={row.id} className={"thread-row" + (thread?.id === row.id ? " selected" : "")} aria-pressed={selected === row.id} onClick={() => setSelected(row.id)}>
          <Avatar name={crmName(row)} /><span className="thread-copy"><strong>{crmName(row)}</strong><small>{String(row.lastMessagePreview ?? row.summary ?? "Internal conversation")}</small><ChannelBadge value={row.channel} /><Badge>{String(row.mode)}</Badge></span>
          <span className="thread-meta">{Number(row.unread) > 0 && <b>{Number(row.unread)}</b>}<small>{typeof (row.lastActivityAt ?? row.createdAt) === "string" ? formatDate(String(row.lastActivityAt ?? row.createdAt), zone) : ""}</small></span>
        </button>)}
        <div className="row wrap inbox-controls">{cursor && <Button onClick={() => setCursor("")}>First page</Button>}{list?.page?.nextCursor && <Button onClick={() => setCursor(list.page?.nextCursor ?? "")}>Next page</Button>}</div>
      </section>
      {thread ? <Thread key={thread.id} record={thread} instagramReply={accounts.some(account => account.id === thread.accountId && account.manualReply)} role={role} zone={zone} onBack={() => setSelected("")} refresh={refresh} edit={() => setEditor({ row: thread })} /> : <div className="inbox-thread">{selected && <Button className="back-to-list" onClick={() => setSelected("")}>Back to conversations</Button>}<Empty title="Select a conversation" description="Messages and customer details open here." /></div>}
    </Card>
    {editor && <CrmEditor resource="conversations" original={editor.row} options={{}} zone={zone} assignment={role !== "sales_executive"} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); refresh(); }} />}
  </>;
}

function Thread({ record, instagramReply, role, zone, onBack, refresh, edit }: { record: CrmRow; instagramReply: boolean; role: Role; zone: string; onBack: () => void; refresh: () => void; edit: () => void }) {
  const path = useWorkspaceHref();
  const [view, setView] = useState<"messages" | "notes">("messages");
  const [entries, setEntries] = useState<{ view: string; page?: Page<CrmRow>; error?: string }>();
  const [context, setContext] = useState<{ customer?: CrmRow; leads?: CrmRow[]; tasks?: CrmRow[]; error?: string }>();
  const [body, setBody] = useState("");
  const [selectedCatalogue, setSelectedCatalogue] = useState<CatalogueShare>();
  const [sendStatus, setSendStatus] = useState("");
  const [requestKey, setRequestKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState<"profile" | "catalogue" | null>(null);
  const id = record.id;
  const channel = channels.find(channel => channel === record.channel) ?? "internal";
  const internal = channel === "internal";
  const externalReply = channel === "instagram" && instagramReply && view === "messages";
  const customerId = String(record.customerId ?? "");
  useEffect(() => startCrmRead(async signal => {
    const page = await getCrm("conversations", new URLSearchParams({ id, kind: view }), signal);
    if (!signal.aborted) setEntries({ view, page });
  }, cause => setEntries({ view, error: errorText(cause) })), [id, view, reload]);
  useEffect(() => {
    if (!customerId) return;
    return startCrmRead(async signal => {
      const query = new URLSearchParams({ customerId });
      const [customer, leads, tasks] = await Promise.allSettled([getCrm<CrmRow>("customers", new URLSearchParams({ id: customerId }), signal), getCrm("leads", query, signal), getCrm("followUps", query, signal)]);
      if (!signal.aborted) setContext({
        customer: customer.status === "fulfilled" ? customer.value : undefined,
        leads: leads.status === "fulfilled" ? leads.value.items : undefined,
        tasks: tasks.status === "fulfilled" ? tasks.value.items : undefined,
      });
    }, cause => setContext({ error: errorText(cause) }));
  }, [customerId]);
  async function saveMode(mode: string) {
    const data = Object.fromEntries(fields.conversations.filter(field => record[field] !== undefined).map(field => [field, record[field]]));
    setBusy(true); setError("");
    try { await changeCrm("conversations", { action: "save", id, revision: record.revision, data: { ...data, mode } }); refresh(); }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }
  const active = entries?.view === view ? entries : undefined;
  const name = context?.customer ? crmName(context.customer) : crmName(record);
  const profile = <div className="stack"><p className="small muted">{channelNames[channel]} · {String(record.accountName ?? "No connected account")} · {record.visibility === "public" ? "Public comment" : internal ? "Internal conversation" : "Private message"}</p><div className="row"><Avatar name={name} /><div><h3>{name}</h3>{context?.customer?.handle ? <p className="muted">{String(context.customer.handle)}</p> : null}</div></div>
    <dl className="detail-list">{Object.entries({
      Contact: context?.customer?.phone ?? context?.customer?.whatsapp ?? context?.customer?.email,
      Language: context?.customer?.language, "Product interests": (context?.customer?.interests as string[] | undefined)?.join(", "),
      "Purchase intent": context?.leads?.[0]?.purchaseIntent, Priority: context?.leads?.[0]?.priority, Requirements: context?.leads?.[0]?.requirements, "Lead stage": context?.leads?.[0]?.stage,
      "Conversation summary": record.summary,
    }).filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{String(value)}</dd></div>)}
      {role !== "sales_executive" && typeof record.assignedTo === "string" && record.assignedTo && <div><dt>Assigned salesperson</dt><dd><CrmReferences resource="users" ids={[record.assignedTo]} /></dd></div>}</dl>
    {context?.error && <p role="alert">{context.error}</p>}
    <h3>Related leads and follow-ups</h3>
    {(["leads", "tasks"] as const).flatMap(group => (context?.[group] ?? []).slice(0, 5).map(row => <a className="table-link" key={row.id} href={path((group === "leads" ? "/leads" : "/followups") + "?id=" + row.id)}>{crmName(row)}</a>))}
    {channel === "instagram" && <Button disabled={busy} onClick={async () => {
      setBusy(true); setError("");
      try { const lead = await convertInstagramLead("conversation", id); window.location.assign(path("/leads?id=" + lead.id)); }
      catch (error) { setError(errorText(error)); } finally { setBusy(false); }
    }}>Create lead from Instagram</Button>}
    {context?.customer && <a className="table-link" href={path("/customers?id=" + customerId)}>Open customer profile</a>}
  </div>;
  return <>
    <section className="inbox-thread" aria-label="Conversation thread">
      <div className="thread-head"><Button className="back-to-list" variant="ghost" aria-label="Back to conversations" onClick={onBack}><ArrowLeft size={17} /></Button>
        <Avatar name={name} /><div className="thread-person"><strong>{name}</strong><small>{internal ? "Internal workspace" : channelNames[channel]}</small></div>
        <Button variant="ghost" aria-label="Customer profile" className="profile-toggle" onClick={() => setDialog("profile")}><UserRound size={16} /></Button>
      </div>
      <div className="row wrap inbox-controls">
        <Select label="Conversation mode" value={String(record.mode)} options={modes} onChange={mode => { if (!busy && !record.archived) void saveMode(mode); }} />
        {record.mode !== "Human Manual" && <Button disabled={busy || Boolean(record.archived)} onClick={() => void saveMode("Human Manual")}>Take over</Button>}
        <Button onClick={edit}>Edit conversation</Button>
      </div>
      <div className="messages" aria-label={view === "notes" ? "Internal notes" : "Conversation messages"} role="log">
        {!active && <Skeleton />}
        {active?.error && <p role="alert">{active.error}</p>}
        {active?.page?.nextCursor && <Button onClick={async () => {
          const page = active.page;
          if (!page?.nextCursor) return;
          try {
            const older = await getCrm("conversations", new URLSearchParams({ id, kind: view, cursor: page.nextCursor }));
            setEntries(current => current?.view === view && current.page === page ? { view, page: { ...older, items: [...page.items, ...older.items] } } : current);
          } catch (cause) { setError(errorText(cause)); }
        }}>Older entries</Button>}
        {active?.page && !active.page.items.length && <p className="muted">{view === "notes" ? "No internal notes yet." : "No messages yet."}</p>}
        {active?.page?.items.slice().reverse().map(row => <div key={row.id} className={"message " + (row.direction === "outgoing" ? "outgoing" : "incoming")}><div className="bubble"><p>{String(row.text ?? "")}</p></div><small>{row.channel === "internal" || view === "notes" ? "Internal" : "Recorded message"}{typeof row.createdAt === "string" && " · " + formatDate(row.createdAt, zone)}</small></div>)}
      </div>
      <div className="composer">
        <div className="row wrap">
          <Button aria-pressed={view === "messages"} disabled={busy} onClick={() => { setView("messages"); setBody(""); setRequestKey(""); }}>Messages</Button>
          <Button aria-pressed={view === "notes"} disabled={busy} onClick={() => { setView("notes"); setBody(""); setRequestKey(""); }}><StickyNote size={15} /> Notes</Button>
          <Button disabled={!internal && !externalReply && view !== "notes"} onClick={() => setDialog("catalogue")}><Package size={15} /> Catalogue</Button>
        </div>
        {record.mode !== "Human Manual" && <p className="muted small">AI draft generation is unavailable. You can write an internal draft here.</p>}
        {!internal && !externalReply && view === "messages" && <p className="muted small">{channelAvailability(channel, "sendPrivate")}</p>}
        {!record.archived && (internal || externalReply || view === "notes") && <form className="stack" onSubmit={async event => {
          event.preventDefault(); if ((!body.trim() && !(externalReply && selectedCatalogue)) || busy) return;
          setBusy(true); setError("");
          const key = requestKey || crypto.randomUUID(); setRequestKey(key);
          try {
            if (externalReply) {
              const result = await sendInstagramReply({ type: "sendPrivate", resource: id, key, text: body, catalogue: selectedCatalogue?.id });
              setSendStatus(result.message);
              if (result.message !== "Instagram accepted the reply.") return;
            } else await changeCrm("conversations", { action: view, id, key, text: body });
            setBody(""); setSelectedCatalogue(undefined); setRequestKey(""); setReload(value => value + 1); refresh();
          }
          catch (cause) { setError(errorText(cause)); }
          finally { setBusy(false); }
        }}><textarea className="field" aria-label={view === "notes" ? "Internal note" : "Message composer"} maxLength={6000} value={body} disabled={busy} onChange={event => { setBody(event.target.value); setRequestKey(""); }} />
          {externalReply && selectedCatalogue && <p className="small">Catalogue: {selectedCatalogue.url} <Button type="button" onClick={() => { setSelectedCatalogue(undefined); setRequestKey(""); }}>Remove</Button></p>}
          <div><Button type="submit" variant="primary" disabled={busy || (!body.trim() && !(externalReply && selectedCatalogue))}>{view === "notes" ? "Save internal note" : externalReply ? "Send Instagram reply" : "Save internal message"}</Button></div>
        </form>}
        {sendStatus && externalReply && <p role="status">{sendStatus}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
    <aside className="inbox-profile"><h2>Customer profile</h2>{profile}</aside>
    {dialog && <Modal open onOpenChange={open => { if (!open) setDialog(null); }} title={dialog === "profile" ? "Customer profile" : "Choose an approved catalogue"} description={dialog === "profile" ? "Customer information and related work" : "Add the link to the internal composer."}>
      {dialog === "profile" ? profile : <CataloguePicker onChoose={item => { if (externalReply) setSelectedCatalogue(item); else { if (internal) setView("messages"); setBody(value => value ? value + "\n" + item.url : item.url); } setRequestKey(""); setDialog(null); }} />}
    </Modal>}
  </>;
}

function CataloguePicker({ onChoose }: { onChoose: (item: CatalogueShare) => void }) {
  const [category, setCategory] = useState(initialCategories[0]);
  const [results, setResults] = useState<{ category: string; items?: CatalogueShare[]; error?: string }>();
  useEffect(() => startCrmRead(async signal => {
    const items = await getCrm<CatalogueShare[]>("catalogue-sharing", new URLSearchParams({ category }), signal);
    if (!signal.aborted) setResults({ category, items });
  }, cause => setResults({ category, error: errorText(cause) })), [category]);
  return <div className="stack"><Select label="Catalogue category" options={initialCategories} value={category} onChange={setCategory} />
    {results?.category !== category ? <Skeleton /> : results.error ? <p role="alert">{results.error}</p> : results.items?.length ? results.items.map(item => <Button key={item.id} onClick={() => onChoose(item)}>{item.name}</Button>) : <p>No approved catalogue links for this category.</p>}
  </div>;
}
