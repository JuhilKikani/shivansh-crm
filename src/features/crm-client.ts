"use client";
import type { CrmRow, Resource } from "@/lib/crm/resources";
import type { Page } from "@/lib/firebase/repositories";

function api(url: string) {
  const [, , workspace] = window.location.pathname.split("/");
  const [path, rawQuery] = url.split("?", 2);
  const query = new URLSearchParams(rawQuery);
  query.set("workspace", workspace ?? "");
  return path + "?" + query;
}

async function json<T>(response: Response, signal?: AbortSignal): Promise<T> {
  let body;
  try { body = await response.json(); }
  catch (error) {
    signal?.throwIfAborted();
    if (response.ok) throw error;
    throw new Error("The CRM service returned an unreadable response.");
  }
  signal?.throwIfAborted();
  if (!response.ok) {
    const issues = Array.isArray(body.issues) ? body.issues.map((entry: { path: string; message: string }) => [entry.path, entry.message].filter(Boolean).join(" — ")).join(" · ") : "";
    const reference = typeof body.requestId === "string" && response.status >= 500 ? " Reference: " + body.requestId : "";
    throw new Error((issues || body.message || "The CRM request failed.") + reference);
  }
  return body;
}
export function getCrm<T = Page<CrmRow>>(resource: Resource | "connected-accounts" | "dashboard" | "follow-up-summary" | "catalogue-sharing" | "training-summary" | "dashboard-operations" | "team-workload", query = new URLSearchParams(), signal?: AbortSignal) {
  return fetch(api("/api/crm/" + resource + "?" + query.toString()), { cache: "no-store", signal }).then(response => json<T>(response, signal));
}
export function changeCrm<T = CrmRow>(resource: Resource, data: object) {
  return fetch(api("/api/crm/" + resource), {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  }).then(json<T>);
}
export function sendInstagramReply(data: object) {
  return fetch(api("/api/integrations/instagram/reply"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).then(json<{ message: string }>);
}
export function convertInstagramLead(kind: 'conversation' | 'comment', sourceId: string) {
  return fetch(api('/api/integrations/instagram/lead'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, sourceId }) }).then(json<CrmRow>);
}
export function uploadAsset(resource: Resource, entityId: string, file: File, progress: (value: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    xhr.open("POST", "/api/crm-files?" + new URLSearchParams({ resource, entityId, name: file.name }));
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        try { reject(new Error(JSON.parse(xhr.responseText).message || "Upload failed.")); }
        catch { reject(new Error("Upload failed.")); }
      }
    };
    xhr.onerror = () => reject(new Error("File could not be uploaded."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    xhr.send(file);
  });
}
export function removeAsset(id: string) {
  return fetch(api("/api/crm-files?" + new URLSearchParams({ id })), { method: "DELETE" }).then(json);
}
