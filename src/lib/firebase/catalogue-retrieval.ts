import "server-only";
import { type CrmContext } from "./crm-auth";
import { driveLink, externalLink, shareableCatalogue, type CatalogueShare } from "@/lib/crm/catalogue-links";
import { id } from "@/lib/crm/resources";
import { z } from "zod";

const interestSchema = z.object({
  productId: id.optional(), category: z.string().trim().min(1).max(120).optional(),
  language: z.string().trim().min(1).max(50).optional(),
}).strict();

export async function findApprovedCatalogues(context: CrmContext, interest: z.input<typeof interestSchema>): Promise<CatalogueShare[]> {
  const { productId, category, language } = interestSchema.parse(interest);
  if (!productId && !category) return [];
  const rows = context.root.collection("catalogues").where("active", "==", true)
    .where("approvedForSharing", "==", true).where("archived", "==", false);
  const queries = [];
  if (productId) queries.push(rows.where("productIds", "array-contains", productId).limit(25).get());
  if (category) queries.push(rows.where("categories", "array-contains", category).limit(25).get());
  const matches = new Map<string, CatalogueShare>();
  for (const snapshot of await Promise.all(queries)) {
    for (const document of snapshot.docs) {
      const share = shareableCatalogue({ ...document.data(), id: document.id });
      if (share && !matches.has(share.id)) matches.set(share.id, share);
    }
  }
  const exact = [...matches.values()];
  return language ? exact.filter(value => !value.language || value.language === language)
    .sort((a, b) => Number(b.language === language) - Number(a.language === language)) : exact;
}

export function catalogueHasLink(value: Record<string, unknown>) {
  return driveLink.safeParse(value.driveUrl).success || externalLink.safeParse(value.externalUrl ?? value.approvedLink).success;
}
