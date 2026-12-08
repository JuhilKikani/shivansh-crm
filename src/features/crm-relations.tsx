"use client";
import { useEffect, useState } from "react";
import { Button, Input } from "@/components/ui/primitives";
import { startCrmRead } from "@/lib/crm/read-request";
import type { CrmRow, Resource } from "@/lib/crm/resources";
import { getCrm } from "./crm-client";

export const relations = { customerId: "customers", leadId: "leads", conversationId: "conversations", assignedTo: "users", productIds: "products" } as const;
export function crmName(row: CrmRow) { return String(row.name ?? row.displayName ?? "Unnamed"); }

export function CrmReferences({ resource, ids, fallback = "—" }: { resource: Resource; ids: string[]; fallback?: string }) {
  const keys = ids.join(",");
  const [names, setNames] = useState<{ keys: string; value: string[] }>();
  useEffect(() => {
    if (!keys) return;
    return startCrmRead(async signal => {
      const rows = await Promise.allSettled(keys.split(",").map(id => getCrm<CrmRow>(resource, new URLSearchParams({ id }), signal)));
      if (!signal.aborted) setNames({ keys, value: rows.map(row => row.status === "fulfilled" ? crmName(row.value) : "Unavailable") });
    }, () => setNames({ keys, value: ["Unavailable"] }));
  }, [resource, keys]);
  return keys ? (names?.keys === keys ? names.value.join(", ") : "Loading names…") : fallback;
}

export function CrmPicker({ resource, label, ids, onChange, multiple = false, required = false }: {
  resource: Resource; label: string; ids: string[]; onChange: (ids: string[]) => void; multiple?: boolean; required?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ search: string; items?: CrmRow[]; error?: string }>();
  useEffect(() => {
    if (!open) return;
    return startCrmRead(async signal => {
      const query = new URLSearchParams({ q: search.trim(), state: "active" });
      const page = await getCrm(resource, query, signal);
      if (!signal.aborted) setResult({ search, items: resource === "users" ? page.items.filter(row => row.status === "active") : page.items });
    }, () => setResult({ search, error: "Search unavailable." }));
  }, [resource, search, open]);
  return <div className="stack crm-picker">
    <div className="row wrap">
      <span><CrmReferences resource={resource} ids={ids} fallback={required ? "Selection required" : "Any / none"} /></span>
      <Button type="button" aria-expanded={open} aria-label={"Choose " + label} onClick={() => setOpen(!open)}>{open ? "Close" : "Choose"}</Button>
      {ids.length > 0 && <Button type="button" aria-label={"Clear " + label} onClick={() => onChange([])}>Clear</Button>}
    </div>
    {open && <div className="stack">
      <Input aria-label={"Search " + label.toLowerCase()} placeholder={"Search " + label.toLowerCase() + "…"} value={search} maxLength={100}
        onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} onChange={event => setSearch(event.target.value)} />
      <div className="crm-choices">
        {result?.search !== search ? <p role="status">Searching…</p> : result.error ? <p role="alert">{result.error}</p>
          : result.items?.length ? result.items.map(row => <Button key={row.id} type="button" aria-pressed={ids.includes(row.id)} onClick={() => {
            onChange(multiple ? ids.includes(row.id) ? ids.filter(id => id !== row.id) : [...ids, row.id] : [row.id]);
            if (!multiple) setOpen(false);
          }}>{crmName(row)}</Button>) : <p className="muted">No matches. Try another name.</p>}
      </div>
    </div>}
  </div>;
}
