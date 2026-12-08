"use client";

import { Dialog, DropdownMenu, Select as RxSelect, Tabs, Tooltip } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, ChevronDown, CircleAlert, Inbox, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const button = cva("button", {
  variants: { variant: { primary: "primary", ghost: "ghost", outline: "outline", danger: "danger" } },
  defaultVariants: { variant: "outline" },
});
export function Button({ variant, className, type = "button", ...props }: ComponentProps<"button"> & VariantProps<typeof button>) {
  return <button type={type} className={cn(button({ variant }), className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("field", className)} {...props} />;
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="form-field"><span>{label}</span>{children}</label>;
}
export function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: readonly string[];
}) {
  return <RxSelect.Root value={value} onValueChange={onChange}>
    <RxSelect.Trigger className="field select" aria-label={label}><RxSelect.Value placeholder="Select" /><RxSelect.Icon><ChevronDown size={14} /></RxSelect.Icon></RxSelect.Trigger>
    <RxSelect.Portal><RxSelect.Content className="pop-menu" position="popper" sideOffset={5}><RxSelect.Viewport>
      {options.map(option => <RxSelect.Item key={option} value={option} className="menu-item"><RxSelect.ItemText>{option}</RxSelect.ItemText><RxSelect.ItemIndicator><Check size={14} /></RxSelect.ItemIndicator></RxSelect.Item>)}
    </RxSelect.Viewport></RxSelect.Content></RxSelect.Portal>
  </RxSelect.Root>;
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "violet" | "green" | "amber" | "red" | "blue" }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("card", className)} {...props} />;
}
export function DataTable({ headings, children }: { headings: string[]; children: ReactNode }) {
  return <div className="table-scroll"><table><thead><tr>{headings.map(heading => <th scope="col" key={heading}>{heading}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export function Modal({ open, onOpenChange, title, description, children, drawer = false }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; children: ReactNode; drawer?: boolean;
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className="overlay" />
    <Dialog.Content className={cn("dialog", drawer && "drawer")}>
      <div className="dialog-head"><div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{description}</Dialog.Description></div>
        <Dialog.Close asChild><Button variant="ghost" aria-label="Close"><X size={18} /></Button></Dialog.Close>
      </div>{children}
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function Confirm({ open, onOpenChange, title, description, action, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; action: string; onConfirm: () => void;
}) {
  return <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}>
    <div className="actions"><Button onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="danger" onClick={() => { onConfirm(); onOpenChange(false); }}>{action}</Button></div>
  </Modal>;
}
export function Tip({ children, label }: { children: ReactNode; label: string }) {
  return <Tooltip.Root><Tooltip.Trigger asChild>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Content className="tip" sideOffset={6}>{label}</Tooltip.Content></Tooltip.Portal></Tooltip.Root>;
}
export function Empty({ title, description, error = false }: { title: string; description: string; error?: boolean }) {
  const Icon = error ? CircleAlert : Inbox;
  return <div className="empty"><Icon size={24} /><strong>{title}</strong><p>{description}</p></div>;
}
export function Skeleton() {
  return <div className="skeleton" aria-hidden="true" />;
}
export { DropdownMenu, Tabs };
