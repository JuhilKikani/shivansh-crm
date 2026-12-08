import { AuthForm } from "@/components/auth-form";
import { firebaseConfig } from "@/lib/firebase/config";
import { demoMode } from "@/lib/firebase/session";

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ oobCode?: string; mode?: string }> }) {
  const query = await searchParams;
  return <AuthForm mode="reset" resetCode={query.mode === "resetPassword" && typeof query.oobCode === "string" ? query.oobCode : undefined} demo={demoMode} configured={Boolean(firebaseConfig)} />;
}
