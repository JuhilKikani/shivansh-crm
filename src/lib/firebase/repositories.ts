import type { z } from "zod";

export type Page<T> = { items: T[]; nextCursor?: string };
export interface FirestoreRepository<T, Mutation> {
  list(workspace: string, input: { cursor?: string; limit: number }): Promise<Page<T>>;
  get(workspace: string, id: string): Promise<T | null>;
  save(workspace: string, input: Mutation): Promise<T>;
}
export interface StorageRepository {
  authorizeUpload(workspace: string, input: { mediaType: string; bytes: number }): Promise<{ url: string; assetId: string; expiresAt: string }>;
  revoke(workspace: string, assetId: string): Promise<void>;
}
export function parseRecords<S extends z.ZodType>(schema: S, records: unknown[]): z.infer<S>[] {
  return records.map(record => schema.parse(record));
}
