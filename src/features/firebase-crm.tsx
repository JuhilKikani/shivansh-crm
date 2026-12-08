"use client";
import { useWorkspaceApi, useWorkspaceHref } from "@/components/workspace-links";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CrmPicker, CrmReferences } from "./crm-relations";
import { classifyFollowUp, FollowUpOverview } from "./crm-followups";
import { TrainingStudio } from "./crm-training";
import { driveLink, externalLink } from "@/lib/crm/catalogue-links";
import { CrmInbox } from "./crm-inbox";
import { CrmDashboard } from "./crm-dashboard";
import { toast } from "sonner";
import { Badge, Button, Card, DataTable, Empty, Input, Select, Skeleton } from "@/components/ui/primitives";
import Image from "next/image";
import { Shirt } from "lucide-react";
import { stages } from "@/lib/crm/domain";
import { knowledgeCategories, ownedResources, schemas, type CrmRow, type DueFilter, type Resource, type WritableResource } from "@/lib/crm/resources";
import type { Role } from "@/lib/auth-policy";
import type { Page } from "@/lib/firebase/repositories";
import { PageHead } from "./shared";
import { changeCrm, getCrm } from "./crm-client";
import { CrmEditor, type Lookups } from "./crm-editor";
import { startCrmRead } from "@/lib/crm/read-request";
import { fields, fieldOptions, formatDate, label } from "./crm-fields";
import { CrmDetail, Provision, TrainingImport } from "./crm-details";

type Entry = { title: string; resource: Resource };
const entries: Record<string, Entry> = {
  customers: { title: "Customers", resource: "customers" }, leads: { title: "Leads", resource: "leads" },
  inbox: { title: "Live Inbox", resource: "conversations" }, products: { title: "Products", resource: "products" },
  categories: { title: "Product Categories", resource: "productCategories" },
  catalogues: { title: "Catalogues", resource: "catalogues" }, followups: { title: "Follow-ups", resource: "followUps" },
  knowledge: { title: "Knowledge Base", resource: "knowledgeBase" }, training: { title: "AI Training Studio", resource: "trainingExamples" },
  team: { title: "Sales Team", resource: "users" }, notifications: { title: "Notifications", resource: "notifications" },
  audit: { title: "Audit Logs", resource: "auditLogs" }, settings: { title: "Settings", resource: "settings" },
};

const business: Partial<Record<Resource, [string, string, string]>> = {
  customers: ["Add Customer", "Customer profiles, requirements and sales history", "customers"],
  leads: ["New Lead", "Manage enquiries, pipeline stages and assignments", "leads"],
  conversations: ["New Conversation", "Internal conversation history and customer context", "conversations"],
  followUps: ["Schedule Follow-up", "Plan and complete your sales follow-ups", "follow-ups"],
  products: ["Add Product", "Specifications, variants and wholesale pricing", "products"],
  productCategories: ["Add Category", "Organize products into business categories", "categories"],
  catalogues: ["Add Catalogue", "Manage external links and approve catalogues for sharing", "catalogues"],
  knowledgeBase: ["Add Knowledge Entry", "Maintain approved business information and policies", "knowledge entries"],
  trainingExamples: ["Add Training Example", "Review customer messages and approved responses", "conversation examples"],
  users: ["Invite Staff", "Company access management for staff roles and assignments", "team members"],
  notifications: ["", "Review assignments and changes to your work", "notifications"],
  auditLogs: ["", "Review workspace changes and access activity", "audit entries"],
  settings: ["Set Workspace Preferences", "Business timezone, lead scoring and AI preferences", "workspace preferences"],
};
const adminWrite = new Set<Resource>(["products", "productCategories", "catalogues", "knowledgeBase", "trainingExamples", "users", "settings"]);
const stateFilters = ["Active", "Archived", "All"] as const;
const text = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : value === true ? "Yes" : value === false ? "No" : Array.isArray(value) ? value.map(item => typeof item === "object" ? JSON.stringify(item) : String(item)).join(", ") : "—";
const recordName = (row: CrmRow) => text(row.name ?? row.displayName ?? row.action ?? row.id);

