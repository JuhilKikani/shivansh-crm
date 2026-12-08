"use client";

import { CalendarDays, LayoutGrid, List, Plus, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, DataTable, Empty, Field, Input, Modal, Select, Tabs } from "@/components/ui/primitives";
import { categories, leadInput, priorities, staffNames, stages, type Lead, type LeadInput } from "@/lib/crm/domain";
import { blankLead, mockLeads } from "@/lib/crm/mock";
import { useDemoStore } from "./demo-store";
import { Avatar, PageHead } from "./shared";

const filters = [
  { name: "priority", label: "Priority", options: priorities }, { name: "assignee", label: "Salesperson", options: staffNames },
  { name: "product", label: "Product", options: categories }, { name: "stage", label: "Stage", options: stages },
] as const;
const fields = [
  { field: "name", label: "Customer name" }, { field: "handle", label: "Instagram username" }, { field: "contact", label: "Contact details" },
  { field: "quantity", label: "Quantity", type: "number" }, { field: "followUp", label: "Follow-up date", type: "date" },
] as const;
const tone = { Hot: "red", Warm: "amber", Cold: "blue" } as const;

export function Leads() {
  const { leads, setLeads } = useDemoStore();
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [criteria, setCriteria] = useState({ priority: "All priorities", assignee: "All salespeople", product: "All products", stage: "All stages" });
  const [active, setActive] = useState<Lead | "new" | null>(null);
  const [values, setValues] = useState<LeadInput>(blankLead);
  const [notes, setNotes] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const shown = leads.filter(lead => [lead.name, lead.handle, lead.product, lead.requirements].join(" ").toLowerCase().includes(query.trim().toLowerCase())
    && filters.every(({ name }) => criteria[name].startsWith("All ") || lead[name] === criteria[name]));

  function open(lead: Lead | "new") {
    setActive(lead); setValues(lead === "new" ? blankLead : lead);
    setNotes(lead === "new" ? [] : lead.notes); setNote(""); setError("");
  }
  function save() {
    const parsed = leadInput.safeParse(values);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message || "Check the lead details.");
    try {
      const existing = active && active !== "new" ? { ...active, notes } : undefined;
      setLeads(mockLeads.save(leads, parsed.data, existing));
      setActive(null);
      toast.success("Demo lead saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save lead."); }
  }

  return <>
    <PageHead title="Leads" description="Organize sample enquiries and track your sales pipeline."><Button variant="primary" onClick={() => open("new")}><Plus size={16} /> Add lead</Button></PageHead>
    <Tabs.Root defaultValue="board">
      <div className="toolbar"><Tabs.List className="tabs" aria-label="Lead view">
        <Tabs.Trigger value="board" className="tab"><LayoutGrid size={14} /> Kanban</Tabs.Trigger><Tabs.Trigger value="table" className="tab"><List size={14} /> Table</Tabs.Trigger>
      </Tabs.List>
        <Input aria-label="Search leads" placeholder="Search leads…" value={query} onChange={e => setQuery(e.target.value)} />
        <Button onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}><SlidersHorizontal size={15} /> Filters</Button>
        <Badge tone="violet">{shown.length} demo leads</Badge>
      </div>
      {showFilters && <Card className="card-pad toolbar filter-bar">{filters.map(({ name, label, options }) => {
        const all = { priority: "All priorities", assignee: "All salespeople", product: "All products", stage: "All stages" }[name];
        return <Select key={name} label={label} value={criteria[name]} options={[all, ...options]} onChange={value => setCriteria(current => ({ ...current, [name]: value }))} />;
      })}</Card>}
      {!shown.length && <Empty title="No matching leads" description="Try clearing the filters or add a lead." />}
      <Tabs.Content value="board"><div className="kanban" aria-label="Lead stages">{stages.filter(stage => criteria.stage.startsWith("All ") || criteria.stage === stage).map(stage => {
        const items = shown.filter(lead => lead.stage === stage);
        return <section className="kanban-column" key={stage}><div className="card-head"><h2>{stage}</h2><Badge>{items.length}</Badge></div>
          {items.map(item => <button key={item.id} onClick={() => open(item)} className="lead-tile card">
            <strong>{item.name}</strong><p>{item.product}</p><div className="row wrap"><Badge tone={tone[item.priority]}>{item.priority}</Badge>{item.quantity && <span>{item.quantity} pcs</span>}</div>
            <small><CalendarDays size={13} />{item.followUp || "No follow-up set"}</small>
          </button>)}
          {!items.length && <p className="muted small">No leads in this stage</p>}
        </section>;
      })}</div></Tabs.Content>
      <Tabs.Content value="table">{shown.length > 0 && <Card><DataTable headings={["Customer", "Stage", "Priority", "Product", "Quantity", "Salesperson", "Follow-up"]}>
        {shown.map(item => <tr key={item.id}><td><button className="row table-link" onClick={() => open(item)}><Avatar name={item.name} />{item.name}</button></td>
          <td>{item.stage}</td><td><Badge tone={tone[item.priority]}>{item.priority}</Badge></td><td>{item.product}</td><td>{item.quantity || "—"}</td><td>{item.assignee}</td><td>{item.followUp || "—"}</td></tr>)}
      </DataTable></Card>}</Tabs.Content>
    </Tabs.Root>
    <Modal open={active !== null} onOpenChange={value => { if (!value) setActive(null); }} title={active && active !== "new" ? active.name : "Create lead"} description="Lead changes stay in this demo session." drawer>
      <form className="stack" onSubmit={event => { event.preventDefault(); save(); }}>
        <div className="form-grid">
          {fields.map(({ field, label, ...other }) => <Field key={field} label={label}>
            <Input type={"type" in other ? other.type : "text"} value={values[field]} required={field === "name"} onChange={event => setValues(current => ({ ...current, [field]: event.target.value }))} />
          </Field>)}
          {filters.map(({ name, label, options }) => <Field label={label} key={name}>
            <Select label={label} value={values[name]} options={options} onChange={value => setValues(current => ({ ...current, [name]: value }))} />
          </Field>)}
        </div>
        <Field label="Requirements and customization"><textarea className="field" value={values.requirements} maxLength={1500} onChange={event => setValues(current => ({ ...current, requirements: event.target.value }))} /></Field>
        {active && active !== "new" && <>
          <div><h3>Sample AI summary</h3><p className="muted">{active.summary || "No summary recorded."}</p></div>
          <div><h3>Activity timeline</h3><ul className="timeline">{active.activity.map((entry, i) => <li key={i}>{entry}</li>)}</ul></div>
          <div className="stack"><h3>Internal notes</h3>{notes.map((entry, index) => <p key={index}>{entry}</p>)}
            <div className="row"><Input aria-label="Lead internal note" value={note} placeholder="Add an internal note…" maxLength={500} onChange={e => setNote(e.target.value)} />
              <Button disabled={!note.trim()} onClick={() => { setNotes([...notes, note.trim()]); setNote(""); }}>Add note</Button></div>
          </div>
        </>}
        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="actions"><Button onClick={() => setActive(null)}>Cancel</Button><Button type="submit" variant="primary">Save lead</Button></div>
      </form>
    </Modal>
  </>;
}
