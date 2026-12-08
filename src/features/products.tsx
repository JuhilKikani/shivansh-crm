"use client";

import { itemTypes, offeringTextFields } from "@/lib/crm/product-structure";
import { ExternalLink, Grid2X2, List, Package, Plus, Shirt, Upload } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, DataTable, Empty, Field, Input, Modal, Select, Tabs } from "@/components/ui/primitives";
import { categories, productInput, type Product, type ProductInput } from "@/lib/crm/domain";
import { blankProduct, mockProducts, sampleCatalogues } from "@/lib/crm/mock";
import { useDemoStore } from "./demo-store";
import { StructuredEditor } from "./crm-structured";
import { PageHead } from "./shared";

const textFields = [
  ["name", "Product name"], ["fabric", "Fabric"], ["gsm", "GSM"], ["colors", "Colors"], ["sizes", "Sizes"],
  ["moq", "Minimum order quantity"], ["pricing", "Pricing"], ["catalogue", "Catalogue link (HTTPS)"],
] as const;
const availability = ["Unconfigured", "Available", "Unavailable"] as const;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];

function ProductImage({ product }: { product: Pick<Product, "image" | "name"> }) {
  return product.image ? <Image src={product.image} alt={product.name} width={320} height={155} unoptimized /> : <Shirt size={40} strokeWidth={1.15} />;
}

