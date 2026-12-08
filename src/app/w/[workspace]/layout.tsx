import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { WorkspaceLinks } from "@/components/workspace-links";
import { adminContext } from "@/lib/firebase/admin";
import { requireWorkspace, sessionCompanies } from "@/lib/firebase/session";

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const [{ staff, summary }, companies] = await Promise.all([requireWorkspace(workspace), sessionCompanies()]);
  return <WorkspaceLinks key={workspace} workspace={workspace}>
    <Shell staff={staff} company={summary} companies={companies} emulator={adminContext().emulator}>{children}</Shell>
  </WorkspaceLinks>;
}
