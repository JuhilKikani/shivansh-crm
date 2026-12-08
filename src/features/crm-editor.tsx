"use client";
import { useWorkspaceApi } from "@/components/workspace-links";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button, Field, Input, Modal } from "@/components/ui/primitives";
import { schemas, initialCategories, type CrmRow, type WritableResource } from "@/lib/crm/resources";
import { CrmPicker, relations } from "./crm-relations";
import { StructuredEditor, type StructuredField } from "./crm-structured";
import { changeCrm, getCrm, removeAsset, uploadAsset } from "./crm-client";
import { dates, fieldOptions, fields, label, lists, localDate, longText, numbers, structured, toggles, utcDate } from "./crm-fields";

export const fileResources = new Set(["products", "catalogues", "trainingExamples", "knowledgeBase"]);
export type Lookups = Record<string, CrmRow[]>;
type EditorProps = {
  resource: WritableResource; original?: CrmRow; onClose: () => void; onSaved: () => void;
  options: Lookups; zone: string; copy?: boolean; storage?: boolean; assignment?: boolean; defaults?: Record<string, unknown>; persist?: (data: Record<string, unknown>, original?: CrmRow) => void;
};
function valueOf(value: unknown, field: string, zone: string) {
  if (dates.has(field) && typeof value === "string" && value) return localDate(value, zone);
  if (Array.isArray(value)) return structured.has(field) ? JSON.stringify(value, null, 2) : value.join(", ");
  return value === undefined || value === null ? "" : String(value);
}
function formData(form: FormData, resource: WritableResource, zone: string) {
  const values: Record<string, unknown> = {};
  for (const field of fields[resource]) {
    const value = form.get(field)?.toString().trim() ?? "";
    if (toggles.has(field)) values[field] = value === "on";
    else if (lists.has(field)) values[field] = value.split(",").map(item => item.trim()).filter(Boolean);
    else if (structured.has(field)) {
      try { values[field] = value ? JSON.parse(value) as unknown : []; }
      catch { throw new Error(label(field) + " must contain valid JSON."); }
    } else if (value) {
      if (numbers.has(field)) values[field] = Number(value);
      else if (dates.has(field)) values[field] = utcDate(value, zone);
      else values[field] = value;
    }
  }
  if (resource === "trainingExamples" && Array.isArray(values.turns)) {
    const turns = values.turns as { speaker: string; text: string }[];
    values.customerMessage ??= turns.find(turn => turn.speaker === "customer")?.text;
    values.response ??= turns.find(turn => turn.speaker === "assistant")?.text;
  }
  return values;
}

