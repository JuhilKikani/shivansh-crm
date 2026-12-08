"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, type ComponentProps, type ReactNode } from "react";
import { workspacePath } from "@/lib/crm/company";

const Workspace = createContext("");

export function WorkspaceLinks({ workspace, children }: { workspace: string; children: ReactNode }) {
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  return <Workspace.Provider value={workspace}>{children}</Workspace.Provider>;
}

export function useWorkspaceHref() {
  const workspace = useContext(Workspace);
  return (href: string) => workspace ? workspacePath(workspace, href) : href;
}

export function WorkspaceLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const path = useWorkspaceHref();
  return <Link href={path(href)} {...props} />;
}

export function useWorkspaceApi() {
  const workspace = useContext(Workspace);
  return (url: string) => url + (url.includes("?") ? "&" : "?") + new URLSearchParams({ workspace });
}
