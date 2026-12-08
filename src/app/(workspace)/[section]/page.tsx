import { notFound, redirect } from "next/navigation";
import { WorkspacePage, type SectionQuery } from "@/features/workspace-page";
import { workspacePath } from "@/lib/crm/company";
import { demoMode, preferredWorkspace } from "@/lib/firebase/session";
import { navItems } from "@/lib/navigation";

export default async function LegacyPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<SectionQuery> }) {
  const { section } = await params;
  if (!navItems.some(item => item.id === section)) notFound();
  if (demoMode) return <WorkspacePage section={section} searchParams={searchParams} />;
  const preferred = await preferredWorkspace();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === "string") query.set(key, value);
  redirect(workspacePath(preferred.id, "/" + (preferred.archived ? "companies" : section)) + (query.size ? "?" + query : ""));
}
