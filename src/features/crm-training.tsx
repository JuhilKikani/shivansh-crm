"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Badge, Button, Card, Field, Input, Select, Skeleton, Tabs } from "@/components/ui/primitives";
import { startCrmRead } from "@/lib/crm/read-request";
import { languages, schemas, type CrmRow } from "@/lib/crm/resources";
import type { Page } from "@/lib/firebase/repositories";
import { changeCrm, getCrm } from "./crm-client";
import { PageHead } from "./shared";

export const trainingSections = ["Overview", "AI Instructions", "Conversation Examples", "Language Training", "Business Knowledge", "FAQs", "Sales Rules", "Human Handover Rules", "Response Feedback", "Training History"];
const knowledgeSections: Record<string, string> = { FAQs: "Frequently asked questions", "Sales Rules": "Sales handling instructions", "Human Handover Rules": "Human handover rules" };
const instructionLabels = ["AI identity", "Communication style", "Tone", "Response length", "Greeting behavior", "Emoji preferences", "Language matching", "Sales objectives", "Business restrictions", "Escalation behavior"];
const instructionCategory = "Sales handling instructions";
type StudioStats = { counts: Record<string, number>; languages: Record<string, number>; knowledge: number; instructions?: CrmRow };
type RenderList = (resource: "trainingExamples" | "knowledgeBase", filter?: string, value?: string, history?: boolean) => ReactNode;

export function TrainingStudio({ renderList }: { renderList: RenderList }) {
  const [tab, setTab] = useState("Overview");
  const [language, setLanguage] = useState<string>(languages[0]);
  const [overview, setOverview] = useState<{ data?: StudioStats; error?: string }>();
  useEffect(() => {
    if (tab !== "Overview") return;
    return startCrmRead(async signal => {
      const data = await getCrm<StudioStats>("training-summary", undefined, signal);
      if (!signal.aborted) setOverview({ data });
    }, error => setOverview({ error: (error as Error).message }));
  }, [tab]);
  return <>
    <PageHead title="AI Training Studio" description="Prepare and review instructions, business knowledge and customer conversation examples."><Badge>Manual review</Badge></PageHead>
    <Tabs.Root value={tab} onValueChange={setTab}>
      <Tabs.List aria-label="Training Studio sections" className="crm-tabs">{trainingSections.map(section => <Tabs.Trigger key={section} value={section}>{section}</Tabs.Trigger>)}</Tabs.List>
      <Tabs.Content value={tab} className="stack">
        {tab === "Overview" ? <>
          {overview?.error ? <p className="form-error" role="alert">{overview.error}</p> : overview?.data ? <>
            <div className="metric-grid">{Object.entries(overview.data.counts).map(([label, value]) => <Card className="metric" key={label}><span>{label}</span><strong>{value}</strong></Card>)}
              <Card className="metric"><span>Approved active knowledge</span><strong>{overview.data.knowledge}</strong></Card>
              <Card className="metric"><span>Approved instruction revision</span><strong>{overview.data.instructions ? overview.data.instructions.revision : "None"}</strong></Card></div>
            <Card className="card-pad stack"><h2>Language distribution</h2><dl className="detail-list form-grid">{Object.entries(overview.data.languages).map(([language, count]) => <div key={language}><dt>{language}</dt><dd>{count}</dd></div>)}</dl></Card>
          </> : <Skeleton />}
        </> : tab === "AI Instructions" ? <InstructionEditor />
          : tab === "Language Training" ? <><div className="toolbar"><Select label="Training language" value={language} options={languages} onChange={setLanguage} /></div>{renderList("trainingExamples", "language", language)}</>
          : tab === "Business Knowledge" ? renderList("knowledgeBase")
          : knowledgeSections[tab] ? renderList("knowledgeBase", "category", knowledgeSections[tab])
          : tab === "Response Feedback" ? <><p className="muted">Review saved responses, enter a rating or feedback, and choose an approval status in the example editor.</p>{renderList("trainingExamples")}</>
          : tab === "Training History" ? <><p className="muted">Open a conversation example to view its saved revisions.</p>{renderList("trainingExamples", undefined, undefined, true)}</>
          : renderList("trainingExamples")}
      </Tabs.Content>
    </Tabs.Root>
  </>;
}

function InstructionEditor() {
  const [version, setVersion] = useState("Draft");
  const [record, setRecord] = useState<{ version: string; row?: CrmRow; error?: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const title = "AI instructions · " + version;
  useEffect(() => startCrmRead(async signal => {
    const query = new URLSearchParams({ q: title, filter: "category", value: instructionCategory });
    const list = await getCrm<Page<CrmRow>>("knowledgeBase", query, signal);
    if (!signal.aborted) setRecord({ version, row: list.items.find(row => row.name === title) });
  }, error => setRecord({ version, error: (error as Error).message })), [title, version]);
  const row = record?.version === version ? record.row : undefined;
  const config = row?.instructionFields as Record<string, string> | undefined;
  return <Card className="card-pad stack">
    <div className="card-head"><h2>Instruction configuration</h2><Select label="Instruction version" options={["Draft", "Approved"]} value={version} onChange={value => { setVersion(value); setMessage(""); }} /></div>
    {record?.version !== version ? <Skeleton /> : record.error ? <p role="alert">{record.error}</p> : <form key={version + (row?.revision ?? 0)} className="stack" onSubmit={async event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const instructionFields = Object.fromEntries(instructionLabels.map(field => [field, String(values.get(field) ?? "").trim()]));
      const content = Object.entries(instructionFields).filter(([, value]) => value).map(([field, value]) => field + "\n" + value).join("\n\n");
      setBusy(true); setMessage("");
      try {
        const approved = version === "Approved" || event.nativeEvent instanceof SubmitEvent && (event.nativeEvent.submitter as HTMLButtonElement | null)?.value === "approve";
        const approval = approved ? "Approved" : "Draft";
        const name = "AI instructions · " + approval;
        const current = approved && version === "Draft" ? (await getCrm("knowledgeBase", new URLSearchParams({ q: name, filter: "category", value: instructionCategory }))).items.find(item => item.name === name) : row;
        const data = schemas.knowledgeBase.parse({ name, content, category: instructionCategory, approval, active: approved, instructionFields });
        const saved = await changeCrm("knowledgeBase", { action: "save", id: current?.id, revision: current?.revision, data });
        setRecord({ version: approval, row: saved }); setVersion(approval);
        setMessage(approved ? "Instructions approved." : "Draft saved.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "Instructions could not be saved."); }
      finally { setBusy(false); }
    }}>
      <div className="form-grid">{instructionLabels.map(field => <Field key={field} label={field}>{field === "Communication style" || field === "Sales objectives" || field === "Business restrictions" || field === "Escalation behavior"
        ? <textarea className="field" name={field} maxLength={1200} defaultValue={config?.[field]} />
        : <Input name={field} maxLength={1200} defaultValue={config?.[field]} />}</Field>)}</div>
      <div className="row wrap"><Button type="submit" variant="primary" disabled={busy}>{version === "Draft" ? "Save draft" : "Save approved revision"}</Button>
        {version === "Draft" && <Button type="submit" value="approve" disabled={busy}>Approve instructions</Button>}
        {row && <span className="muted">Revision {row.revision}</span>}</div>
    </form>}
    {message && <p role="status">{message}</p>}
  </Card>;
}
