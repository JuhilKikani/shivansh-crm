"use client";
import { useId, useState } from "react";
import { Button, Card, Field, Input } from "@/components/ui/primitives";

const editors = {
  variants: { item: "variant", max: 40, controls: [["sku", "SKU"], ["color", "Color"], ["size", "Size"]] },
  pricingTiers: { item: "pricing tier", max: 30, controls: [["quantity", "Minimum quantity"], ["price", "Unit price"]] },
  turns: { item: "message turn", max: 20, controls: [["speaker", "Speaker"], ["text", "Message"]] },
  taskPreferences: { item: "task", max: 20, controls: [["task", "Task"], ["provider", "Provider"]] },
} as const;
export type StructuredField = keyof typeof editors;

export function StructuredEditor({ field, initial, onChange }: { field: StructuredField; initial: unknown; onChange: () => void }) {
  const prefix = useId();
  const [rows, setRows] = useState<{ key: string; data: Record<string, string | number> }[]>(() =>
    Array.isArray(initial) ? initial.map((data, index) => ({ key: prefix + index, data })) : []);
  const config = editors[field];
  function update(next: typeof rows) { setRows(next); onChange(); }
  return <section className="stack">
    <h3>{field === "turns" ? "Conversation preview" : field === "pricingTiers" ? "Quantity pricing" : field === "variants" ? "Product variants" : "Task-specific providers"}</h3>
    <input type="hidden" name={field} value={JSON.stringify(rows.map(row => row.data))} />
    {rows.map(({ key, data }, index) => <Card className={"card-pad stack" + (field === "turns" ? " training-turn " + (data.speaker === "assistant" ? "outgoing" : "") : "")} key={key}>
      <strong>{field === "turns" ? (data.speaker === "assistant" ? "Assistant" : "Customer") + " · Turn " + (index + 1) : config.item + " " + (index + 1)}</strong>
      <div className="form-grid">{config.controls.map(([name, title]) => {
        const value = data[name] ?? "";
        const number = name === "quantity" || name === "price";
        const set = (next: string) => update(rows.map(row => row.key === key ? { key, data: { ...data, [name]: number && next !== "" ? Number(next) : next } } : row));
        return <Field key={name} label={title}>{name === "speaker" || name === "provider" ? <select className="field" value={value} onChange={event => set(event.target.value)}>
          {name === "speaker" ? <><option value="customer">Customer</option><option value="assistant">Assistant</option></> : <><option>Unconfigured</option><option>OpenAI</option><option>Anthropic Claude</option></>}
        </select> : name === "text" ? <textarea className="field" required value={value} maxLength={6000} onChange={event => set(event.target.value)} />
          : <Input required={number || name === "sku" || name === "task"} type={number ? "number" : "text"} min={name === "quantity" ? 1 : 0} step={name === "price" ? "any" : 1} value={value} onChange={event => set(event.target.value)} />}</Field>;
      })}</div>
      <div className="row wrap">
        {field === "turns" && [-1, 1].map(step => <Button key={step} type="button" disabled={!rows[index + step]} onClick={() => {
          const next = [...rows];
          [next[index], next[index + step]] = [next[index + step], next[index]];
          update(next);
        }}>{step < 0 ? "Move turn up" : "Move turn down"}</Button>)}
        <Button type="button" onClick={() => update(rows.filter(row => row.key !== key))}>Remove {config.item}</Button>
      </div>
    </Card>)}
    <div><Button type="button" disabled={rows.length >= config.max} onClick={() => update([...rows, { key: crypto.randomUUID(), data: field === "turns" ? { speaker: rows.at(-1)?.data.speaker === "customer" ? "assistant" : "customer" } : field === "taskPreferences" ? { provider: "Unconfigured" } : {} }])}>Add {config.item}</Button></div>
  </section>;
}