export function Products({ catalogueOnly = false }: { catalogueOnly?: boolean }) {
  const { products, setProducts } = useDemoStore();
  const [category, setCategory] = useState("All products");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Product | "new" | null>(null);
  const [values, setValues] = useState<ProductInput>(blankProduct);
  const [error, setError] = useState("");
  const shown = products.filter(product => (category === "All products" || product.category === category) && product.name.toLowerCase().includes(query.trim().toLowerCase()));
  const visible = catalogueOnly ? shown.filter(product => product.active) : shown;
  function open(item: Product | "new") {
    setActive(item); setValues(item === "new" ? blankProduct : item); setError("");
  }
  function save(form: FormData) {
    const validated = productInput.safeParse({ ...values, variants: JSON.parse(String(form.get("variants") ?? "[]")), pricingTiers: JSON.parse(String(form.get("pricingTiers") ?? "[]")) });
    if (!validated.success) return setError(validated.error.issues[0]?.message ?? "Check the product details.");
    setProducts(mockProducts.save(products, validated.data, active && active !== "new" ? active : undefined));
    setActive(null); toast.success("Demo product saved.");
  }
  async function upload(file?: File) {
    if (!file) return;
    if (!imageTypes.includes(file.type) || file.size > 350_000) return setError("Choose a JPG, PNG or WebP image under 350 KB.");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const image = reader.result;
        setValues(previous => ({ ...previous, image })); setError("");
      }
    };
    reader.onerror = () => setError("Could not read the image.");
    reader.readAsDataURL(file);
  }

  return <>
    <PageHead title={catalogueOnly ? "Catalogues" : "Products"} description="Explore the synthetic demo catalogue.">
      {catalogueOnly ? <Badge tone="violet">Demo catalogue</Badge> : <Button variant="primary" onClick={() => open("new")}><Plus size={16} /> Add product</Button>}
    </PageHead>
    {catalogueOnly && <div className="product-grid collection-grid">{sampleCatalogues.map(item => <Card className="card-pad" key={item.id}><Package size={22} /><h2>{item.name}</h2><p className="muted">{item.description}</p><div className="row wrap">{item.categories.map(value => <Badge key={value}>{value}</Badge>)}</div></Card>)}</div>}
    <Tabs.Root defaultValue="grid">
      <div className="toolbar"><Tabs.List className="tabs" aria-label="Product view"><Tabs.Trigger value="grid" className="tab"><Grid2X2 size={14} /> Grid</Tabs.Trigger><Tabs.Trigger value="list" className="tab"><List size={14} /> List</Tabs.Trigger></Tabs.List>
        <Input aria-label="Search products" placeholder="Search products…" value={query} onChange={event => setQuery(event.target.value)} />
        <Select label="Product category" options={["All products", ...categories]} value={category} onChange={setCategory} />
      </div>
      {visible.length === 0 && <Empty title="No products found" description="Try a different category or product name." />}
      <Tabs.Content value="grid"><div className="product-grid">{visible.map(item => <Card className="product-card" key={item.id}>
        <div className="product-image"><ProductImage product={item} /></div><div className="card-pad stack">
          <div className="card-head"><h2>{item.name}</h2><Badge tone={item.active ? "green" : "neutral"}>{item.active ? "Active" : "Inactive"}</Badge></div>
          <p className="muted">{item.description}</p>{Boolean(item.variants?.length || item.pricingTiers?.length) && <p className="small">{item.variants?.length ?? 0} {item.variants?.length === 1 ? "variant" : "variants"} · {item.pricingTiers?.length ?? 0} {item.pricingTiers?.length === 1 ? "pricing tier" : "pricing tiers"}</p>}<p className="small">{item.availability === "Unconfigured" ? "Availability unconfigured" : "Demo availability: " + item.availability}</p>
          {!catalogueOnly && <Button onClick={() => open(item)}>Edit product</Button>}
          {catalogueOnly && item.catalogue && <a className="button outline" href={item.catalogue} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open catalogue link</a>}
        </div></Card>)}</div></Tabs.Content>
      <Tabs.Content value="list">{visible.length > 0 && <Card><DataTable headings={["Product", "Category", "Status", "Availability", "Details"]}>{visible.map(item => <tr key={item.id}>
        <td>{item.name}</td><td>{item.category}</td><td>{item.active ? "Active" : "Inactive"}</td><td>{item.availability}</td><td>{catalogueOnly ? item.description : <Button onClick={() => open(item)}>Edit product</Button>}</td>
      </tr>)}</DataTable></Card>}</Tabs.Content>
    </Tabs.Root>
    <Modal open={active !== null} onOpenChange={open => { if (!open) setActive(null); }} title={active === "new" ? "Add product" : "Edit product"} description="Local sample values only. They are not published to a business catalogue." drawer>
      <form className="stack" onSubmit={event => { event.preventDefault(); save(new FormData(event.currentTarget)); }}>
        <div className="form-grid">
          {textFields.map(([name, label]) => <Field key={name} label={label}><Input required={name === "name"} value={values[name] ?? ""} onChange={event => setValues({ ...values, [name]: event.target.value })} /></Field>)}
          <Field label="Category"><Select label="Category" options={categories} value={values.category} onChange={value => setValues({ ...values, category: value as ProductInput["category"] })} /></Field>
          <Field label="Item type"><select className="field" value={values.itemType ?? ""} onChange={event => setValues({ ...values, itemType: (event.target.value || undefined) as ProductInput["itemType"] })}>
            <option value="">Unspecified</option>{itemTypes.map(item => <option key={item}>{item}</option>)}</select></Field>
          <Field label="Availability"><Select label="Availability" options={availability} value={values.availability} onChange={value => setValues({ ...values, availability: value as ProductInput["availability"] })} /></Field>
        </div>
        {([["description", "Description"], ["customization", "Customization options"]] as const).map(([name, label]) =>
          <Field key={name} label={label}><textarea className="field" value={values[name]} onChange={event => setValues({ ...values, [name]: event.target.value })} /></Field>)}
        <details><summary>Garment, service and dispatch details</summary><div className="form-grid">
          {offeringTextFields.map(([key, label]) => <Field label={label} key={key}><Input value={values[key] ?? ""} maxLength={2000}
            onChange={event => setValues({ ...values, [key]: event.target.value })} /></Field>)}
          {([["colorCount", "Number of colors"], ["serviceQuantity", "Service quantity"], ["readyStockQuantity", "Ready-stock quantity"]] as const).map(([key, label]) =>
            <Field label={label} key={key}><Input type="number" min={key === "serviceQuantity" ? 1 : 0} max={9999999} value={values[key] ?? ""}
              onChange={event => setValues({ ...values, [key]: event.target.value || undefined })} /></Field>)}
        </div></details>
        <StructuredEditor key={(active && active !== "new" ? active.id : "new") + "-variants"} field="variants" initial={values.variants} onChange={() => {}} />
        <StructuredEditor key={(active && active !== "new" ? active.id : "new") + "-tiers"} field="pricingTiers" initial={values.pricingTiers} onChange={() => {}} />
        <Field label="Product image"><Input type="file" accept={imageTypes.join(",")} onChange={event => void upload(event.target.files?.[0])} /></Field>
        {values.image && <div className="row"><span className="small muted"><Upload size={14} /> Image attached</span><Button onClick={() => setValues({ ...values, image: "" })}>Remove image</Button></div>}
        <label className="row"><input type="checkbox" checked={values.active} onChange={event => setValues({ ...values, active: event.target.checked })} /> Active in demo</label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="actions"><Button onClick={() => setActive(null)}>Cancel</Button><Button type="submit" variant="primary">Save product</Button></div>
      </form>
    </Modal>
  </>;
}
