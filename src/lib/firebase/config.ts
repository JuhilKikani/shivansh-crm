import { z } from "zod";

const options = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || undefined,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const schema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().regex(/^[a-z][a-z0-9-]+$/),
  messagingSenderId: z.string().regex(/^\d+$/).optional(),
  appId: z.string().min(1),
});

export const firebaseRequested = Object.values(options).some(Boolean);
export const emulatorClient = process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true";
export const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true";
export const firebaseConfig = schema.safeParse(options).data;
