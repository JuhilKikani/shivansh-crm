import { itemTypes, offeringTextFields } from "@/lib/crm/product-structure";
import { roles } from "@/lib/auth-policy";
import { modes, priorities, stages } from "@/lib/crm/domain";
import { languages, knowledgeCategories, type WritableResource } from "@/lib/crm/resources";

export const fields: Record<WritableResource, string[]> = {
  "customers": [
    "name",
    "handle",
    "instagramAccountId",
    "instagramScopedId",
    "phone",
    "whatsapp",
    "email",
    "brand",
    "customerType",
    "city",
    "state",
    "country",
    "language",
    "interests",
    "source",
    "assignedTo",
    "tags",
    "status"
  ],
  "leads": [
    "name",
    "customerId",
    "conversationId",
    "assignedTo",
    "stage",
    "priority",
    "product",
    "quantity",
    "fabric",
    "gsm",
    "color",
    "size",
    "embroidery",
    "requirements",
    "purchaseIntent",
    "budget",
    "expectedDelivery",
    "contact",
    "summary",
    "source",
    "followUp"
  ],
  "conversations": [
    "name",
    "customerId",
    "assignedTo",
    "mode",
    "labels",
    "summary",
    "unread"
  ],
  "products": [
    "name",
    "itemType",
    "sku",
    "category",
    "description",
    "fabric",
    "gsm",
    "colors",
    "sizes",
    "moq",
    "basePrice",
    "pricingTiers",
    "customization",
    "embroidery",
    ...offeringTextFields.map(([field]) => field),
    "colorCount", "serviceQuantity", "readyStockQuantity",
    "variants",
    "availability",
    "imageUrls",
    "drivePhotoUrl",
    "catalogueUrl",
    "active"
  ],
  "productCategories": [
    "name"
  ],
  "catalogues": [
    "name",
    "description",
    "categories",
    "productIds",
    "active",
    "driveUrl",
    "externalUrl",
    "approvedLink",
    "language",
    "approvedForSharing",
    "internalNotes"
  ],
  "followUps": [
    "name",
    "customerId",
    "leadId",
    "assignedTo",
    "dueAt",
    "priority",
    "notes",
    "status"
  ],
  "knowledgeBase": [
    "name",
    "category",
    "content",
    "language",
    "tags",
    "productIds",
    "approval",
    "active"
  ],
  "trainingExamples": [
    "name",
    "customerMessage",
    "response",
    "context",
    "language",
    "intent",
    "category",
    "stage",
    "tags",
    "approval",
    "rating",
    "feedback",
    "turns"
  ],
  "users": [
    "displayName",
    "role",
    "status"
  ],
  "settings": [
    "timezone",
    "provider",
    "fallback",
    "daily",
    "monthly",
    "fallbackEnabled",
    "automationPreference",
    "taskPreferences",
    "quantityPoints",
    "budgetPoints",
    "timelinePoints"
  ]
};
export const lists = new Set(["interests", "tags", "labels", "colors", "sizes", "categories", "productIds", "imageUrls"]);
export const structured = new Set(["pricingTiers", "variants", "turns", "taskPreferences"]);
export const numbers = new Set(["readyStockQuantity", "colorCount", "serviceQuantity", "quantity", "gsm", "moq", "basePrice", "budget", "unread", "rating", "daily", "monthly", "quantityPoints", "budgetPoints", "timelinePoints"]);
export const toggles = new Set(["active", "approvedForSharing", "fallbackEnabled", "automationPreference"]);
export const longText = new Set(["description", "content", "summary", "customerMessage", "response", "context", "feedback", "notes", "internalNotes", "requirements", "embroidery", "customization"]);
export const dates = new Set(["dueAt", "followUp"]);
export function fieldOptions(resource: WritableResource, field: string): readonly string[] | undefined {
  if (field === "category" && resource === "knowledgeBase") return knowledgeCategories;
  if (field === "status") {
    if (resource === "users") return ["active", "inactive"];
    if (resource === "followUps") return ["Pending", "Completed", "Cancelled"];
    return ["Active", "Inactive"];
  }
  return ({
    itemType: itemTypes, stage: stages, priority: priorities, mode: modes, language: languages, role: roles,
    approval: ["Draft", "Approved", "Rejected"],
    availability: ["Unconfigured", "Available", "Unavailable"],
    provider: ["Unconfigured", "OpenAI", "Anthropic Claude"], fallback: ["Unconfigured", "OpenAI", "Anthropic Claude"],
  } as Record<string, readonly string[]>)[field];
}
export function label(field: string) {
  const labels: Record<string, string> = { colorCount: "Number of colors", readyStockQuantity: "Ready-stock quantity", gsm: "GSM", moq: "MOQ", sku: "SKU", assignedTo: "Assigned salesperson", customerId: "Customer", productIds: "Related products", leadId: "Related lead", conversationId: "Related conversation", dueAt: "Due date and time", driveUrl: "Google Drive link", externalUrl: "External link", drivePhotoUrl: "Google Drive photo link", catalogueUrl: "Catalogue link", basePrice: "Base price", timezone: "Business time zone", displayName: "Display name" };
  return offeringTextFields.find(([key]) => key === field)?.[1] ?? labels[field] ?? field.replace(/^./, character => character.toUpperCase()).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^./, character => character.toUpperCase());
}

export function formatDate(value: string, zone: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: zone }).format(new Date(value));
}
export { localDate, utcDate } from "@/lib/crm/business-time";
