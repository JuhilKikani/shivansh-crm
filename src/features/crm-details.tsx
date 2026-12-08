"use client";
import { useWorkspaceApi, useWorkspaceHref } from "@/components/workspace-links";
import { driveLink, externalLink, shareableCatalogue } from "@/lib/crm/catalogue-links";
import { startCrmRead } from "@/lib/crm/read-request";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, Field, Input, Modal } from "@/components/ui/primitives";
import { schemas, type CrmRow, type NestedKind, type Resource } from "@/lib/crm/resources";
import type { Page } from "@/lib/firebase/repositories";
import { changeCrm, getCrm } from "./crm-client";
import { CrmReferences, relations } from "./crm-relations";
import { fields, formatDate, label } from "./crm-fields";

const text = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : value === true ? "Yes" : value === false ? "No" : Array.isArray(value) ? value.map(item => typeof item === "object" ? JSON.stringify(item) : String(item)).join(", ") : "—";
const recordName = (row: CrmRow) => text(row.name ?? row.displayName ?? row.action ?? row.id);
function structuredValue(field: string, value: unknown) {
  if (!Array.isArray(value)) return text(value);
  if (field === "turns") return <ol className="stack">{value.map((turn, index) => <li key={index}><strong>{turn.speaker === "assistant" ? "Assistant" : "Customer"}</strong> {turn.text}</li>)}</ol>;
  if (field === "variants") return value.map(item => [item.sku, item.color, item.size].filter(Boolean).join(" / ")).join(", ") || "—";
  if (field === "pricingTiers") return value.map(item => item.quantity + "+ units · " + item.price + " per unit").join(", ") || "—";
  return text(value);
}
const notes = new Set<Resource>(["customers", "leads", "conversations"]);
const links: Record<string, string> = { companies: "company-profile", customers: "customers", users: "team", productCategories: "categories", trainingExamples: "training", knowledgeBase: "knowledge", leads: "leads", followUps: "followups", conversations: "inbox", products: "products", catalogues: "catalogues" };

