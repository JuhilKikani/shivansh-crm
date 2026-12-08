export function classifyBackendError(error: unknown) {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  const detail = typeof message === "string" ? message : "";
  if ([9, "FAILED_PRECONDITION", "failed-precondition"].includes(code as number | string)
      && /requires an index|index is currently building/i.test(detail)) {
    return { status: 503, code: "FIRESTORE_INDEX_REQUIRED", message: "A required Firestore index is missing or still building. Contact your workspace administrator." };
  }
  switch (code) {
    case 7: case "PERMISSION_DENIED": case "permission-denied":
      return { status: 503, code: "FIREBASE_PERMISSION_DENIED", message: "The server cannot access the workspace database. Contact your workspace administrator." };
    case 16: case "UNAUTHENTICATED": case "unauthenticated": case "app/invalid-credential":
      return { status: 503, code: "FIREBASE_CREDENTIALS", message: "The server could not authenticate with Firebase. Contact your workspace administrator." };
    case 8: case "RESOURCE_EXHAUSTED": case "resource-exhausted":
      return { status: 429, code: "FIRESTORE_LIMIT", message: "Firestore quota or a service limit was reached. Try again later." };
    case 3: case "INVALID_ARGUMENT": case "invalid-argument":
      return { status: 500, code: "FIRESTORE_QUERY_INVALID", message: "The database rejected this query. Contact your workspace administrator." };
    case 5: case "NOT_FOUND": case "not-found":
      return { status: 503, code: "FIRESTORE_DATABASE_NOT_FOUND", message: "The workspace database could not be reached. Contact your workspace administrator." };
    default:
      return { status: 503, code: "FIREBASE_UNAVAILABLE", message: "The CRM service is unavailable. Try again or contact your workspace administrator." };
  }
}
