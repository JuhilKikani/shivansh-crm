"use client";
import { useState } from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button, DropdownMenu } from "@/components/ui/primitives";
import { workspacePath, type CompanySummary } from "@/lib/crm/company";

export function CompanySwitcher({ company, companies, compact }: { company: CompanySummary; companies: CompanySummary[]; compact?: boolean }) {
  const [switching, setSwitching] = useState(false);
  const managed = companies.find(item => item.owner && item.id === company.id) ?? companies.find(item => item.owner);
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>
      <Button variant="ghost" className="company-trigger" aria-label={"Switch company, " + company.name} disabled={switching}>
        {company.logoUrl ? <span className="company-logo" role="img" aria-label="" style={{ backgroundImage: "url(" + JSON.stringify(company.logoUrl) + ")" }} /> : <Building2 size={18} />}
        {!compact && <><span>{company.name}</span><ChevronDown size={14} /></>}
      </Button>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content className="pop-menu" align="start">
      {companies.filter(item => !item.archived).map(item => <DropdownMenu.Item className="menu-item" key={item.id} onSelect={async () => {
        if (item.id === company.id) return;
        setSwitching(true);
        try {
          const response = await fetch("/api/workspace-selection?" + new URLSearchParams({ workspace: item.id }), { method: "POST" });
          if (!response.ok) throw new Error();
          window.location.assign(workspacePath(item.id, "/dashboard"));
        } catch {
          toast.error("The company is unavailable. Refresh to check your access.");
          setSwitching(false);
        }
      }}><span>{item.name}</span>{item.id === company.id && <Check size={14} aria-label="Selected company" />}</DropdownMenu.Item>)}
      {managed && <DropdownMenu.Item className="menu-item" asChild><a href={workspacePath(managed.id, "/companies")}>Manage Companies</a></DropdownMenu.Item>}
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