export function CrmDetail({ resource, record, zone, onClose, actions, storage = false, showHistory = false }: { resource: Resource; record: CrmRow; zone: string; onClose: () => void; actions: ReactNode; storage?: boolean; showHistory?: boolean }) {
  const api = useWorkspaceApi();
  const path = useWorkspaceHref();
  const [kind, setKind] = useState<NestedKind | null>(resource === "conversations" ? "messages" : showHistory ? "versions" : null);
  const [data, setData] = useState<Page<CrmRow>>();
  const [workload, setWorkload] = useState<{ assigned: number; confirmed: number; pending: number }>();
  const [linksToCustomer, setCustomerLinks] = useState<CrmRow[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [key, setKey] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!kind) return;
    return startCrmRead(async signal => {
      const history = await getCrm(resource, new URLSearchParams({ id: record.id, kind }), signal);
      if (!signal.aborted) setData(history);
    }, error => setError(error instanceof Error ? error.message : "Record history unavailable."));
  }, [resource, record.id, kind, revision]);
  useEffect(() => {
    if (resource !== "customers" && resource !== "conversations") return;
    return startCrmRead(async signal => {
      if (resource === "customers") {
        const query = new URLSearchParams({ customerId: record.id });
        const results = await Promise.allSettled(["leads", "conversations", "followUps"].map(async name => (await getCrm(name as Resource, query, signal)).items.map(row => ({ ...row, link: links[name] }))));
        if (!signal.aborted) setCustomerLinks(results.flatMap(result => result.status === "fulfilled" ? result.value : []));
      } else if (typeof record.customerId === "string") {
        const value = await getCrm<CrmRow>("customers", new URLSearchParams({ id: record.customerId }), signal);
        if (!signal.aborted) setCustomerLinks([{ ...value, link: "customers" }]);
      }
    }, error => setError(error instanceof Error ? error.message : "Related customer unavailable."));
  }, [record, resource]);
  useEffect(() => {
    if (resource !== "users") return;
    return startCrmRead(async signal => {
      const data = await getCrm<{ assigned: number; confirmed: number; pending: number }>("team-workload", new URLSearchParams({ id: record.id }), signal);
      if (!signal.aborted) setWorkload(data);
    }, error => setError((error as Error).message));
  }, [resource, record.id]);
  function select(value: NestedKind) { setKind(value); setData(undefined); setError(""); setBody(""); setKey(""); }
  async function append() {
    if (kind !== "notes" && kind !== "messages") return;
    const requestKey = key || crypto.randomUUID();
    setKey(requestKey); setPending(true); setError("");
    try { await changeCrm(resource, { action: kind, id: record.id, key: requestKey, text: body }); setBody(""); setKey(""); setRevision(value => value + 1); }
    catch (cause) { setError((cause as Error).message); }
    finally { setPending(false); }
  }
  const recordFields = resource in fields ? fields[resource as keyof typeof fields] : resource === "auditLogs" ? ["resource", "action", "actorId", "createdAt"] : ["resource", "read"];
  return <Modal open onOpenChange={open => { if (!open) onClose(); }} title={recordName(record)} description="Details and activity" drawer>
    <div className="stack">
      <dl className="detail-list form-grid">
        {recordFields.filter(field => record[field] !== undefined).map(field => <div key={field}>
          <dt>{label(field)}</dt><dd>{field === "actorId" && typeof record.actorId === "string" ? <CrmReferences resource="users" ids={[record.actorId]} /> : field === "role" && resource === "users" ? record.role === "admin" ? "Administrator" : record.role === "sales_manager" ? "Sales manager" : "Sales executive" : relations[field as keyof typeof relations] ? <CrmReferences resource={relations[field as keyof typeof relations]} ids={Array.isArray(record[field]) ? record[field] as string[] : typeof record[field] === "string" && record[field] ? [record[field] as string] : []} /> : ["dueAt", "followUp", "createdAt"].includes(field) && typeof record[field] === "string" ? formatDate(record[field], zone) : structuredValue(field, record[field])}</dd>
        </div>)}
      </dl>
      {resource === "catalogues" && <div className="row wrap">
        {[driveLink.safeParse(record.driveUrl).data, externalLink.safeParse(record.externalUrl ?? record.approvedLink).data].filter(Boolean).map(url =>
          <a key={url} className="button outline" href={url} target="_blank" rel="noreferrer">Open catalogue</a>)}
        {(() => { const share = shareableCatalogue(record); return share && <Button onClick={async () => {
          try { await navigator.clipboard.writeText(share.url); toast.success("Catalogue link copied."); }
          catch { toast.error("Clipboard unavailable. Open the link and copy it from your browser."); }
        }}>Copy customer link</Button>; })()}
        <p className="small muted">External access has not been verified.</p>
      </div>}
      {resource === "products" && <div className="row wrap">
        {[driveLink.safeParse(record.drivePhotoUrl).data, ...(Array.isArray(record.imageUrls) ? record.imageUrls.map(url => externalLink.safeParse(url).data) : [])].filter(Boolean).map((url, index) => <a key={index} className="button outline" href={url} target="_blank" rel="noreferrer">Open photo {index + 1}</a>)}
        {externalLink.safeParse(record.catalogueUrl).success && <a className="button outline" href={String(record.catalogueUrl)} target="_blank" rel="noreferrer">Open catalogue</a>}
      </div>}
      {storage && Array.isArray(record.files) && record.files.map((fileId, index) => <a className="button outline" key={String(fileId)} href={api("/api/crm-files?id=" + fileId)} target="_blank" rel="noreferrer">Open private attachment {index + 1}</a>)}
      {linksToCustomer.length > 0 && <div className="stack"><h3>Related records</h3>{linksToCustomer.map(row => <a key={row.id} href={path("/" + row.link + "?id=" + row.id)} className="table-link">{recordName(row)}</a>)}</div>}
      {resource === "users" && workload && <section className="stack"><h3>Assigned workload</h3><dl className="detail-list form-grid"><div><dt>Assigned leads</dt><dd>{workload.assigned}</dd></div><div><dt>Confirmed orders</dt><dd>{workload.confirmed}</dd></div><div><dt>Pending follow-ups</dt><dd>{workload.pending}</dd></div></dl></section>}
      {(resource === "notifications" || resource === "auditLogs") && typeof record.resource === "string" && links[record.resource] && <a className="table-link" href={path("/" + links[record.resource] + "?id=" + encodeURIComponent(String(record.entityId)))}>Open related record</a>}
      {record.details && typeof record.details === "object" ? <pre className="small whitespace-pre-wrap">{JSON.stringify(record.details, null, 2)}</pre> : null}
      <div className="row wrap">{actions}
        {notes.has(resource) && <><Button onClick={() => select("notes")}>Notes</Button><Button onClick={() => select("activity")}>Activity</Button></>}
        {resource === "leads" && <Button onClick={() => select("stageEvents")}>Stage history</Button>}
        {resource === "conversations" && <Button onClick={() => select("messages")}>Internal messages</Button>}
        {(resource === "trainingExamples" || resource === "knowledgeBase") && <Button onClick={() => select("versions")}>Version history</Button>}
      </div>
      {kind && <div className="stack"><h3>{label(kind)}</h3>
        {data?.items.map(item => <p key={item.id} className="card card-pad">{text(item.text ?? item.action ?? item.to ?? item.approval ?? (item.snapshot as CrmRow | undefined)?.approval)}{kind === "versions" && typeof item.revision === "number" && <small className="muted block">Revision {item.revision}</small>}{typeof (item.actorId ?? item.updatedBy) === "string" && <small className="muted block"><CrmReferences resource="users" ids={[String(item.actorId ?? item.updatedBy)]} /></small>}{typeof (item.updatedAt ?? item.createdAt) === "string" && <small className="muted block">{formatDate(String(item.updatedAt ?? item.createdAt), zone)}</small>}</p>)}
        {data && !data.items.length && <p className="muted">No entries yet.</p>}
        {data?.nextCursor && <Button onClick={async () => {
          try { const more = await getCrm(resource, new URLSearchParams({ id: record.id, kind, cursor: data.nextCursor ?? "" })); setData({ ...more, items: [...data.items, ...more.items] }); }
          catch (cause) { setError((cause as Error).message); }
        }}>Older entries</Button>}
        {(kind === "notes" || kind === "messages") && !record.archived && <form className="stack" onSubmit={event => { event.preventDefault(); void append(); }}>
          <Field label={kind === "notes" ? "Internal note" : "Internal message"}><textarea className="field" value={body} onChange={event => { setBody(event.target.value); setKey(""); }} maxLength={6000} required /></Field>
          <Button variant="primary" type="submit" disabled={pending || !body.trim()}>Save internally</Button>
        </form>}
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

export function Provision({ close, done }: { close: () => void; done: () => void }) {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  return <Modal open onOpenChange={open => { if (!open && !pending) close(); }} title="Provision staff" description="Grant an existing verified Firebase Authentication account workspace access as a sales executive.">
    <form className="stack" onSubmit={async event => {
      event.preventDefault(); setPending(true);
      try { await changeCrm("users", { action: "provision", email }); done(); }
      catch (cause) { toast.error((cause as Error).message); }
      finally { setPending(false); }
    }}><Field label="Verified Firebase email"><Input type="email" value={email} onChange={event => setEmail(event.target.value)} required /></Field><Button type="submit" variant="primary" disabled={pending}>Grant workspace access</Button></form>
  </Modal>;
}

export function TrainingImport({ close, done }: { close: () => void; done: () => void }) {
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState<unknown[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  function validate() {
    try {
      const input: unknown = JSON.parse(source);
      if (!Array.isArray(input) || !input.length || input.length > 25) throw Error("Provide a JSON array of 1 to 25 examples.");
      setPreview(input.map((item, index) => {
        const result = schemas.trainingExamples.safeParse({ ...item, approval: "Draft", files: [] });
        if (!result.success) throw Error("Row " + (index + 1) + ": " + result.error.issues[0].message);
        return result.data;
      })); setError("");
    } catch (cause) { setPreview([]); setError((cause as Error).message); }
  }
  return <Modal open onOpenChange={open => { if (!open && !pending) close(); }} title="Import training examples" description="Remove customer names and contact information before importing. Imported examples remain drafts." drawer>
    <div className="stack">
      <Field label="JSON data"><textarea className="field" maxLength={200000} disabled={pending} value={source} onChange={event => { setSource(event.target.value); setPreview([]); }} /></Field>
      <Button onClick={validate} disabled={pending}>Validate and preview</Button>
      {preview.length > 0 && <pre className="small whitespace-pre-wrap">{JSON.stringify(preview, null, 2)}</pre>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <Button variant="primary" disabled={!preview.length || pending} onClick={async () => {
        setPending(true); setError(""); let saved = 0;
        try {
          for (const data of preview) { await changeCrm("trainingExamples", { action: "save", data }); saved++; }
          toast.success("Imported " + saved + " draft examples."); setPreview([]);
        } catch (cause) { setError("Saved " + saved + " rows. " + (cause as Error).message); setPreview(preview.slice(saved)); }
        finally { setPending(false); done(); }
      }}>Import drafts</Button>
    </div>
  </Modal>;
}