export function CrmEditor({ resource, original, onClose, onSaved, options, zone, copy = false, storage = false, assignment = true, defaults, persist }: EditorProps) {
  const api = useWorkspaceApi();
  const [record, setRecord] = useState(original);
  const [linked, setLinked] = useState<Record<string, string[]>>({});
  const [fileIds, setFiles] = useState<string[]>(copy ? [] : (original?.files as string[] | undefined) ?? []);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController>(null);
  const [remove, setRemove] = useState("");
  function close() {
    if (busy || progress !== null) return;
    if (!dirty || window.confirm("Discard unsaved changes?")) onClose();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const form = formData(new FormData(event.currentTarget), resource, zone);
      if (resource === "settings") {
        if (record?.providerPreview) form.providerPreview = record.providerPreview;
        if (record?.automationDraft) form.automationDraft = record.automationDraft;
      }
      if (resource === "knowledgeBase" && record?.instructionFields) form.instructionFields = record.instructionFields;
      if (!assignment && record?.assignedTo) form.assignedTo = record.assignedTo;
      if (storage && fileResources.has(resource)) form.files = fileIds;
      const data = schemas[resource].parse(form);
      if (persist) { persist(data, record); toast.success("Saved for this demo session."); }
      else { await changeCrm(resource, { action: "save", id: copy ? undefined : record?.id, revision: copy ? undefined : record?.revision, data }); toast.success("Saved to the workspace."); }
      onSaved();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Save failed."); }
    finally { setBusy(false); }
  }
  async function refreshFiles() {
    if (!record) return;
    const latest = await getCrm<CrmRow>(resource, new URLSearchParams({ id: record.id }));
    setRecord(latest);
    setFiles(latest.files as string[]);
  }
  async function addFile(file?: File) {
    if (!file || !record) return;
    const controller = new AbortController();
    setError(""); setProgress(0); abort.current = controller;
    try { await uploadAsset(resource, record.id, file, setProgress, controller.signal); await refreshFiles(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Upload failed."); }
    finally { setProgress(null); abort.current = null; }
  }
  async function deleteFile() {
    setBusy(true); setError("");
    try { await removeAsset(remove); await refreshFiles(); setRemove(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "File removal failed."); }
    finally { setBusy(false); }
  }
  function move(index: number, step: number) {
    const next = [...fileIds];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setFiles(next); setDirty(true);
  }
  const subject: Record<WritableResource, string> = { customers: "customer", leads: "lead", conversations: "conversation", products: "product", productCategories: "product category", catalogues: "catalogue", followUps: "follow-up", knowledgeBase: "knowledge entry", trainingExamples: "training example", users: "staff profile", settings: "workspace settings" };
  return <Modal open onOpenChange={open => { if (!open) close(); }} title={copy ? "Duplicate product" : (record ? "Edit " : "Add ") + subject[resource]} description="Review the details before saving." drawer>
    {!storage && (resource === "catalogues" || resource === "products") && <p className="muted">Use external share links. Check access in a private browser window before approving a link for customers.</p>}
    <form className="stack" onSubmit={submit} onChange={() => setDirty(true)}>
      {fields[resource].map(field => {
        const fixed = fieldOptions(resource, field);
        const raw = copy && field === "name" ? String(record?.name ?? "") + " copy" : copy && field === "sku" ? "" : record?.[field] ?? defaults?.[field];
        const initial = valueOf(raw, field, zone);
        const required = ["name", "displayName", "customerId", "dueAt", "content"].includes(field);
        if (field === "assignedTo" && !assignment) return null;
        const relation = relations[field as keyof typeof relations];
        if (relation && persist) return null;
        if (relation) {
          const selected = linked[field] ?? (Array.isArray(raw) ? raw as string[] : typeof raw === "string" && raw ? [raw] : []);
          return <div className="stack" key={field}><strong>{label(field)}</strong><input type="hidden" name={field} value={selected.join(",")} />
            <CrmPicker resource={relation} label={label(field)} ids={selected} multiple={field === "productIds"} required={required} onChange={ids => { setLinked({ ...linked, [field]: ids }); setDirty(true); }} /></div>;
        }
        if (field === "categories" && resource === "catalogues") {
          const selected = linked[field] ?? (Array.isArray(raw) ? raw as string[] : []);
          const categoryNames = [...new Set([...initialCategories, ...(options.productCategories ?? []).map(item => String(item.name))])];
          return <div className="stack" key={field}><strong>Product categories</strong><input type="hidden" name={field} value={selected.join(",")} />
            {selected.map(value => <div className="row" key={value}><span>{value}</span><Button aria-label={"Remove " + value} onClick={() => { setLinked({ ...linked, categories: selected.filter(item => item !== value) }); setDirty(true); }}>Remove</Button></div>)}
            <Field label="Add product category"><Input list="catalogue-categories" placeholder="Search categories" onChange={event => {
              const category = event.target.value;
              if (!categoryNames.includes(category)) return;
              if (!selected.includes(category)) { setLinked({ ...linked, categories: [...selected, category] }); setDirty(true); }
              event.target.value = "";
            }} /><datalist id="catalogue-categories">{categoryNames.map(category => <option key={category} value={category} />)}</datalist></Field>
          </div>;
        }
        if (structured.has(field)) return <StructuredEditor key={field} field={field as StructuredField} initial={raw} onChange={() => setDirty(true)} />;
        const listId = "choices-" + field;
        return <Field key={field} label={label(field)}>
          {fixed ? <select className="field" aria-label={label(field)} name={field} defaultValue={initial}><option value="">Select</option>{fixed.map(item => <option key={item} value={item}>{field === "role" ? item === "admin" ? "Administrator" : item === "sales_manager" ? "Sales manager" : "Sales executive" : item}</option>)}</select>
            : toggles.has(field) ? <input name={field} type="checkbox" defaultChecked={raw === true} />
            : longText.has(field) ? <textarea className="field" name={field} defaultValue={initial} required={required} />
            : <><Input name={field} list={field === "category" ? listId : undefined} defaultValue={initial} required={required} type={dates.has(field) ? "datetime-local" : numbers.has(field) ? "number" : field === "email" ? "email" : "text"} step={numbers.has(field) ? "any" : undefined} />
              {field === "category" && <datalist id={listId}>
                {field === "category" && [...new Set([...initialCategories, ...(options.productCategories ?? []).map(item => String(item.name))])].map(item => <option key={item} value={item} />)}
              </datalist>}</>}
        </Field>;
      })}
      {storage && fileResources.has(resource) && <section className="stack"><h3>Private attachments</h3>
        {!record || copy ? <p className="muted">Save this record before uploading files.</p> : <>
          {fileIds.map((fileId, index) => <div className="row wrap" key={fileId}>
            <a className="button outline" href={api("/api/crm-files?id=" + fileId)} target="_blank" rel="noreferrer">Open file {index + 1}</a>
            <Button disabled={index === 0 || busy || progress !== null} onClick={() => move(index, -1)}>Move up</Button>
            <Button disabled={index === fileIds.length - 1 || busy || progress !== null} onClick={() => move(index, 1)}>Move down</Button>
            <Button disabled={busy || progress !== null} variant="danger" onClick={() => setRemove(fileId)}>Remove</Button>
          </div>)}
          {remove && <div className="row wrap"><span>Delete this file from Storage?</span><Button disabled={busy} onClick={() => setRemove("")}>Cancel</Button><Button variant="danger" disabled={busy} onClick={() => void deleteFile()}>Delete file</Button></div>}
          <Field label="Upload private file"><Input type="file" aria-label="Upload private file" accept={resource === "products" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"} disabled={progress !== null || busy} onChange={event => {
            const file = event.target.files?.[0]; event.currentTarget.value = ""; void addFile(file);
          }} /></Field>
          {progress !== null && <div className="row"><progress value={progress} max={100} aria-label="Upload progress" /><Button onClick={() => abort.current?.abort()}>Cancel upload</Button></div>}
        </>}
      </section>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions"><Button disabled={busy || progress !== null} onClick={close}>Cancel</Button><Button variant="primary" disabled={busy || progress !== null} type="submit">Save {subject[resource]}</Button></div>
    </form>
  </Modal>;
}
