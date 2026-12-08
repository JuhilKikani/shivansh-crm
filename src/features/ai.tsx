"use client";

import { Bot, FlaskConical, KeyRound, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, Confirm, Field, Input, Modal, Select, Tabs } from "@/components/ui/primitives";
import { CrmEditor } from "./crm-editor";
import { knowledgeCategories, languages, schemas, type CrmRow } from "@/lib/crm/resources";
import { categories } from "@/lib/crm/domain";
import { changeCrm } from "./crm-client";
import { providerNames, type AiRoute, type Model, type Preview, type Provider } from "@/lib/integrations/contracts";
import { previewProviders } from "@/lib/integrations/mock";
import { trainingSections } from "./crm-training";
import { PageHead } from "./shared";

const tasks = ["Customer replies", "Comment replies", "Lead qualification", "Intent detection", "Conversation summaries", "Complex customer requirements", "Sales analytics", "Image and embroidery understanding"];
const initialRoute: AiRoute = { provider: "Unconfigured", model: "", thinking: "Provider default", tokens: "", temperature: "" };
type ProviderView = { present: boolean; enabled: boolean; models: Model[] };
const initialProviders: Record<Provider, ProviderView> = {
  OpenAI: { present: false, enabled: false, models: [] },
  "Anthropic Claude": { present: false, enabled: false, models: [] },
};

function RouteForm({ value, onChange, providers }: {
  value: AiRoute; onChange: (route: AiRoute) => void; providers: Record<Provider, ProviderView>;
}) {
  const models = value.provider === "Unconfigured" ? [] : providers[value.provider].models;
  const model = models.find(item => item.label === value.model);
  return <div className="form-grid">
    <Field label="Provider"><Select label="Provider" options={["Unconfigured", ...providerNames]} value={value.provider}
      onChange={provider => onChange({ ...initialRoute, provider: provider as AiRoute["provider"] })} /></Field>
    {!!models.length && <Field label="AI model"><Select label="AI model" options={models.map(item => item.label)} value={value.model}
      onChange={name => onChange({ ...value, model: name, thinking: "Provider default", temperature: "", tokens: "" })} /></Field>}
    {model && <>
      <Field label="Thinking level"><Select label="Thinking level" options={model.thinking} value={value.thinking} onChange={thinking => onChange({ ...value, thinking })} /></Field>
      <Field label="Maximum output tokens"><Input type="number" min={1} max={model.maxTokens} value={value.tokens} onChange={event => onChange({ ...value, tokens: event.target.value })} /></Field>
      {model.temperature && <Field label="Temperature"><Input type="number" min={0} max={2} step={.1} value={value.temperature} onChange={event => onChange({ ...value, temperature: event.target.value })} /></Field>}
    </>}
    {value.provider !== "Unconfigured" && !models.length && <p className="small muted">Load simulated models from the provider card to select a model.</p>}
  </div>;
}

