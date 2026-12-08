"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, inMemoryPersistence, setPersistence } from "firebase/auth";
import { emulatorClient, firebaseConfig } from "./config";

export async function authClient() {
  if (!firebaseConfig || (emulatorClient && process.env.NODE_ENV === "production")) {
    throw new Error("Firebase sign-in is unavailable.");
  }
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  if (emulatorClient && !auth.emulatorConfig) {
    connectAuthEmulator(auth, "http://127.0.0.1:19099", { disableWarnings: true });
  }
  await setPersistence(auth, inMemoryPersistence);
  return auth;
}
