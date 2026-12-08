"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Bot, CalendarDays, CircleDollarSign, Flame, Inbox, Instagram, PackageCheck, Sparkles, Target, UserPlus, UserRoundCheck, Users } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Card, Select } from "@/components/ui/primitives";
import { Avatar, PageHead } from "./shared";

const metrics = [
  { name: "Instagram enquiries", values: ["248", "914"], change: "+18.4%", icon: Instagram, tone: "violet" },
  { name: "Unread messages", values: ["19", "64"], change: "Needs attention", icon: Inbox, tone: "blue" },
  { name: "AI-handled conversations", values: ["142", "511"], change: "+12.2%", icon: Bot, tone: "violet" },
  { name: "New leads", values: ["68", "226"], change: "+9.6%", icon: UserPlus, tone: "blue" },
  { name: "Qualified leads", values: ["36", "119"], change: "+8.1%", icon: UserRoundCheck, tone: "green" },
  { name: "Hot leads", values: ["12", "38"], change: "3 need follow-up", icon: Flame, tone: "amber" },
  { name: "Pending handovers", values: ["7", "23"], change: "Awaiting team", icon: Users, tone: "amber" },
  { name: "Confirmed orders", values: ["14", "53"], change: "+16.7%", icon: PackageCheck, tone: "green" },
  { name: "Lead conversion", values: ["20.6%", "23.5%"], change: "+2.3 pp", icon: Target, tone: "violet" },
  { name: "Estimated AI cost", values: ["$8.42", "$30.86"], change: "Sample estimate", icon: CircleDollarSign, tone: "blue" },
] as const;

const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekData = [19, 27, 25, 40, 36, 51, 50];
const aiWeek = [10, 14, 14, 21, 18, 31, 34];
const monthData = [151, 184, 232, 347];
const aiMonth = [79, 100, 128, 204];
const funnel = [
  { label: "Enquiries", values: [248, 914], color: "#634bdf" }, { label: "New leads", values: [68, 226], color: "#8067e8" },
  { label: "Qualified", values: [36, 119], color: "#a18cef" }, { label: "Quoted", values: [23, 75], color: "#b5a5f3" },
  { label: "Confirmed", values: [14, 53], color: "#c8baf8" },
];
const sampleSeries = [
  { title: "Product demand", labels: ["Oversize tees", "Polo tees", "Hoodies", "Embroidery"], values: [[34, 20, 15, 12], [121, 73, 50, 41]] },
  { title: "Lead sources", labels: ["Instagram DM", "Reel comment", "Post comment"], values: [[44, 17, 7], [139, 59, 28]] },
  { title: "Weekly order performance", labels: ["Week 1", "Week 2", "Week 3", "Week 4"], values: [[8, 10, 12, 14], [10, 12, 17, 14]] },
];
const tooltipStyle = { backgroundColor: "var(--panel)", borderColor: "var(--line)", borderRadius: 8, color: "var(--ink)" };

function Section({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return <Card className="card-pad"><div className="card-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</Card>;
}
function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="section-link">{children}<ArrowRight size={14} /></Link>;
}
function List({ rows }: { rows: string[][] }) {
  return <ul className="dashboard-list">{rows.map(([name, subtitle, time], i) => <li key={name}><Avatar name={name} variant={i % 2 ? "blue" : undefined} /><div><strong>{name}</strong><small>{subtitle}</small></div><span>{time}</span></li>)}</ul>;
}
function ChartSummary({ title, data }: { title: string; data: { name: string; value: number }[] }) {
  return <details className="chart-summary"><summary>{title} data</summary><dl>{data.map(row => <div key={row.name}><dt>{row.name}</dt><dd>{row.value}</dd></div>)}</dl></details>;
}

