import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { DemoStore } from "@/features/demo-store";
import { demoMode, requireStaff } from "@/lib/firebase/session";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  if (!demoMode) return children;
  const staff = await requireStaff();
  return <Shell staff={staff}><DemoStore>{children}</DemoStore></Shell>;
}
