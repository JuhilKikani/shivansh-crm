import type { ReactNode } from "react";

export function PageHead({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1><p>{description}</p></div>{children}</div>;
}
export function Avatar({ name, variant }: { name: string; variant?: "blue" | "green" }) {
  return <span className={`avatar ${variant ?? ""}`} aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span>;
}