export function FirebaseCrm({ section, role, zone, recordId, assigned, storage = false }: { section: string; role: Role; zone: string; recordId?: string; assigned?: string; storage?: boolean }) {
  const entry = entries[section];
  if (section === "inbox") return <CrmInbox role={role} zone={zone} recordId={recordId} />;
  if (section === "training") return <TrainingStudio renderList={(resource, filter, value, showHistory) => <ResourcePage key={[resource, filter, value, showHistory].join(":")} title={resource === "knowledgeBase" ? "Knowledge Base" : "Conversation Examples"} resource={resource} role={role} zone={zone} recordId={recordId} storage={storage} embedded preset={{ filter, value, showHistory }} />} />;
  return entry ? <ResourcePage key={section} {...entry} role={role} zone={zone} recordId={recordId} assigned={section === "leads" && role !== "sales_executive" ? assigned : undefined} storage={storage} />
    : section === "dashboard" || section === "analytics" ? <CrmDashboard zone={zone} title={section === "dashboard" ? "Sales overview" : "Analytics"} />
    : <><PageHead title={section === "ai-usage" ? "AI Usage and Costs" : section === "comments" ? "Instagram Comments" : "Integration settings"} description="Integration status" /><Card><Empty title="Not Connected" description="Live provider and Instagram services are unavailable in this phase." /></Card></>;
}

