import { z } from "zod";
import { pricingTiers, variants, itemTypes, offeringTextFields } from "./product-structure";

export const stages = ["New Enquiry", "Qualified", "Assigned", "Quotation Sent", "Negotiation", "Follow-up Required", "Order Confirmed", "Lost", "On Hold"] as const;
export const priorities = ["Cold", "Warm", "Hot"] as const;
export const categories = ["Oversize T-shirts", "Polo T-shirts", "Hoodies", "Custom Embroidery"] as const;
export const modes = ["AI Automatic", "AI Copilot", "Human Manual"] as const;
export const staffNames = ["Unassigned", "Mira Desai", "Dev Patel", "Nisha Rao"] as const;

export const leadInput = z.object({
  name: z.string().trim().min(1).max(120),
  handle: z.string().trim().max(100),
  contact: z.string().trim().max(120),
  product: z.enum(categories),
  priority: z.enum(priorities),
  stage: z.enum(stages),
  assignee: z.enum(staffNames),
  quantity: z.string().refine(value => !value || /^[1-9]\d{0,6}$/.test(value), "Enter a positive quantity."),
  followUp: z.string().refine(value => value === "" || z.iso.date().safeParse(value).success, "Choose a valid follow-up date."),
  requirements: z.string().trim().max(1500),
});
export type LeadInput = z.infer<typeof leadInput>;
export type Lead = LeadInput & { id: string; summary: string; notes: string[]; activity: string[] };

export const productInput = z.object({
  itemType: z.enum(itemTypes).optional(),
  ...Object.fromEntries(offeringTextFields.map(([key]) => [key, z.string().trim().max(2000).optional()])) as Record<(typeof offeringTextFields)[number][0], z.ZodOptional<z.ZodString>>,
  colorCount: z.string().regex(/^\d{1,7}$/).optional(),
  serviceQuantity: z.string().regex(/^[1-9]\d{0,6}$/).optional(),
  readyStockQuantity: z.string().regex(/^\d{1,7}$/).optional(),
  name: z.string().trim().min(1).max(120),
  category: z.enum(categories),
  description: z.string().trim().max(1200),
  fabric: z.string().trim().max(120),
  gsm: z.string().trim().max(30),
  colors: z.string().trim().max(200),
  sizes: z.string().trim().max(200),
  moq: z.string().trim().max(30),
  pricing: z.string().trim().max(160),
  variants: variants.optional(),
  pricingTiers: pricingTiers.optional(),
  customization: z.string().trim().max(350),
  catalogue: z.string().trim().refine(value => !value || /^https:\/\//i.test(value) && z.url().safeParse(value).success, "Enter a valid HTTPS link.").optional(),
  availability: z.enum(["Unconfigured", "Available", "Unavailable"]),
  active: z.boolean(),
  image: z.string().max(500_000).refine(value => !value || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value), "Choose a JPG, PNG or WebP image."),
});
export type ProductInput = z.infer<typeof productInput>;
export type Product = ProductInput & { id: string };

export type ConversationMode = (typeof modes)[number];
export type Message = { id: string; text: string; direction: "incoming" | "outgoing"; time: string; attachment?: string };
export type Conversation = {
  id: string; name: string; handle: string; language: string; product: (typeof categories)[number]; mode: ConversationMode;
  unread: number; activity: string; contact: string; score: number; intent: string; requirements: string;
  assignee: string; summary: string; draft: string; messages: Message[]; notes: string[];
};

export interface LeadRepository {
  save(records: readonly Lead[], input: LeadInput, existing?: Lead): Lead[];
}
export interface ProductRepository {
  save(records: readonly Product[], input: ProductInput, existing?: Product): Product[];
}
export interface InboxRepository {
  recordReply(thread: Conversation, text: string, attachment?: string): Conversation;
}
