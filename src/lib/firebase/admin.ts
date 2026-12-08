import "server-only";

import { applicationDefault, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { z } from "zod";
import { emulatorClient, firebaseConfig } from "./config";

const schema = z.object({
  projectId: z.string().regex(/^[a-z][a-z0-9-]+$/),
  workspace: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).default("shivansh-development"),
  appOrigin: z.url().optional(),
});

export function adminContext() {
  const env = schema.parse({
    projectId: process.env.FIREBASE_PROJECT_ID,
    workspace: process.env.FIREBASE_WORKSPACE_ID,
    appOrigin: process.env.APP_ORIGIN || undefined,
  });
  const emulator = process.env.FIREBASE_USE_EMULATORS === "true";
  if (!firebaseConfig || firebaseConfig.projectId !== env.projectId || emulatorClient !== emulator) {
    throw new Error("Firebase configuration mismatch");
  }
  if (emulator) {
    if (process.env.NODE_ENV !== "development" || !env.projectId.startsWith("demo-")
      || process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:19099"
      || process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080") {
      throw new Error("Invalid emulator configuration");
    }
  } else if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST || process.env.STORAGE_EMULATOR_HOST || process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    throw new Error("Emulator environment is not enabled");
  }
  const origin = env.appOrigin ? new URL(env.appOrigin) : null;
  if (env.appOrigin && origin?.origin !== env.appOrigin) throw new Error("APP_ORIGIN must be an origin");
  if (process.env.NODE_ENV === "production" && origin?.protocol !== "https:") throw new Error("HTTPS APP_ORIGIN is required");
  const app = getApps().length ? getApp() : initializeApp({
    projectId: env.projectId,
    ...(emulator ? {} : { credential: applicationDefault() }),
  });
  return { auth: getAuth(app), db: getFirestore(app), bootstrapWorkspace: env.workspace, projectId: env.projectId, emulator,
    origin: origin?.origin ?? "http://localhost:3000" };
}
