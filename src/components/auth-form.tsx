"use client";

import Link from "next/link";
import { useState } from "react";
import { GoogleAuthProvider, confirmPasswordReset, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from "firebase/auth";
import { useForm } from "react-hook-form";
import { Brand } from "@/components/brand";
import { Button, Field, Input } from "@/components/ui/primitives";
import { authClient } from "@/lib/firebase/client";

class SignInError extends Error {}

export function AuthForm({ mode, demo, configured, google, resetCode }: {
  mode: "login" | "forgot" | "reset"; demo: boolean; configured: boolean; google?: boolean; resetCode?: string;
}) {
  const { register, handleSubmit } = useForm<{ email: string; password: string }>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setMessage("");
    try { await action(); } catch (error) {
      setMessage(error instanceof SignInError ? error.message : "We couldn't complete this request. Check the details and try again.");
    } finally { setPending(false); }
  }
  async function exchange(user?: User) {
    try {
      if (user && !user.emailVerified) {
        setNeedsVerification(true);
        throw new SignInError("Verify your email before signing in to the workspace.");
      }
      const response = await fetch("/api/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user ? { idToken: await user.getIdToken() } : { demo: true }),
      });
      if (!response.ok) throw new SignInError((await response.json()).message);
    } finally {
      if (user) await signOut(await authClient()).catch(() => undefined);
    }
    window.location.replace(window.location.origin + "/dashboard");
  }
  const requestVerification = handleSubmit(values => run(async () => {
    const auth = await authClient();
    const { user } = await signInWithEmailAndPassword(auth, values.email, values.password);
    try {
      if (user.emailVerified) {
        setNeedsVerification(false);
        setMessage("Email already verified. Sign in after your workspace membership is ready.");
        return;
      }
      await sendEmailVerification(user);
      setVerificationSent(true);
      setMessage("Verification email sent. Open the link in your inbox, then return here to sign in.");
    } finally { await signOut(auth); }
  }));
  const title = mode === "login" ? "Sign in to your workspace" : mode === "forgot" ? "Reset your password" : "Choose a new password";
  return <main className="center-page"><div className="card auth-card">
    <Brand /><h1>{title}</h1>
    <p className="muted">{demo ? "Local demo with synthetic data." : "For invited company staff."}</p>
    {message && <p role={done || verificationSent ? "status" : "alert"} className={done || verificationSent ? "muted" : "form-error"}>{message}</p>}
    {demo && mode === "login" && <Button variant="primary" disabled={pending} onClick={() => run(() => exchange())}>Open demo workspace</Button>}
    {demo && mode !== "login" && <p>Password reset is available with Firebase authentication.</p>}
    {!demo && !configured && <p role="status">Firebase authentication is unavailable in this environment.</p>}
    {!demo && configured && !done && <form className="stack" onSubmit={handleSubmit(values => run(async () => {
      const auth = await authClient();
      if (mode === "login") {
        setVerificationSent(false);
        return exchange((await signInWithEmailAndPassword(auth, values.email, values.password)).user);
      }
      if (mode === "forgot") {
        await sendPasswordResetEmail(auth, values.email).catch(error => {
          if (error.code !== "auth/user-not-found") throw error;
        });
        setMessage("If an eligible account exists, a reset email has been requested.");
      } else {
        if (!resetCode) throw new SignInError("Open the password reset link from your email.");
        await confirmPasswordReset(auth, resetCode, values.password);
        setMessage("Password updated. You can sign in now.");
      }
      setDone(true);
    }))}>
      {mode !== "reset" && <Field label="Work email"><Input type="email" autoComplete="email" required {...register("email")} /></Field>}
      {mode !== "forgot" && <Field label={mode === "reset" ? "New password" : "Password"}><Input type="password" autoComplete={mode === "reset" ? "new-password" : "current-password"} minLength={mode === "reset" ? 8 : undefined} required {...register("password")} /></Field>}
      <Button type="submit" variant="primary" disabled={pending}>{pending ? "Please wait…" : mode === "login" ? "Sign in" : mode === "forgot" ? "Request reset email" : "Update password"}</Button>
      {mode === "login" && needsVerification && <Button onClick={() => void requestVerification()} disabled={pending || verificationSent}>Send verification email</Button>}
      {mode === "login" && google && <Button disabled={pending} onClick={() => run(async () => exchange((await signInWithPopup(await authClient(), new GoogleAuthProvider())).user))}>Sign in with Google</Button>}
    </form>}
    {mode !== "login" ? <Link href="/login">Back to sign-in</Link> : !demo && <Link href="/forgot-password">Forgot password?</Link>}
  </div></main>;
}
