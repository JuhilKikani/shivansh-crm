"use client";
import { useEffect, useState } from "react";
import { WorkspaceLink as Link } from "@/components/workspace-links";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Card, Empty, Select, Skeleton } from "@/components/ui/primitives";
import { startCrmRead } from "@/lib/crm/read-request";
import { getCrm } from "./crm-client";
import type { CrmRow } from "@/lib/crm/resources";
import { formatDate } from "./crm-fields";
import { crmName } from "./crm-relations";
import { PageHead } from "./shared";

type Stats = { totals: Record<string, number>; breakdowns: Record<string, { name: string; value: number }[]> };
const metrics = { customers: "Total customers", leads: "Total leads", periodLeads: "Leads in range", newLeads: "New enquiries", qualified: "Qualified leads", hot: "Hot leads", orders: "Confirmed orders", pending: "Pending follow-ups", overdue: "Overdue follow-ups", unread: "Unread notifications" };
type Count = { name: string; value: number };
type Operations = { queues: Record<string, CrmRow[]>; trends: Record<string, Count[]>; sourceLimitExceeded: boolean };
const paths: Record<string, string> = { "Recent conversations": "inbox", "Recent qualified leads": "leads", "Upcoming follow-ups": "followups", "Overdue follow-ups": "followups", "Sales team activity": "leads", "Recent notifications": "notifications" };

function DashboardChart({ title, items, description }: { title: string; items: Count[]; description?: string }) {
  return <Card className="card-pad stack"><h2>{title}</h2>{description && <p className="muted small">{description}</p>}
    {items.some(item => item.value) && <div className="chart-area" aria-hidden="true"><ResponsiveContainer width="100%" height="100%"><BarChart data={items}><XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted)" }} minTickGap={12} tickFormatter={(label: string) => /^\d{4}-\d{2}-\d{2}$/.test(label) ? label.slice(5) : label.length > 13 ? label.slice(0, 12) + "…" : label} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" fill="#8067e8" isAnimationActive={false} /></BarChart></ResponsiveContainer></div>}
    {items.some(item => item.value) ? <details className="chart-summary"><summary>View values</summary><dl>{items.map(item => <div key={item.name}><dt>{item.name}</dt><dd>{item.value}</dd></div>)}</dl></details> : <p className="muted">No matching leads in this date range.</p>}
  </Card>;
}

export function CrmDashboard({ title, zone }: { title: string; zone: string }) {
  const [period, setPeriod] = useState("Last 30 days");
  const [state, setState] = useState<{ stats?: Stats; error?: string }>({});
  const [operations, setOperations] = useState<{ data?: Operations; error?: string }>({});
  useEffect(() => {
    return startCrmRead(async signal => {
      const stats = await getCrm<Stats>("dashboard", new URLSearchParams({ days: period.split(" ")[1] }), signal);
      if (!signal.aborted) setState({ stats });
    }, error => setState({ error: error instanceof Error ? error.message : "Dashboard unavailable." }));
  }, [period]);
  useEffect(() => startCrmRead(async signal => {
    const data = await getCrm<Operations>("dashboard-operations", new URLSearchParams({ days: period.split(" ")[1] }), signal);
    if (!signal.aborted) setOperations({ data });
  }, error => setOperations({ error: error instanceof Error ? error.message : "Operational summary unavailable." })), [period]);
  const totals = state.stats?.totals;
  return <>
    <PageHead title={title} description="Sales pipeline, customer activity and follow-up priorities"><Select label="Date range" value={period} options={["Last 7 days", "Last 30 days", "Last 90 days"]} onChange={value => { if (value !== period) { setState({}); setOperations({}); setPeriod(value); } }} /></PageHead>
    {state.error && <Card><Empty title="Dashboard unavailable" description={state.error} error /></Card>}
    {!state.error && !totals && <Skeleton />}
    {totals && <div className="metric-grid">
      {Object.entries(metrics).map(([key, label]) => <Card key={key} className="metric"><span className="muted">{label}</span><strong>{totals[key] ?? 0}</strong></Card>)}
      <Card className="metric"><span>Lead conversion</span><strong>{totals.periodLeads ? (totals.orders / totals.periodLeads * 100).toFixed(1) + "%" : "—"}</strong><small>Confirmed orders in the selected lead cohort</small></Card>
      {Object.entries({ "Instagram enquiries": "Not Connected", "Unread Instagram conversations": "Not Connected", "Pending human handovers": "Unavailable", "AI usage cost": "Not Connected" }).map(([label, status]) => <Card className="metric" key={label}><span>{label}</span><Badge>{status}</Badge></Card>)}
    </div>}
    {state.stats && totals && <div className="dashboard-grid lower-charts">
      <DashboardChart title="Lead conversion funnel" description="Current outcomes in the selected lead cohort" items={[{ name: "Leads in range", value: totals.periodLeads }, { name: "Currently qualified", value: totals.qualified }, { name: "Confirmed orders", value: totals.orders }]} />
      {Object.entries(state.stats.breakdowns).map(([label, items]) => <DashboardChart key={label} title={label} items={items} />)}
    </div>}
    {operations.error && <p className="form-error" role="alert">{operations.error}</p>}
    {!operations.error && !operations.data && <Skeleton />}
    {operations.data && <>
      <div className="dashboard-grid lower-charts">{Object.entries(operations.data.trends).map(([label, items]) => label === "Lead sources" && operations.data?.sourceLimitExceeded
        ? <Card className="card-pad stack" key={label}><h2>{label}</h2><p className="muted">Choose a shorter range to report source distribution for up to 500 leads.</p></Card>
        : <DashboardChart key={label} title={label} items={items} description={label === "Lead sources" ? undefined : "Rolling UTC reporting windows"} />)}</div>
      <div className="dashboard-grid lower-charts">{Object.entries(operations.data.queues).map(([label, items]) => <Card key={label} className="card-pad stack"><div className="card-head"><h2>{label}</h2><Link href={"/" + paths[label]} className="table-link">View all</Link></div>
        {items.length ? <ul className="stack">{items.map(row => <li key={row.id}><Link href={"/" + paths[label] + "?id=" + row.id} className="table-link">{crmName(row)}</Link>{typeof (row.dueAt ?? row.createdAt) === "string" && <small className="muted block">{formatDate(String(row.dueAt ?? row.createdAt), zone)}</small>}</li>)}</ul> : <p className="muted">Nothing to review yet.</p>}</Card>)}
        <Card className="card-pad stack"><h2>Integration health</h2><Link href="/settings" className="table-link">Firestore settings</Link><p>Instagram <Badge>Not Connected</Badge></p></Card>
        <Card className="card-pad stack"><h2>AI provider status</h2><p>OpenAI <Badge>Not Connected</Badge></p><p>Anthropic Claude <Badge>Not Connected</Badge></p></Card>
      </div>
    </>}
  </>;
}
