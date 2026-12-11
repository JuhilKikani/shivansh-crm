import { driveLink, externalLink } from "./catalogue-links";
import { z } from "zod";
import { roles } from "@/lib/auth-policy";
import { channels, platforms, sourceReferences } from "@/lib/integrations/channels";
import { pricingTiers, variants, itemTypes } from "./product-structure";
import { categories, modes, priorities, stages } from "./domain";

export const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).refine(value => !/^__.*__$/.test(value));
const text = (max = 240) => z.string().trim().max(max);
const name = text(120).min(1);
const optionalId = z.union([id, z.literal("")]).optional();
const tags = z.array(text(50).min(1)).max(25).default([]);
const files = z.array(id).max(12).default([]);
const money = z.number().finite().nonnegative().max(100000000).optional();
const positiveInt = z.number().int().positive().max(10000000).optional();
export const languages = ["Gujarati", "Roman Gujarati", "Hindi", "Hinglish", "English", "Mixed"] as const;
export const knowledgeCategories = ["Business profile", "Product knowledge", "Fabric information", "GSM information", "MOQ policies", "Pricing policies", "Custom embroidery information", "Sampling policies", "Shipping policies", "Payment policies", "Order process", "Frequently asked questions", "Sales handling instructions", "Human handover rules", "Business contact details"] as const;
const approval = z.enum(["Draft", "Approved", "Rejected"]).default("Draft");
const assignedTo = optionalId;
const date = z.iso.datetime({ offset: true });

const previewRoute = z.object({ provider: z.enum(["Unconfigured", "OpenAI", "Anthropic Claude"]), model: text(120), thinking: text(100), tokens: z.union([z.literal(""), z.string().regex(/^\d{1,7}$/)]), temperature: z.union([z.literal(""), z.string().regex(/^(?:[01](?:\.\d+)?|2(?:\.0+)?)$/)]) }).strict();

export const schemas = {
  customers: z.object({
    name, handle: text(100).optional(), instagramAccountId: text(100).optional(), instagramScopedId: text(100).optional(),
    phone: text(40).optional(), whatsapp: text(40).optional(), email: z.email().max(254).optional(),
    brand: text(120).optional(), customerType: text(80).optional(), city: text(80).optional(), state: text(80).optional(),
    country: text(80).optional(), language: z.enum(languages).optional(), interests: tags, source: text(80).optional(),
    assignedTo, tags, status: z.enum(["Active", "Inactive"]).default("Active"),
  }).strict(),
  leads: z.object({
    name, customerId: id, conversationId: optionalId, assignedTo, stage: z.enum(stages).default("New Enquiry"),
    priority: z.enum(priorities).default("Warm"), product: text(120).optional(), quantity: positiveInt,
    fabric: text().optional(), gsm: positiveInt, color: text().optional(), size: text().optional(),
    embroidery: text(2000).optional(), requirements: text(3000).optional(), purchaseIntent: text(200).optional(), budget: money,
    expectedDelivery: text(150).optional(), contact: text(500).optional(), summary: text(3000).optional(),
    source: text(80).optional(), sourceReferences: sourceReferences.optional(), followUp: date.optional(),
  }).strict(),
  conversations: z.object({
    name, customerId: id, assignedTo, mode: z.enum(modes).default("Human Manual"),
    labels: tags, summary: text(4000).optional(), unread: z.number().int().min(0).max(100000).default(0),
  }).strict(),
  products: z.object({
    name, sku: text(100).optional(), category: text(120).min(1), description: text(3000).optional(),
    itemType: z.enum(itemTypes).optional(), garmentType: text().optional(), customizationMethod: text().optional(),
    artworkRequirements: text(2000).optional(), designPlacement: text().optional(), customizationSize: text().optional(),
    colorCount: positiveInt, serviceQuantity: positiveInt, samplingRequirements: text(2000).optional(),
    pricingBasis: text().optional(), processingRequirements: text(2000).optional(),
    readyStockQuantity: z.number().int().nonnegative().max(10000000).optional(), dispatchInfo: text(2000).optional(),
    fabric: text().optional(), gsm: positiveInt, colors: tags, sizes: tags, moq: positiveInt,
    basePrice: money, pricingTiers,
    customization: text(3000).optional(), embroidery: text(3000).optional(), files,
    variants,
    imageUrls: z.array(externalLink).max(12).optional(), drivePhotoUrl: driveLink.optional(), catalogueUrl: externalLink.optional(),
    availability: z.enum(["Unconfigured", "Available", "Unavailable"]).default("Unconfigured"), active: z.boolean().default(false),
  }).strict(),
  productCategories: z.object({ name }).strict(),
  catalogues: z.object({
    name, description: text(3000).optional(), categories: tags, productIds: z.array(id).max(30).default([]),
    files, active: z.boolean().default(false), approvedLink: externalLink.optional(),
    driveUrl: driveLink.optional(), externalUrl: externalLink.optional(), language: z.enum(languages).optional(),
    approvedForSharing: z.boolean().default(false), internalNotes: text(3000).optional(),
  }).strict(),
  followUps: z.object({
    name, customerId: id, leadId: optionalId, assignedTo, dueAt: date,
    priority: z.enum(priorities).default("Warm"), notes: text(3000).optional(),
    status: z.enum(["Pending", "Completed", "Cancelled"]).default("Pending"),
  }).strict(),
  knowledgeBase: z.object({
    name, category: z.enum(knowledgeCategories), content: text(16000).min(1),
    language: z.enum(languages).optional(), tags, productIds: z.array(id).max(30).default([]),
    approval, active: z.boolean().default(false), files,
    instructionFields: z.record(text(50).min(1), text(1200)).refine(value => Object.keys(value).length <= 10).optional(),
  }).strict(),
  trainingExamples: z.object({
    name, customerMessage: text(6000).min(1), response: text(6000).min(1), context: text(12000).optional(),
    language: z.enum(languages), intent: text().optional(), category: text().optional(), stage: z.enum(stages).optional(),
    tags, approval, rating: z.number().int().min(1).max(5).optional(), feedback: text(4000).optional(), files,
    turns: z.array(z.object({ speaker: z.enum(["customer", "assistant"]), text: text(6000).min(1) }).strict()).max(20).default([]),
  }).strict(),
  users: z.object({ displayName: name, role: z.enum(roles), status: z.enum(["active", "inactive"]) }).strict(),
  settings: z.object({
    timezone: text(100).refine(value => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }).default("Asia/Kolkata"),
    provider: z.enum(["Unconfigured", "OpenAI", "Anthropic Claude"]).default("Unconfigured"),
    fallback: z.enum(["Unconfigured", "OpenAI", "Anthropic Claude"]).default("Unconfigured"),
    daily: money, monthly: money, fallbackEnabled: z.boolean().default(false), automationPreference: z.boolean().default(false),
    providerPreview: z.object({ route: previewRoute, tasks: z.record(name, previewRoute).refine(value => Object.keys(value).length <= 20) }).strict().optional(),
    channelAutomationDrafts: z.partialRecord(z.enum(platforms), z.boolean()).optional(),
    automationDraft: z.object({ keyword: text(100), language: z.enum(languages).optional(), hours: text(150), escalation: text(1500), scope: z.enum(["All media", "Post", "Reel"]) }).strict().optional(),
    taskPreferences: z.array(z.object({ task: name, provider: z.enum(["Unconfigured", "OpenAI", "Anthropic Claude"]) }).strict()).max(20).default([]),
    quantityPoints: z.number().int().min(0).max(100).default(20), budgetPoints: z.number().int().min(0).max(100).default(20),
    timelinePoints: z.number().int().min(0).max(100).default(20),
  }).strict(),
} as const;

