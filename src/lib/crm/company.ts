import { z } from "zod";

export const workspaceId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).refine(value => !/^__.*__$/.test(value));
export const workspacePreference = "shivansh-company";
const short = z.string().trim().max(240);
const https = z.url({ protocol: /^https$/ }).max(2000);
export const companyProfile = z.object({
  name: short.min(1),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  logoUrl: https.or(z.literal("")).default(""),
  description: z.string().trim().max(3000).default(""),
  businessType: short.default(""),
  productCategories: z.array(short.min(1)).max(40).default([]),
  serviceCategories: z.array(short.min(1)).max(40).default([]),
  email: z.email().max(254).or(z.literal("")).default(""),
  phone: short.default(""),
  whatsapp: short.default(""),
  website: https.or(z.literal("")).default(""),
  address: short.default(""),
  languages: z.array(short.min(1)).max(20).default([]),
  country: short.default("India"),
  currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
  timezone: short.min(1).refine(value => {
    try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
  }).default("Asia/Kolkata"),
  workingHours: short.default(""),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0f766e"),
}).strict();
export type CompanyProfile = z.output<typeof companyProfile>;
export type CompanySummary = { id: string; name: string; logoUrl: string; accent: string; archived: boolean; owner: boolean };
export const workspacePath = (workspace: string, path: string) => "/w/" + encodeURIComponent(workspace) + path;
