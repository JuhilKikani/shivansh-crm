"use client";

import { WorkspaceLink as Link } from "@/components/workspace-links";
import { CompanySwitcher } from "@/components/company-switcher";
import type { CompanySummary } from "@/lib/crm/company";
import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, Zap } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { Badge, Button, DropdownMenu, Input, Modal, Tip } from "@/components/ui/primitives";
import { canAccess, type Staff } from "@/lib/auth-policy";
import { navigation, navItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function Shell({ staff, children, emulator, company, companies = [] }: { staff: Staff; emulator?: boolean; company?: CompanySummary; companies?: CompanySummary[]; children: ReactNode }) {
  const path = usePathname();
  const current = navItems.find(item => path.split("/").at(-1) === item.id);
  const { resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const restore = requestAnimationFrame(() => setCollapsed(localStorage.getItem("shivansh-sidebar") === "collapsed"));
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearch(value => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(restore); window.removeEventListener("keydown", onKey); };
  }, []);

  const allowed = (access?: "manager" | "admin") => canAccess(staff.role, access ?? "staff");
  function menu(compact: boolean) {
    return <nav aria-label="Main navigation" className="nav-groups">{navigation.map(group => {
      const items = group.items.filter(item => allowed(item.access));
      return items.length > 0 && <div className="nav-group" key={group.title}>
        {!compact && <p>{group.title}</p>}
        {items.map(({ id, title, icon: Icon }) => <Link href={"/" + id} key={id} title={compact ? title : undefined}
          aria-label={title} aria-current={current?.id === id ? "page" : undefined}
          className={cn("nav-link", current?.id === id && "active")} onClick={() => setMobile(false)}>
          <Icon size={17} />{!compact && <span>{title}</span>}
        </Link>)}
      </div>;
    })}</nav>;
  }

  return <div className={cn("shell", collapsed && "collapsed")} style={company ? { "--company-accent": company.accent } as CSSProperties : undefined}>
    <a className="skip-link" href="#main">Skip to main content</a>
    <aside className="desktop-nav">
      <Link className="workspace-brand" href="/dashboard"><Brand compact={collapsed} /></Link>
      {company && <div className="company-switcher-desktop"><CompanySwitcher company={company} companies={companies} compact={collapsed} /></div>}
      {menu(collapsed)}
      <div className="sidebar-footer"><Tip label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
        <Button variant="ghost" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => {
          localStorage.setItem("shivansh-sidebar", collapsed ? "expanded" : "collapsed");
          setCollapsed(!collapsed);
        }}>{collapsed ? <PanelLeftOpen size={18} /> : <><PanelLeftClose size={18} /> Collapse sidebar</>}</Button>
      </Tip></div>
    </aside>
    <div className="workspace">
      <header className="header">
        <div className="row">
          <Button className="mobile-trigger icon-button" variant="ghost" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu size={20} /></Button>
          {company && <div className="company-switcher-mobile"><CompanySwitcher company={company} companies={companies} /></div>}
          <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/dashboard">Workspace</Link><ChevronRight size={13} /><span aria-current="page">{current?.title ?? "CRM"}</span></nav>
        </div>
        <div className="header-end">
          <Button className="global-search" aria-label="Search pages" onClick={() => { setQuery(""); setSearch(true); }}><Search size={16} /><span>Search anything…</span><kbd>Ctrl K</kbd></Button>
          <div className="header-status"><Badge>Social accounts offline</Badge><Badge><Zap size={13} /> AI off</Badge></div>
          <Tip label="Notifications"><Link href="/notifications" className="button ghost icon-button" aria-label="Notifications"><Bell size={19} /></Link></Tip>
          <Tip label="Switch theme"><Button className="icon-button" variant="ghost" aria-label="Switch theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><Sun className="light-icon" size={19} /><Moon className="dark-icon" size={19} /></Button></Tip>
          <DropdownMenu.Root><DropdownMenu.Trigger asChild>
            <Button variant="ghost" className="profile-button" aria-label="Profile menu"><span className="avatar">{staff.name.split(" ").slice(0, 2).map(part => part[0]).join("")}</span><ChevronDown size={14} /></Button>
          </DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content className="pop-menu" align="end" sideOffset={8}>
            <div className="menu-caption"><strong>{staff.name}</strong><small>{staff.role.replaceAll("_", " ")}</small></div>
            <DropdownMenu.Item className="menu-item" onSelect={async () => {
              try {
                const response = await fetch("/api/session", { method: "DELETE" });
                if (!response.ok) throw Error();
                window.location.replace(window.location.origin + "/login");
              } catch { toast.error("Sign-out failed. Try again."); }
            }}><LogOut size={15} /> Sign out</DropdownMenu.Item>
          </DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>
        </div>
      </header>
      <div className="demo-banner"><i /> {staff.demo ? "Demo Mode — Temporary Data" : emulator ? "Firebase Emulator — Local Database" : "Firebase Cloud — Persistent Data"}</div>
      <main id="main" className="main-content">{children}</main>
    </div>
    <Modal open={mobile} onOpenChange={setMobile} title="Workspace navigation" description="Browse the CRM." drawer>{menu(false)}</Modal>
    <Modal open={search} onOpenChange={setSearch} title="Search workspace" description="Find CRM pages by name.">
      <Input aria-label="Search workspace pages" placeholder="Search pages…" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="search-results">{navItems.filter(item => allowed(item.access) && item.title.toLowerCase().includes(query.toLowerCase())).map(item =>
        <Link className="nav-link" key={item.id} href={"/" + item.id} onClick={() => setSearch(false)}><item.icon size={16} />{item.title}</Link>
      )}</div>
    </Modal>
  </div>;
}