export function ResourcePage({ title, resource, role, zone, recordId, assigned, storage = false, embedded = false, preset }: Entry & { role: Role; zone: string; recordId?: string; assigned?: string; storage?: boolean; embedded?: boolean; preset?: { filter?: string; value?: string; showHistory?: boolean } }) {
  const api = useWorkspaceApi();
  const path = useWorkspaceHref();
  const [data, setData] = useState<Page<CrmRow>>();
  const [error, setError] = useState("");
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(preset?.filter ?? "none");
  const [filterValue, setFilterValue] = useState(preset?.value ?? "");
  const filterable: Partial<Record<Resource, string[]>> = {
    leads: ["stage", "priority", "product"], customers: ["status", "language"], conversations: ["mode"], products: ["category", "availability"],
    knowledgeBase: role === "admin" ? ["category", "language", "approval"] : ["category", "language"], trainingExamples: ["category", "language", "approval"],
  };
  const [archiveState, setArchiveState] = useState<(typeof stateFilters)[number]>("Active");
  const [assignee, setAssignee] = useState(assigned ?? "");
  const [customer, setCustomer] = useState("");
  const [pageCursor, setPageCursor] = useState("");
  const [view, setView] = useState(resource === "leads" ? "Kanban" : resource === "products" || resource === "catalogues" ? "Grid" : "Table");
  const [followStatus, setFollowStatus] = useState<DueFilter | "All">("All");
  const [followSummary, setFollowSummary] = useState<{ counts?: Record<string, number>; error?: string }>();
  const [leadSummary, setLeadSummary] = useState<Record<string, number>>();
  const [notificationView, setNotificationView] = useState("All");
  const [auditAction, setAuditAction] = useState("All actions");
  const [options, setOptions] = useState<Lookups>({});
  const [editor, setEditor] = useState<{ row?: CrmRow; copy?: boolean }>();
  const [detail, setDetail] = useState<CrmRow>();
  const [scheduler, setScheduler] = useState<CrmRow>();
  const [leadDays, setLeadDays] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [marking, setMarking] = useState(false);
  const [provision, setProvision] = useState(false);
  const [importing, setImporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  function refresh() { setReload(value => value + 1); }
  const canWrite = resource in schemas && (!adminWrite.has(resource) || role === "admin");
  const [addLabel, description, noun] = business[resource] ?? ["Add", title, title.toLowerCase()];
  const dueView = resource === "followUps" && followStatus !== "All";
  const listQuery = new URLSearchParams(dueView ? { state: "active", due: followStatus } : { q: query, state: archiveState.toLowerCase() });
  if (pageCursor) listQuery.set("cursor", pageCursor);
  if (resource === "auditLogs" && auditAction !== "All actions") listQuery.set("auditAction", auditAction);
  if (resource === "leads" && leadDays) listQuery.set("leadDays", leadDays);
  if (resource === "leads" && leadSource.trim()) listQuery.set("source", leadSource.trim());
  if (!dueView && customer) listQuery.set("customerId", customer);
  if (!dueView && assignee) listQuery.set("assignedTo", assignee);
  if (resource === "notifications" && notificationView !== "All") listQuery.set("notificationState", notificationView.toLowerCase());
  if (!dueView && filter !== "none" && filterValue) { listQuery.set("filter", filter); listQuery.set("value", filterValue); }
  const choices = resource in schemas ? fieldOptions(resource as WritableResource, filter) : undefined;
  const serialized = listQuery.toString();

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(""); setLoading(true);
    try {
      const result = await getCrm(resource, new URLSearchParams(serialized), signal);
      if (!signal?.aborted) setData(result);
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Records unavailable.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, [resource, serialized]);

  useEffect(() => {
    return startCrmRead(load, error => setError(error instanceof Error ? error.message : "Records unavailable."));
  }, [load, reload]);
  useEffect(() => {
    if (!recordId) return;
    return startCrmRead(async signal => {
      const record = await getCrm<CrmRow>(resource, new URLSearchParams({ id: recordId }), signal);
      if (!signal.aborted) setDetail(record);
    }, error => setError(error instanceof Error ? error.message : "Record unavailable."));
  }, [resource, recordId]);
  useEffect(() => {
    if (!["products", "catalogues"].includes(resource) || !editor) return;
    return startCrmRead(async signal => {
      const categories = await getCrm("productCategories", undefined, signal);
      if (!signal.aborted) setOptions({ productCategories: categories.items });
    }, () => {});
  }, [resource, editor]);
  useEffect(() => {
    if (resource !== "followUps") return;
    return startCrmRead(async signal => {
      const counts = await getCrm<Record<string, number>>("follow-up-summary", undefined, signal);
      if (!signal.aborted) setFollowSummary({ counts });
    }, cause => setFollowSummary({ error: (cause as Error).message }));
  }, [resource, reload]);
  useEffect(() => {
    if (resource !== "leads") return;
    return startCrmRead(async signal => {
      const result = await getCrm<{ totals: Record<string, number> }>("dashboard", undefined, signal);
      if (!signal.aborted) setLeadSummary(result.totals);
    }, () => {});
  }, [resource, reload]);

  async function archive(row: CrmRow) {
    if (!window.confirm(row.archived ? "Restore this record?" : "Archive this record and retain its history?")) return;
    try {
      await changeCrm(resource, { action: "archive", id: row.id, revision: row.revision, archived: !row.archived });
      setDetail(undefined); refresh();
    } catch (cause) { toast.error(String((cause as Error).message)); }
  }
  async function stage(row: CrmRow, value: string) {
    if (resource !== "leads" || row.stage === value || row.archived) return;
    try {
      const data = Object.fromEntries(fields.leads.filter(key => row[key] !== undefined).map(key => [key, row[key]]));
      await changeCrm(resource, { action: "save", id: row.id, revision: row.revision, data: { ...data, stage: value } });
      refresh();
      toast.success("Lead stage saved.");
    } catch (cause) { toast.error(String((cause as Error).message)); refresh(); }
  }
  async function update(row: CrmRow, patch: Record<string, unknown>) {
    if (!(resource in schemas)) return;
    const names = fields[resource as WritableResource];
    const data = Object.fromEntries(names.filter(key => row[key] !== undefined).map(key => [key, row[key]]));
    try {
      const saved = await changeCrm(resource, { action: "save", id: row.id, revision: row.revision, data: { ...data, ...patch } });
      setData(current => current && { ...current, items: current.items.map(item => item.id === saved.id ? saved : item) });
      setDetail(undefined); refresh();
      toast.success("Changes saved.");
    } catch (cause) { toast.error((cause as Error).message); }
  }
  async function markRead(id?: string) {
    setMarking(true);
    try {
      for (let batch = 0; batch < 10; batch++) {
        const result = await changeCrm<{ hasMore: boolean }>("notifications", { action: "read", id });
        if (!result.hasMore) break;
        if (batch === 9) toast.info("More unread notifications remain. Use Mark all as read again to continue.");
      }
      setDetail(undefined); refresh();
    } catch (cause) { toast.error(String((cause as Error).message)); }
    finally { setMarking(false); }
  }
  function search(event: FormEvent) {
    event.preventDefault();
    setPageCursor(""); setLeadDays(""); setLeadSource(""); setAuditAction("All actions");
    if (filter === "availability") { setFilter("none"); setFilterValue(""); }
    setQuery(term.trim());
  }
  function followGroup(row: CrmRow) {
    return classifyFollowUp(String(row.status), String(row.dueAt), new Date(), zone);
  }
  const visible = data?.items ?? [];
  const heading = embedded ? <h2>{title}</h2> : <PageHead title={title} description={description} />;
  const matching = query || filterValue || customer || assignee || leadDays || leadSource || archiveState !== "Active" || dueView || notificationView !== "All";
  const emptyTitle = matching ? "No matching " + noun : "No " + noun + " yet";
  const add = canWrite && (resource !== "settings" || !data?.items.length);
  return <>
    <div className="card-head wrap">{heading}<div className="row wrap">
      {add && !preset?.showHistory && <Button variant="primary" onClick={() => resource === "users" ? setProvision(true) : setEditor({})}>{addLabel}</Button>}
      {resource === "trainingExamples" && canWrite && !preset?.showHistory && <Button onClick={() => setImporting(true)}>Import examples</Button>}
      {resource === "notifications" && <Button disabled={marking} onClick={() => void markRead()}>Mark all as read</Button>}
    </div></div>
    {resource === "followUps" && <><FollowUpOverview counts={followSummary?.counts} selected={followStatus} onChange={value => { setFollowStatus(value); setPageCursor(""); }} />
      {followSummary?.error && <p role="alert">{followSummary.error}</p>}</> }
    {resource === "leads" && leadSummary && <div className="metric-grid">{Object.entries({ leads: "Total leads", hot: "Hot leads · 30 days", qualified: "Qualified leads · 30 days", pending: "Pending follow-ups", orders: "Confirmed orders · 30 days" }).map(([key, label]) => <Card key={key} className="metric"><span>{label}</span><strong>{leadSummary[key] ?? 0}</strong></Card>)}</div>}
    {resource === "notifications" && <div className="toolbar" aria-label="Notification views">{["All", "Unread", "Read"].map(value => <Button key={value} aria-pressed={notificationView === value} onClick={() => { setNotificationView(value); setQuery(""); setTerm(""); setPageCursor(""); }}>{value}</Button>)}</div>}
    {resource === "knowledgeBase" && !preset?.filter && <div className="toolbar"><Select label="Knowledge category" options={["All categories", ...knowledgeCategories]} value={filter === "category" ? filterValue || "All categories" : "All categories"} onChange={value => { setFilter(value === "All categories" ? "none" : "category"); setFilterValue(value === "All categories" ? "" : value); setPageCursor(""); }} /></div>}
    {resource === "auditLogs" && <div className="toolbar"><Select label="Audit action" options={["All actions", "created", "updated", "archived", "restored", "provisioned", "note added", "internal message stored"]} value={auditAction} onChange={value => { setAuditAction(value); setQuery(""); setTerm(""); setPageCursor(""); }} /></div>}
    {!dueView && notificationView === "All" && <form className="toolbar" onSubmit={search}>
      <Input aria-label={"Search " + noun} placeholder={"Search " + noun + "…"} value={term} onChange={event => setTerm(event.target.value)} />
      <Button type="submit">Search</Button>
      {resource in schemas && !["users", "settings"].includes(resource) && !(resource === "knowledgeBase" && role !== "admin") && <Select label="Archive state" options={stateFilters} value={archiveState} onChange={value => { setPageCursor(""); setArchiveState(value as typeof archiveState); }} />}
      {ownedResources.has(resource) && role !== "sales_executive" && <div className="stack"><strong>Assigned salesperson</strong><CrmPicker label="Assigned salesperson" resource="users" ids={assignee ? [assignee] : []} onChange={ids => { setPageCursor(""); setAssignee(ids[0] ?? ""); }} /></div>}
      {["conversations", "leads", "followUps"].includes(resource) && <div className="stack"><strong>Customer</strong><CrmPicker label="Customer" resource="customers" ids={customer ? [customer] : []} onChange={ids => { setPageCursor(""); setCustomer(ids[0] ?? ""); }} /></div>}
      {filterable[resource] && !preset?.filter && <><label className="form-field"><span>Refine {noun}</span><select aria-label={"Refine " + noun} className="field" value={filter} onChange={event => { setFilter(event.target.value); setFilterValue(""); setPageCursor(""); if (event.target.value === "availability") { setQuery(""); setTerm(""); } }}>
        <option value="none">Any attribute</option>{filterable[resource]?.map(field => <option key={field} value={field}>{label(field)}</option>)}
      </select></label>
      {filter !== "none" && (choices ? <label className="form-field"><span>{label(filter)}</span><select aria-label={label(filter)} className="field" value={filterValue} onChange={event => { setFilterValue(event.target.value); setPageCursor(""); }}>
        <option value="">All values</option>{choices.map(value => <option key={value}>{value}</option>)}
      </select></label> : <Input aria-label={label(filter)} placeholder={label(filter)} value={filterValue} onChange={event => { setFilterValue(event.target.value); setPageCursor(""); }} />)}</>}
      {resource === "leads" && <>
        <Select label="Lead date range" options={["Any date", "Last 7 days", "Last 30 days", "Last 90 days"]} value={leadDays ? "Last " + leadDays + " days" : "Any date"} onChange={value => { setPageCursor(""); setLeadSource(""); setQuery(""); setTerm(""); setLeadDays(value.startsWith("Last") ? value.split(" ")[1] : ""); }} />
        <label className="form-field"><span>Lead source</span><Input aria-label="Lead source" maxLength={80} value={leadSource} onChange={event => { setPageCursor(""); setLeadDays(""); setQuery(""); setTerm(""); setLeadSource(event.target.value); }} /></label>
        <Select label="Lead view" options={["Kanban", "Table"]} value={view} onChange={setView} />
      </>}
      {(resource === "products" || resource === "catalogues") && <Select label="Catalogue view" options={["Grid", "Table"]} value={view} onChange={setView} />}
    </form>}
    {error && <Card><Empty title="Could not load records" description={error} error /><div className="card-pad"><Button onClick={refresh}>Retry</Button></div></Card>}
    {loading && <div role="status" aria-label={"Loading " + noun}><Skeleton /></div>}
    {!loading && !error && !visible.length && (view === "Kanban" ? <p className="muted" role="status">{emptyTitle}</p> : <Card><Empty title={emptyTitle} description={add ? addLabel + " to get started, or change the filters." : "Updates will appear here when available."} /></Card>)}
    {!loading && !error && view === "Kanban" && Boolean(visible.length) && <p className="muted small">{visible.length} leads on this page. Column totals reflect the current page.</p>}
    {!error && view === "Kanban" && <div className="kanban" aria-label="Lead pipeline">{stages.map(value => <section key={value} className="kanban-column"
      onDragOver={event => { if (canWrite) event.preventDefault(); }} onDrop={event => {
        event.preventDefault();
        const row = visible.find(item => item.id === event.dataTransfer.getData("text/plain"));
        if (row && canWrite) void stage(row, value);
      }}><div className="card-head"><h2>{value}</h2><Badge>{visible.filter(row => row.stage === value).length}</Badge></div>
      {visible.filter(row => row.stage === value).map(row => <Card key={row.id} className="card-pad stack" draggable={canWrite && !row.archived}
        onDragStart={event => event.dataTransfer.setData("text/plain", row.id)}>
        <Button onClick={() => setDetail(row)}>{recordName(row)}</Button><Badge>{text(row.priority)}</Badge>
        {canWrite && !row.archived && <Select label={recordName(row) + " stage"} options={stages} value={String(row.stage)} onChange={value => void stage(row, value)} />}
      </Card>)}</section>)}</div>}
    {!loading && !error && view === "Grid" && <div className="product-grid">
      {visible.map(row => <Card className="card-pad stack" key={row.id}>
        {resource === "products" && <div className="product-image">{storage && Array.isArray(row.files) && row.files[0] ? <Image src={api("/api/crm-files?id=" + row.files[0])} alt={recordName(row)} width={320} height={145} unoptimized /> : <Shirt aria-label="Product photo placeholder" size={36} />}</div>}
        <h2>{recordName(row)}</h2>{Boolean(row.description) && <p>{text(row.description)}</p>}
        {resource === "products" && <p className="muted">{[row.category, row.fabric, row.gsm && row.gsm + " GSM"].filter(Boolean).join(" · ")}</p>}
        {resource === "catalogues" && <><p className="muted">{[text(row.categories), row.language, row.approvedForSharing ? "Approved for sharing" : "Needs sharing approval"].filter(Boolean).join(" · ")}</p>
          {typeof row.updatedAt === "string" && <small>Updated {formatDate(row.updatedAt, zone)}</small>}
          {driveLink.safeParse(row.driveUrl).data && <a className="table-link" href={driveLink.safeParse(row.driveUrl).data} target="_blank" rel="noreferrer">Open Google Drive catalogue</a>}
          {Array.isArray(row.productIds) && row.productIds.length > 0 && <span><CrmReferences resource="products" ids={row.productIds.slice(0, 3) as string[]} />{row.productIds.length > 3 && " and " + (row.productIds.length - 3) + " more"}</span>}</>}
        {resource === "products" && Array.isArray(row.imageUrls) && externalLink.safeParse(row.imageUrls[0]).data && <a className="table-link" href={externalLink.safeParse(row.imageUrls[0]).data} target="_blank" rel="noreferrer">Open product photo</a>}
        <Badge tone={row.active ? "green" : "neutral"}>{row.active ? "Active" : "Inactive"}</Badge>
        <Button onClick={() => setDetail(row)}>View {recordName(row)}</Button>
      </Card>)}</div>}
    {!error && view === "Table" && Boolean(visible.length) && <Card><DataTable headings={resource === "followUps" ? ["Follow-up", "Customer / lead", "State", "Salesperson", "Due", "Actions"] : [title, "Status", resource === "users" ? "Role" : "Salesperson / actor", "Date"]}>
      {visible.map(row => <tr key={row.id}><td><button className="table-link" onClick={() => setDetail(row)}>{recordName(row)}</button></td>
        {resource === "followUps" && <td><div className="stack"><CrmReferences resource="customers" ids={typeof row.customerId === "string" ? [row.customerId] : []} />{typeof row.leadId === "string" && row.leadId && <a className="table-link" href={path("/leads?id=" + row.leadId)}><CrmReferences resource="leads" ids={[row.leadId]} /></a>}</div></td>}
        <td>{row.archived ? "Archived" : resource === "followUps" ? followGroup(row) : resource === "notifications" ? row.read ? "Read" : "Unread" : text(row.stage ?? row.approval ?? row.status ?? row.availability)}</td>
        <td>{resource === "users" ? (row.role === "admin" ? "Administrator" : row.role === "sales_manager" ? "Sales manager" : "Sales executive") : role !== "sales_executive" && typeof (row.assignedTo ?? row.actorId) === "string" && (row.assignedTo ?? row.actorId) ? <CrmReferences resource="users" ids={[String(row.assignedTo ?? row.actorId)]} /> : "—"}</td>
        <td>{typeof (row.dueAt ?? row.createdAt) === "string" ? formatDate(String(row.dueAt ?? row.createdAt), zone) : "—"}</td>
        {resource === "followUps" && <td><div className="row wrap">{!row.archived && row.status !== "Completed" && <Button onClick={() => void update(row, { status: "Completed" })}>Complete</Button>}{!row.archived && <Button onClick={() => setEditor({ row })}>Reschedule</Button>}</div></td>}</tr>)}
    </DataTable></Card>}
    <div className="actions">{pageCursor && <Button onClick={() => setPageCursor("")}>First page</Button>}
      {data?.nextCursor && <Button disabled={loading} onClick={() => setPageCursor(data.nextCursor ?? "")}>Next page</Button>}</div>
    {editor && resource in schemas && <CrmEditor resource={resource as WritableResource} original={editor.row} options={options} zone={zone} copy={editor.copy} storage={storage} assignment={role !== "sales_executive"} defaults={filter !== "none" && filterValue ? { [filter]: filterValue } : undefined} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); setDetail(undefined); refresh(); }} />}
    {scheduler && <CrmEditor resource="followUps" defaults={{ name: "Follow up with " + recordName(scheduler), customerId: scheduler.customerId, leadId: scheduler.id, assignedTo: scheduler.assignedTo }} options={{}} zone={zone} assignment={role !== "sales_executive"} onClose={() => setScheduler(undefined)} onSaved={() => { setScheduler(undefined); refresh(); }} />}
    {detail && <CrmDetail resource={resource} record={detail} zone={zone} storage={storage} showHistory={preset?.showHistory} onClose={() => setDetail(undefined)} actions={<>
      {canWrite && !detail.archived && <Button onClick={() => { setEditor({ row: detail }); setDetail(undefined); }}>Edit {resource === "leads" ? "lead" : resource === "followUps" ? "follow-up" : resource === "products" ? "product" : resource === "catalogues" ? "catalogue" : resource === "trainingExamples" ? "example" : "details"}</Button>}
      {resource === "leads" && canWrite && !detail.archived && <Button onClick={() => { setScheduler(detail); setDetail(undefined); }}>Schedule follow-up</Button>}
      {resource === "users" && <a className="button outline" href={path("/leads?assigned=" + detail.id)}>View assigned leads</a>}
      {canWrite && resource === "products" && <Button onClick={() => { setEditor({ row: detail, copy: true }); setDetail(undefined); }}>Duplicate product</Button>}
      {canWrite && !["settings", "users"].includes(resource) && <Button onClick={() => void archive(detail)}>{detail.archived ? "Restore record" : "Archive record"}</Button>}
      {resource === "catalogues" && canWrite && !detail.archived && <><Button onClick={() => void update(detail, { active: !detail.active })}>{detail.active ? "Deactivate" : "Activate"}</Button><Button onClick={() => void update(detail, { approvedForSharing: !detail.approvedForSharing })}>{detail.approvedForSharing ? "Revoke sharing approval" : "Approve for sharing"}</Button></>}
      {resource === "notifications" && !detail.read && <Button onClick={() => void markRead(detail.id)}>Mark read</Button>}
    </>} />}
    {provision && <Provision close={() => setProvision(false)} done={() => { setProvision(false); refresh(); }} />}
    {importing && <TrainingImport close={() => setImporting(false)} done={refresh} />}
  </>;
}
