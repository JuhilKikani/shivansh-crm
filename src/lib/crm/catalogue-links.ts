import { z } from "zod";

export const externalLink = z.url({ protocol: /^https$/ }).max(2048).refine(value => {
  try {
    const url = new URL(value);
    return !url.username && !url.password && url.hostname.includes(".");
  } catch { return false; }
}, "Enter an HTTPS URL without embedded credentials.");

export const driveLink = externalLink.refine(value => {
  try {
    const url = new URL(value);
    return ["drive.google.com", "docs.google.com"].includes(url.hostname) && !url.port && url.pathname.length > 1;
  } catch { return false; }
}, "Enter a Google Drive or Google Docs share link.");

export type CatalogueShare = { id: string; name: string; url: string; language?: string };
export type CatalogueShareHistory = { catalogueId: string; catalogueUrl: string };

export function shareableCatalogue(row: Record<string, unknown>): CatalogueShare | undefined {
  if (row.active !== true || row.approvedForSharing !== true || row.archived !== false
      || typeof row.id !== "string" || typeof row.name !== "string") return;
  const drive = driveLink.safeParse(row.driveUrl);
  const other = externalLink.safeParse(row.externalUrl ?? row.approvedLink);
  const url = drive.data ?? other.data;
  if (url) return { id: row.id, name: row.name, url, language: typeof row.language === "string" ? row.language : undefined };
}
