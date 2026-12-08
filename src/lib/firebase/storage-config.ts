import "server-only";

export function storageEnabled() {
  return process.env.CRM_STORAGE_ENABLED === "true";
}
