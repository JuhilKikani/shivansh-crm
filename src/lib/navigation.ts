import {
  LayoutDashboard, MessagesSquare, Kanban, MessageCircle, Shirt, BookOpen, Users, Sparkles, Library,
  FlaskConical, Cpu, Workflow, UserRoundCog, ChartNoAxesCombined, Coins, Bell, Plug, ShieldCheck, Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type NavItem = { id: string; title: string; icon: LucideIcon; access?: "manager" | "admin" };

export const navigation: { title: string; items: NavItem[] }[] = [
  { title: "Workspace", items: [
    { id: "dashboard", title: "Dashboard", icon: LayoutDashboard },
    { id: "inbox", title: "Live Inbox", icon: MessagesSquare },
    { id: "leads", title: "Leads", icon: Kanban },
    { id: "followups", title: "Follow-ups", icon: Bell },
    { id: "comments", title: "Social Comments", icon: MessageCircle },
  ] },
  { title: "Business", items: [
    { id: "products", title: "Products", icon: Shirt },
    { id: "categories", title: "Product Categories", icon: Shirt, access: "admin" },
    { id: "catalogues", title: "Catalogues", icon: BookOpen },
    { id: "customers", title: "Customers", icon: Users },
  ] },
  { title: "Artificial intelligence", items: [
    { id: "training", title: "AI Training Studio", icon: Sparkles, access: "admin" },
    { id: "knowledge", title: "Knowledge Base", icon: Library },
    { id: "playground", title: "AI Playground", icon: FlaskConical, access: "admin" },
    { id: "ai-providers", title: "AI Providers", icon: Cpu, access: "admin" },
    { id: "automations", title: "Automations", icon: Workflow, access: "admin" },
  ] },
  { title: "Management", items: [
    { id: "team", title: "Sales Team", icon: UserRoundCog, access: "manager" },
    { id: "analytics", title: "Analytics", icon: ChartNoAxesCombined, access: "manager" },
    { id: "ai-usage", title: "AI Usage and Costs", icon: Coins, access: "admin" },
    { id: "notifications", title: "Notifications", icon: Bell },
  ] },
  { title: "System", items: [
    { id: "integrations", title: "Integrations", icon: Plug, access: "admin" },
    { id: "audit", title: "Audit Logs", icon: ShieldCheck, access: "admin" },
    { id: "settings", title: "Settings", icon: Settings, access: "admin" },
    { id: "company-profile", title: "Company Profile", icon: Settings, access: "admin" },
  ] },
];

export const navItems = navigation.flatMap(group => group.items);
