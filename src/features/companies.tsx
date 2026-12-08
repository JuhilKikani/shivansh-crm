"use client";

import { useState, type FormEvent } from "react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { companyProfile, workspacePath, type CompanyProfile, type CompanySummary } from "@/lib/crm/company";
import { PageHead } from "@/features/shared";

const profileLabels: Record<keyof CompanyProfile, string> = {
  name: "Company name", slug: "Company slug", logoUrl: "Logo URL", description: "Business description",
  businessType: "Business type", productCategories: "Product categories", serviceCategories: "Service categories",
  email: "Business email", phone: "Business phone", whatsapp: "WhatsApp number", website: "Website URL",
  address: "Address", languages: "Preferred customer languages", country: "Country", currency: "Currency",
  timezone: "Time zone", workingHours: "Working hours", accent: "Brand accent color",
};
type Command = { action: "create"; profile: CompanyProfile } | { action: "profile"; profile: CompanyProfile; revision: number }
  | { action: "status"; status: "active" | "archived"; revision: number };
type ManagedCompany = CompanySummary & { role: string; revision: number };

function useCompanyCommand() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(workspace: string, command: Command) {
    if (busy) return null;
    setError(""); setBusy(true);
    try {
      const response = await fetch("/api/companies?" + new URLSearchParams({ workspace }), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command),
      });
      const reply = await response.json();
      if (!response.ok) throw new Error(reply.message);
      return reply as { id: string };
    } catch (error) {
      setError(error instanceof Error ? error.message : "Company update failed.");
      return null;
    } finally { setBusy(false); }
  }
  return { send, busy, error };
}

function ProfileFields({ profile, onSave, busy }: { profile: CompanyProfile; onSave: (profile: CompanyProfile) => void; busy: boolean }) {
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const data = Object.fromEntries(Object.keys(profileLabels).map(key => {
      const value = String(values.get(key) ?? "").trim();
      return [key, Array.isArray(profile[key as keyof CompanyProfile]) ? value.split(",").map(item => item.trim()).filter(Boolean) : value];
    }));
    const parsed = companyProfile.safeParse(data);
    if (!parsed.success) {
      const invalid = parsed.error.issues.map(issue => profileLabels[issue.path[0] as keyof CompanyProfile]).filter(Boolean);
      setError("Check " + (invalid.join(", ") || "the company profile") + ".");
      return;
    }
    setError("");
    onSave(parsed.data);
  }
  return <form onSubmit={submit} className="stack">
    <div className="form-grid">{(Object.keys(profileLabels) as (keyof CompanyProfile)[]).map(key => {
      const value = profile[key];
      const label = profileLabels[key];
      return <label key={key} className="form-field"><span>{label}</span>
        {key === "description" ? <textarea className="field" name={key} defaultValue={String(value)} maxLength={3000} />
          : <Input name={key} defaultValue={Array.isArray(value) ? value.join(", ") : value}
            type={key === "accent" ? "color" : key === "email" ? "email" : key === "logoUrl" || key === "website" ? "url" : "text"}
            placeholder={Array.isArray(value) ? "Separate with commas" : undefined} required={["name", "slug", "currency", "timezone"].includes(key)} />}
      </label>;
    })}</div>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving..." : "Save company profile"}</Button>
  </form>;
}

export function CompanyProfilePage({ profile, workspace, revision, demo = false }: { profile: CompanyProfile; workspace: string; revision: number; demo?: boolean }) {
  const { send, busy, error } = useCompanyCommand();
  const [demoSaved, setDemoSaved] = useState(false);
  return <div className="stack"><PageHead title="Company Profile" description="Business details and branding for this workspace." />
    <Card className="card-pad stack"><div className="row"><Badge>Active</Badge>{demo && <Badge>Demo</Badge>}</div>
      <ProfileFields profile={profile} busy={busy} onSave={async value => {
        if (demo) { setDemoSaved(true); return; }
        if (await send(workspace, { action: "profile", profile: value, revision })) window.location.reload();
      }} />
      {demoSaved && <p role="status">Profile updated for this preview.</p>}
      {error && <p role="alert">{error}</p>}
    </Card></div>;
}

export function ManageCompanies({ companies, active }: { companies: ManagedCompany[]; active: string }) {
  const { send, busy, error } = useCompanyCommand();
  const [create, setCreate] = useState(false);
  const current = companies.find(item => item.id === active && item.owner && !item.archived);
  return <div className="stack"><PageHead title="Manage Companies" description="Manage company access, profiles and status." />
    <div className="settings-grid">{companies.map(company => <Card className="card-pad stack" key={company.id}>
      <h2>{company.name}</h2><div className="row"><Badge>{company.archived ? "Archived" : "Active"}</Badge><Badge>{company.owner ? "Owner" : company.role.replaceAll("_", " ")}</Badge></div>
      {!company.archived && <div className="row"><a className="button outline" href={workspacePath(company.id, "/dashboard")}>Open company</a>
        {company.role === "admin" && <><a className="button outline" href={workspacePath(company.id, "/company-profile")}>Edit profile</a><a className="button outline" href={workspacePath(company.id, "/team")}>Manage memberships</a></>}</div>}
      {company.owner && <Button variant="outline" disabled={busy} onClick={async () => {
        const status = company.archived ? "active" : "archived";
        if (!window.confirm((company.archived ? "Activate " : "Archive ") + company.name + "?")) return;
        if (await send(company.id, { action: "status", status, revision: company.revision })) window.location.reload();
      }}>{company.archived ? "Activate company" : "Archive company"}</Button>}
    </Card>)}</div>
    {current && <Button variant="outline" onClick={() => setCreate(!create)}>{create ? "Cancel company creation" : "Create company"}</Button>}
    {create && current && <Card className="card-pad stack"><h2>New company</h2><ProfileFields profile={companyProfile.parse({ name: "New company", slug: "new-company" })} busy={busy} onSave={async value => {
      if (!window.confirm("Create " + value.name + "?")) return;
      const result = await send(current.id, { action: "create", profile: value });
      if (result) window.location.assign(workspacePath(result.id, "/company-profile"));
    }} /></Card>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