export function AiProviders({ preferences }: { preferences?: CrmRow | null }) {
  const cloud = preferences !== undefined;
  const config = preferences?.providerPreview as { route: AiRoute; tasks: Record<string, AiRoute> } | undefined;
  const [saved, setSaved] = useState(preferences);
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState(() => config ? {
    OpenAI: { ...initialProviders.OpenAI, models: previewProviders.listModels("OpenAI") },
    "Anthropic Claude": { ...initialProviders["Anthropic Claude"], models: previewProviders.listModels("Anthropic Claude") },
  } : initialProviders);
  const [credential, setCredential] = useState<Provider | null>(null);
  const [remove, setRemove] = useState<Provider | null>(null);
  const [route, setRoute] = useState(config?.route ?? initialRoute);
  const [primary, setPrimary] = useState<AiRoute["provider"]>((preferences?.provider as AiRoute["provider"]) ?? "Unconfigured");
  const [fallback, setFallback] = useState<AiRoute["provider"]>((preferences?.fallback as AiRoute["provider"]) ?? "Unconfigured");
  const [fallbackEnabled, setFallbackEnabled] = useState(preferences?.fallbackEnabled === true);
  const [task, setTask] = useState(tasks[0]);
  const [taskRoutes, setTaskRoutes] = useState<Record<string, AiRoute>>(config?.tasks ?? {});
  const [limits, setLimits] = useState({ daily: String(preferences?.daily ?? ""), monthly: String(preferences?.monthly ?? "") });
  const taskRoute = taskRoutes[task];
  function patch(provider: Provider, change: Partial<ProviderView>) {
    setProviders(current => ({ ...current, [provider]: { ...current[provider], ...change } }));
  }
  async function save() {
    if (fallbackEnabled && (fallback === "Unconfigured" || fallback === primary || primary === "Unconfigured")) {
      toast.error("Choose different configured primary and fallback providers."); return;
    }
    if (!cloud) { toast.success("Configuration kept for this session."); return; }
    setBusy(true);
    try {
      const current = Object.fromEntries(Object.keys(schemas.settings.shape).filter(key => saved?.[key] !== undefined).map(key => [key, saved?.[key]]));
      const data = schemas.settings.parse({ ...current, provider: primary, fallback, fallbackEnabled, daily: limits.daily ? Number(limits.daily) : undefined, monthly: limits.monthly ? Number(limits.monthly) : undefined, providerPreview: { route, tasks: taskRoutes } });
      const updated = await changeCrm("settings", { action: "save", id: saved?.id, revision: saved?.revision, data });
      setSaved(updated); toast.success("Provider preferences saved.");
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Preferences could not be saved."); }
    finally { setBusy(false); }
  }
  return <>
    <PageHead title="AI Providers" description="Configure model and routing preferences with sample capabilities. Live connections are pending."><Badge tone="violet">{cloud ? "Configuration preview" : "Simulated settings"}</Badge></PageHead>
    <div className="settings-grid">{providerNames.map(provider => {
      const state = providers[provider];
      return <Card className="card-pad stack" key={provider}>
        <div className="card-head"><div className="row"><Bot size={20} /><h2>{provider}</h2></div><Badge tone={state.present ? "violet" : "neutral"}>{state.present ? "Demo credential" : "Not Configured"}</Badge></div>
        <p className="muted">Connection status: no live connection.</p>
        <div className="row wrap">
          <Button onClick={() => setCredential(provider)}><KeyRound size={15} />{state.present ? "Replace API key" : "Add API key"}</Button>
          {state.present && <Button onClick={() => setRemove(provider)}>Remove API key</Button>}
          <Button onClick={() => toast.info(previewProviders.checkConnection().message)}>Test connection</Button>
          <Button onClick={() => { patch(provider, { models: previewProviders.listModels(provider) }); toast.success("Sample models loaded."); }}><RefreshCw size={14} /> Refresh models</Button>
        </div>
        <label className="row"><input type="checkbox" checked={state.enabled} onChange={event => patch(provider, { enabled: event.target.checked })} /> Preview enabled state</label>
        {state.models.length > 0 && <div className="row wrap">{state.models.map(model => <Badge key={model.id}>{model.label}</Badge>)}</div>}
      </Card>;
    })}</div>
    <div className="settings-grid">
      <Card className="card-pad stack"><h2>Global model configuration</h2>
        <form className="stack" onSubmit={event => {
          event.preventDefault();
          void save();
        }}>
          <RouteForm value={route} onChange={setRoute} providers={providers} />
          <div className="form-grid">
            <Field label="Primary provider"><Select label="Primary provider" options={["Unconfigured", ...providerNames]} value={primary} onChange={value => setPrimary(value as AiRoute["provider"])} /></Field>
            <Field label="Fallback provider"><Select label="Fallback provider" options={["Unconfigured", ...providerNames]} value={fallback} onChange={value => setFallback(value as AiRoute["provider"])} /></Field>
            <Field label="Daily spending limit (USD)"><Input type="number" min={0} step={.01} value={limits.daily} onChange={event => setLimits({ ...limits, daily: event.target.value })} /></Field>
            <Field label="Monthly spending limit (USD)"><Input type="number" min={0} step={.01} value={limits.monthly} onChange={event => setLimits({ ...limits, monthly: event.target.value })} /></Field>
          </div>
          <label className="row"><input type="checkbox" checked={fallbackEnabled} onChange={event => setFallbackEnabled(event.target.checked)} /> Automatic fallback</label>
          <Button type="submit" variant="primary" disabled={busy}>{cloud ? "Save provider preferences" : "Apply demo settings"}</Button>
        </form>
      </Card>
      <Card className="card-pad stack"><h2>Task-specific configuration</h2><Select label="AI task" options={tasks} value={task} onChange={setTask} />
        <label className="row"><input type="checkbox" checked={Boolean(taskRoute)} onChange={event => {
          const updated = { ...taskRoutes };
          if (event.target.checked) updated[task] = { ...route };
          else delete updated[task];
          setTaskRoutes(updated);
        }} /> Override global model for this task</label>
        {taskRoute ? <form className="stack" onSubmit={event => { event.preventDefault(); void save(); }}>
          <RouteForm value={taskRoute} onChange={value => setTaskRoutes({ ...taskRoutes, [task]: value })} providers={providers} />
          <Button type="submit" disabled={busy}>{cloud ? "Save task override" : "Apply demo override"}</Button>
        </form> : <p className="muted">This task inherits the global configuration.</p>}
      </Card>
    </div>
    <Modal open={credential !== null} onOpenChange={open => { if (!open) setCredential(null); }} title={cloud ? "Credential setup pending" : "Simulate a credential change"} description={cloud ? "A future connection workflow will accept credentials securely." : "Use the sample credential marker to preview the workflow. The demo never accepts real API keys."}>
      <div className="actions"><Button onClick={() => setCredential(null)}>Cancel</Button>
        {!cloud && <Button variant="primary" onClick={() => {
          if (credential) patch(credential, { present: true });
          setCredential(null); toast.info("Demo marker set. Connection remains offline.");
        }}>Use demo credential</Button>}</div>
    </Modal>
    <Confirm open={remove !== null} onOpenChange={open => { if (!open) setRemove(null); }} title="Remove demo credential?" description="This clears the local marker and disables the simulated provider." action="Remove marker"
      onConfirm={() => { if (remove) patch(remove, { present: false, enabled: false }); }} />
  </>;
}

export function Playground() {
  const [message, setMessage] = useState("");
  const [results, setResults] = useState<Preview[]>([]);
  const [language, setLanguage] = useState<string>(languages[4]);
  const [product, setProduct] = useState<string>("No product context");
  const [context, setContext] = useState("");
  const [route, setRoute] = useState(initialRoute);
  const sample = Object.fromEntries(providerNames.map(provider => [provider, { present: false, enabled: false, models: previewProviders.listModels(provider) }])) as Record<Provider, ProviderView>;
  return <>
    <PageHead title="AI Playground" description="Compare two scripted responses from the same sample enquiry."><Badge tone="violet">Simulated comparison</Badge></PageHead>
    <Card className="card-pad"><form className="stack" onSubmit={event => {
      event.preventDefault(); if (message.trim()) setResults(providerNames.map(provider => previewProviders.preview(provider, message)));
    }}>
      <Field label="Sample customer message"><textarea className="field" maxLength={1500} required placeholder="Try a Gujarati, Hindi or English enquiry…" value={message} onChange={event => setMessage(event.target.value)} /></Field>
      <Field label="Conversation context"><textarea className="field" maxLength={2000} value={context} onChange={event => setContext(event.target.value)} /></Field>
      <div className="form-grid"><Select label="Sample language" options={languages} value={language} onChange={setLanguage} /><Select label="Product context" options={["No product context", ...categories]} value={product} onChange={setProduct} /></div>
      <RouteForm value={route} onChange={setRoute} providers={sample} />
      <p className="muted small">The comparison uses scripted outputs. The context and model controls preview inputs for a future live run.</p>
      <Button type="submit" variant="primary" disabled={!message.trim()}><FlaskConical size={16} /> Compare demo responses</Button>
    </form></Card>
    <div className="settings-grid">{providerNames.map((provider, index) => {
      const result = results[index];
      return <Card className="card-pad stack" key={provider}><div className="card-head"><h2>{provider}</h2><Badge>Demo</Badge></div>
        {result ? <><p>{result.text}</p><p className="muted">{result.qualified ? "Sample lead extraction: qualification signal" : "Further details needed"} · Suggested catalogue: {result.catalogue}</p><div className="row wrap"><Badge>{result.tokens} simulated tokens</Badge><Badge>{result.latency} ms simulated</Badge><Badge>USD {result.estimatedCost.toFixed(4)} estimate</Badge></div></> : <p className="muted">Run a comparison to see a scripted result.</p>}
      </Card>;
    })}</div>
  </>;
}

const sections = [...trainingSections, "Business profile", "Gujarati examples", "Hindi examples", "English examples", "Product knowledge", "Business policies", "Sales handover rules", "Approved AI responses"];
export function Training({ knowledge = false }: { knowledge?: boolean }) {
  const [records, setRecords] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [examples, setExamples] = useState<CrmRow[]>([]);
  const [editor, setEditor] = useState<{ row?: CrmRow }>();
  const [language, setLanguage] = useState<string>("English");
  const [versions, setVersions] = useState<CrmRow[]>([]);
  const [tab, setTab] = useState(knowledge ? knowledgeCategories[0] : "Overview");
  const items = knowledge ? ["FAQs", "Product knowledge", "Business policies", ...knowledgeCategories.filter(item => item !== "Product knowledge")] : sections;
  return <>
    <PageHead title={knowledge ? "Knowledge Base" : "AI Training Studio"} description="Prepare approved business guidance and sample conversations."><Badge tone="violet">Local drafts</Badge></PageHead>
    {knowledge && <div className="toolbar"><Select label="Knowledge category" options={knowledgeCategories} value={tab} onChange={setTab} /></div>}
    <Card className="card-pad"><Tabs.Root value={tab} onValueChange={setTab}>
      <Tabs.List className="tabs training-tabs" aria-label="Training sections">{items.map(item => <Tabs.Trigger className="tab" key={item} value={item}>{item}</Tabs.Trigger>)}</Tabs.List>
      {items.map(item => <Tabs.Content className="training-content" key={item} value={item}>
        {item === "Overview" ? <div className="metric-grid">{["Total", "Approved", "Draft", "Rejected"].map(status => <Card className="metric" key={status}><span>{status} examples</span><strong>{status === "Total" ? examples.length : examples.filter(row => row.approval === status).length}</strong></Card>)}</div>
          : ["Conversation Examples", "Language Training", "Response Feedback"].includes(item) ? <div className="stack">
            <div className="row wrap">{item === "Language Training" && <Select label="Training language" value={language} options={languages} onChange={setLanguage} />}<Button variant="primary" onClick={() => setEditor({})}>Add Training Example</Button></div>
            {examples.filter(row => item !== "Language Training" || row.language === language).map(row => <div className="row wrap" key={row.id}><Button onClick={() => setEditor({ row })}>{String(row.name)}</Button><Badge>{String(row.approval)}</Badge></div>)}
            {!examples.length && <p className="muted">No conversation examples yet.</p>}
          </div> : item === "Training History" ? <><h2>Training history</h2>{history.length || versions.length ? <ul className="timeline">{versions.map(entry => <li key={entry.id + ":" + entry.revision}>{String(entry.name)} · Revision {entry.revision} · {String(entry.approval)} · {String(entry.updatedAt)}</li>)}{history.map((entry, index) => <li key={index}>{entry}</li>)}</ul> : <p className="muted">No local drafts have been saved.</p>}</>
          : <form className="stack" onSubmit={event => { event.preventDefault(); setHistory(current => ["Demo draft saved · " + item, ...current]); toast.success("Local draft recorded."); }}>
            <Field label={item}><textarea className="field" maxLength={3000} placeholder="Add approved guidance or examples…" value={records[item] ?? ""} onChange={event => setRecords({ ...records, [item]: event.target.value })} /></Field>
            <Button type="submit" variant="primary" disabled={!records[item]?.trim()}><Sparkles size={15} /> Save local draft</Button>
          </form>}
      </Tabs.Content>)}
    </Tabs.Root></Card>
    {editor && <CrmEditor resource="trainingExamples" original={editor.row} defaults={{ language }} options={{}} zone="Asia/Kolkata" onClose={() => setEditor(undefined)} onSaved={() => setEditor(undefined)} persist={(data, original) => {
      const row = { ...data, id: original?.id ?? crypto.randomUUID(), revision: (original?.revision ?? 0) + 1, updatedAt: new Date().toISOString() };
      setExamples(current => [row, ...current.filter(item => item.id !== row.id)]);
      setVersions(current => [row, ...current]);
    }} />}
  </>;
}