export type WritableResource = keyof typeof schemas;
export type Resource = WritableResource | "auditLogs" | "notifications";
export const ownedResources: ReadonlySet<Resource> = new Set(["customers", "leads", "conversations", "followUps"]);
export const noteParents = ["customers", "leads", "conversations"] as const;
export const nestedKinds = ["notes", "messages", "stageEvents", "versions", "activity"] as const;
export type NestedKind = (typeof nestedKinds)[number];
export const dueFilters = ["Today", "Upcoming", "Overdue", "Completed", "Cancelled"] as const;
export type DueFilter = (typeof dueFilters)[number];
export const listInput = z.object({
  due: z.enum(dueFilters).optional(),
  channel: z.enum(channels).optional(), accountId: id.optional(),
  leadDays: z.coerce.number().int().min(1).max(365).optional(),
  source: text(80).min(1).optional(),
  notificationState: z.enum(["read", "unread"]).optional(),
  auditAction: z.enum(["created", "updated", "archived", "restored", "provisioned", "note added", "internal message stored"]).optional(),
  q: text(100).optional(), cursor: z.string().max(750).optional(),
  state: z.enum(["active", "archived", "all"]).default("active"),
  customerId: id.optional(), assignedTo: id.optional(),
  filter: z.enum(["stage", "priority", "product", "category", "status", "language", "approval", "mode", "availability"]).optional(),
  value: text(120).min(1).optional(),
});
export const changeInput = z.object({ id: id.optional(), revision: z.number().int().min(0).optional(), data: z.unknown() }).strict();
export type CrmRow = Record<string, unknown> & { id: string; revision: number };
export function resourceKey(value: string): value is Resource {
  return Object.hasOwn(schemas, value) || value === "auditLogs" || value === "notifications";
}

export const initialCategories = [...categories, "General Catalogue"];
export function normalizeName(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en");
}

export function identityKeys(customer: z.infer<typeof schemas.customers>) {
  const phone = (value?: string) => {
    const raw = value?.replace(/[\s().-]/g, "");
    if (!raw) return undefined;
    if (/^[6-9]\d{9}$/.test(raw)) return "+91" + raw;
    if (/^0[6-9]\d{9}$/.test(raw)) return "+91" + raw.slice(1);
    return /^\+[1-9]\d{6,14}$/.test(raw) ? raw : undefined;
  };
  const phoneNumber = phone(customer.phone);
  const whatsappNumber = phone(customer.whatsapp);
  const handle = customer.handle?.trim().replace(/^@+/, "").toLowerCase();
  return [...new Set([
    customer.email && "email:" + customer.email.toLowerCase(),
    phoneNumber && "phone:" + phoneNumber,
    whatsappNumber && "phone:" + whatsappNumber,
    handle && "instagram-handle:" + handle,
    customer.instagramAccountId && customer.instagramScopedId && "instagram:" + customer.instagramAccountId + ":" + customer.instagramScopedId,
  ].filter((key): key is string => Boolean(key)))];
}