export function Dashboard({ analytics = false }: { analytics?: boolean }) {
  const [range, setRange] = useState("Last 7 days");
  const idx = range === "Last 7 days" ? 0 : 1;
  const data = (idx ? monthData : weekData).map((value, index) => ({
    name: idx ? "Week " + (index + 1) : dayLabels[index], value, ai: (idx ? aiMonth : aiWeek)[index],
  }));
  const split = [{ name: "AI", value: idx ? 511 : 142 }, { name: "Human", value: idx ? 403 : 106 }];
  return <>
    <PageHead title={analytics ? "Analytics" : "Sales overview"} description="Sample conversations, lead pipeline and orders.">
      <div className="row wrap"><Badge tone="violet">Sample metrics</Badge><CalendarDays size={16} className="muted" /><Select label="Date range" value={range} onChange={setRange} options={["Last 7 days", "Last 30 days"]} /></div>
    </PageHead>
    <div className="metric-grid">{metrics.map(({ name, values, change, icon: Icon, tone }) => <Card className="metric" key={name}>
      <div className="metric-head"><span className={`metric-icon badge-${tone}`}><Icon size={16} /></span><span>{name}</span></div>
      <strong>{values[idx]}</strong><small>{change.startsWith("+") && <ArrowUpRight size={12} />} {change}</small>
    </Card>)}</div>
    <div className="dashboard-grid overview-charts">
      <Section title="Instagram enquiries" subtitle="Incoming enquiries and AI-handled conversations" action={<Badge tone="violet"><Activity size={12} /> Activity</Badge>}>
        <div className="chart-area"><ResponsiveContainer width="100%" height="100%" minWidth={1}><AreaChart data={data} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
          <defs><linearGradient id="enquiry-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8067eb" stopOpacity={.3} /><stop offset="100%" stopColor="#8067eb" stopOpacity={.02} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" /><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} /><YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="value" name="Enquiries" stroke="#7259e4" strokeWidth={2.6} fill="url(#enquiry-area)" isAnimationActive={false} />
          <Area type="monotone" dataKey="ai" name="AI-handled" stroke="#2aa6a0" strokeWidth={2} strokeDasharray="4 4" fill="none" isAnimationActive={false} />
        </AreaChart></ResponsiveContainer></div>
        <div className="chart-key"><span><i /> Enquiries</span><span><i /> AI-handled</span></div>
        <ChartSummary title="Enquiries" data={data.map(point => ({ name: point.name + " · enquiries", value: point.value })).concat(data.map(point => ({ name: point.name + " · AI-handled", value: point.ai })))} />
      </Section>
      <Section title="Lead conversion funnel" subtitle="Enquiry to confirmed order" action={<SectionLink href="/leads">Pipeline</SectionLink>}>
        <div className="funnel">{funnel.map(row => <div key={row.label}><div className="funnel-label"><span>{row.label}</span><strong>{row.values[idx]}</strong></div><div className="funnel-track"><i style={{ width: Math.max(7, row.values[idx] / funnel[0].values[idx] * 100) + "%", background: row.color }} /></div></div>)}</div>
      </Section>
      <Section title="AI vs. human conversations" subtitle="Share of handled conversations">
        <div className="donut"><ResponsiveContainer width="100%" height="100%" minWidth={1}><PieChart><Pie data={split} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="78%" paddingAngle={5} stroke="none" isAnimationActive={false}><Cell fill="#785de7" /><Cell fill="#38ad9d" /></Pie><Tooltip contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer></div>
        <ChartSummary title="Conversation mode" data={split} />
      </Section>
      <Section title="Recent conversations" subtitle="Sample messages from the inbox" action={<SectionLink href="/inbox">View inbox</SectionLink>}>
        <List rows={[["Aarav Shah", "Oversize tees · New enquiry", "8 min"], ["Diya Patel", "Custom embroidery · 2 unread", "24 min"], ["Rohan Mehta", "Hoodies · Human follow-up", "1 hr"]]} />
      </Section>
    </div>
    <div className="dashboard-grid lower-charts">{sampleSeries.map(series => {
      const values = series.labels.map((name, i) => ({ name, value: series.values[idx][i] }));
      return <Section title={series.title} key={series.title}><div className="bar-chart"><ResponsiveContainer width="100%" height="100%" minWidth={1}><BarChart data={values}><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" /><XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fill: "var(--muted)", fontSize: 10 }} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="value" name="Count" fill="#8067e8" radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div><ChartSummary title={series.title} data={values} /></Section>;
    })}</div>
    <div className="dashboard-grid lower-charts">
      <Section title="Recent qualified leads" action={<SectionLink href="/leads">View leads</SectionLink>}><List rows={[["Diya Patel", "Embroidery · Hot priority", "Today"], ["Zoya Khan", "Polo tees · Warm priority", "Today"]]} /></Section>
      <Section title="Sales team activity"><List rows={[["Mira Desai", "Moved an enquiry to Qualified", "27 min"], ["Dev Patel", "Added requirements to a lead", "49 min"]]} /></Section>
      <Section title="Pending follow-ups"><List rows={[["Rohan Mehta", "Confirm design attachment", "Today"], ["Zoya Khan", "Review quantity with customer", "Tomorrow"]]} /></Section>
      <Section title="System notifications" action={<SectionLink href="/notifications">View all</SectionLink>}><div className="status-row"><Bell size={16} /> Sample follow-up reminder <Badge>Demo</Badge></div></Section>
      <Section title="Integration health"><div className="status-row"><Instagram size={16} /> Instagram <Badge tone="amber">Not connected</Badge></div></Section>
      <Section title="AI provider status"><div className="status-row"><Sparkles size={16} /> OpenAI, Anthropic Claude <Badge>Not configured</Badge></div></Section>
    </div>
    <p className="small muted dashboard-disclaimer"><ArrowDownRight size={13} /> All figures on this dashboard are synthetic.</p>
  </>;
}
