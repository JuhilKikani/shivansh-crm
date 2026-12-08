"use client";

import { useState } from "react";
import { Button, Card, DataTable, Empty, Field, Input, Modal } from "@/components/ui/primitives";
import { nextBusinessDay, localDate, utcDate } from "@/lib/crm/business-time";
import { priorities, staffNames } from "@/lib/crm/domain";
import { dueFilters, schemas, type DueFilter } from "@/lib/crm/resources";
import { formatDate } from "./crm-fields";
import { useDemoStore } from "./demo-store";
import { PageHead } from "./shared";
import type { z } from "zod";

export type FollowUpView = DueFilter | "All";
export type DemoTask = z.infer<typeof schemas.followUps> & { id: string };

export function classifyFollowUp(status: string, due: string, now: Date, zone: string) {
  if (status !== "Pending") return status;
  if (due < now.toISOString()) return "Overdue";
  return due < nextBusinessDay(now, zone) ? "Today" : "Upcoming";
}

export function FollowUpOverview({ counts, selected, onChange }: { counts?: Record<string, number>; selected: FollowUpView; onChange: (value: FollowUpView) => void }) {
  return <><div className="metric-grid">{["Today", "Upcoming", "Overdue", "Completed"].map(key => <Card key={key} className="metric"><span>{key}</span><strong>{counts?.[key] ?? "—"}</strong></Card>)}</div>
    <div className="toolbar" aria-label="Follow-up views">{(["All", ...dueFilters] as const).map(value => <Button key={value} aria-pressed={selected === value} onClick={() => onChange(value)}>{value === "All" ? "All follow-ups" : value}</Button>)}</div></>;
}

export function DemoFollowUps() {
  const { tasks, setTasks, conversations, leads } = useDemoStore();
  const [view, setView] = useState<FollowUpView>("All");
  const [editor, setEditor] = useState<{ task?: DemoTask }>();
  const [error, setError] = useState("");
  const zone = "Asia/Kolkata";
  const now = new Date();
  const items = tasks.map(task => ({ task, group: classifyFollowUp(task.status, task.dueAt, now, zone) }));
  const counts = Object.fromEntries(dueFilters.map(key => [key, items.filter(item => item.group === key).length]));
  const visible = items.filter(item => view === "All" || item.group === view);
  function edit(task?: DemoTask) { setError(""); setEditor({ task }); }
  return <>
    <PageHead title="Follow-ups" description="Schedule and review tasks for this demo session."><Button variant="primary" onClick={() => edit()}>Schedule Follow-up</Button></PageHead>
    <FollowUpOverview counts={counts} selected={view} onChange={setView} />
    {visible.length ? <Card><DataTable headings={["Follow-up", "Customer", "State", "Salesperson", "Due", "Actions"]}>{visible.map(({ task, group }) => <tr key={task.id}>
      <td><button className="table-link" onClick={() => edit(task)}>{task.name}</button></td><td>{conversations.find(row => row.id === task.customerId)?.name ?? "—"}</td>
      <td>{group}</td><td>{task.assignedTo || "Unassigned"}</td><td>{formatDate(task.dueAt, zone)}</td>
      <td><div className="row wrap">{task.status !== "Completed" && <Button onClick={() => setTasks(current => current.map(item => item.id === task.id ? { ...item, status: "Completed" } : item))}>Complete</Button>}<Button onClick={() => edit(task)}>Reschedule</Button></div></td>
    </tr>)}</DataTable></Card> : <Card><Empty title="No follow-ups here yet" description="Schedule a follow-up or choose another view." /></Card>}
    {editor && <Modal open onOpenChange={open => { if (!open) setEditor(undefined); }} title={editor.task ? "Edit follow-up" : "Schedule follow-up"} description="Changes stay in this demo session." drawer>
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
          const selected = String(form.get("salesperson") ?? "");
          const data = schemas.followUps.parse({
            name: form.get("name"), customerId: form.get("customerId"), leadId: form.get("leadId"), dueAt: utcDate(String(form.get("dueAt")), zone),
            priority: form.get("priority"), notes: form.get("notes"), status: form.get("status"),
          });
          const task = { ...data, assignedTo: selected, id: editor.task?.id ?? crypto.randomUUID() };
          setTasks(current => [task, ...current.filter(item => item.id !== task.id)]);
          setEditor(undefined);
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Cannot save the follow-up."); }
      }}>
        <Field label="Name"><Input name="name" required defaultValue={editor.task?.name} /></Field>
        <Field label="Customer"><select className="field" name="customerId" aria-label="Customer" required defaultValue={editor.task?.customerId ?? ""}><option value="">Choose customer</option>{conversations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
        <Field label="Related lead"><select className="field" name="leadId" aria-label="Related lead" defaultValue={editor.task?.leadId ?? ""}><option value="">None</option>{leads.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
        <Field label="Assigned salesperson"><select className="field" name="salesperson" aria-label="Assigned salesperson" defaultValue={editor.task?.assignedTo ?? "Unassigned"}>{staffNames.map(name => <option key={name}>{name}</option>)}</select></Field>
        <Field label="Due date and time"><Input name="dueAt" type="datetime-local" required defaultValue={editor.task && localDate(editor.task.dueAt, zone)} /></Field>
        <Field label="Priority"><select className="field" name="priority" aria-label="Priority" defaultValue={editor.task?.priority ?? "Warm"}>{priorities.map(priority => <option key={priority}>{priority}</option>)}</select></Field>
        <Field label="Status"><select className="field" name="status" aria-label="Status" defaultValue={editor.task?.status ?? "Pending"}>{["Pending", "Completed", "Cancelled"].map(status => <option key={status}>{status}</option>)}</select></Field>
        <Field label="Notes"><textarea name="notes" className="field" defaultValue={editor.task?.notes} maxLength={3000} /></Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary">Save follow-up</Button>
      </form>
    </Modal>}
  </>;
}
