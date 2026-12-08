import { z } from "zod";

export const roles = ["admin", "sales_manager", "sales_executive"] as const;
export type Role = (typeof roles)[number];

export const membershipSchema = z.object({
  status: z.literal("active"),
  role: z.enum(roles),
  displayName: z.string().min(1).max(120),
});

export type Staff = { uid: string; name: string; role: Role; workspace: string; demo: boolean; owner?: boolean };

export function canAccess(role: Role, access: "staff" | "manager" | "admin") {
  return access === "staff" || role === "admin" || (access === "manager" && role === "sales_manager");
}

export function isDemoMode(runtime: string | undefined, hasFirebase: boolean) {
  return runtime === "development" && !hasFirebase;
}

export function sameOrigin(requestOrigin: string | null, expectedOrigin: string) {
  return requestOrigin !== null && requestOrigin === expectedOrigin;
}
