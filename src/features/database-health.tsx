"use client";
import { useWorkspaceApi } from "@/components/workspace-links";
import { useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import type { Staff } from "@/lib/auth-policy";

export function DatabaseHealth({ staff, projectId, emulator, storage }: { staff: Staff; projectId?: string; emulator?: boolean; storage?: boolean }) {
  const api = useWorkspaceApi();
  const [state, setState] = useState(staff.demo ? "Temporary data" : "Ready to test");
  const [pending, setPending] = useState(false);
  async function test() {
    setPending(true);
    try {
      const result = await fetch(api("/api/database-health"), { cache: "no-store" });
      setState(result.ok ? "Connected" : result.status === 401 ? "Session expired" : "Unavailable");
    } catch { setState("Unavailable"); }
    finally { setPending(false); }
  }
  return <Card className="card-pad stack">
    <h2>Database and Storage</h2>
    <dl className="detail-list form-grid">
      {[
        ["Environment", staff.demo ? "Demo Mode — Temporary Data" : emulator ? "Firebase Emulator — Local Database" : "Firebase Cloud — Persistent Data"],
        ["Firebase project ID", projectId ?? "—"], ["Workspace ID", staff.workspace],
        ["Authentication", staff.demo ? "Local demo" : "Authenticated"], ["Firestore connectivity", state],
        ["Current user", staff.name], ["Workspace role", staff.role.replaceAll("_", " ")],
        ["Storage", storage ? "Enabled by configuration" : "Disabled by configuration"], ["Catalogue storage method", "External links"],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd aria-live={label === "Firestore connectivity" ? "polite" : undefined}>{value}</dd></div>)}
    </dl>
    {!staff.demo && <Button onClick={() => void test()} disabled={pending}>{pending ? "Testing…" : "Test Connection"}</Button>}
  </Card>;
}
