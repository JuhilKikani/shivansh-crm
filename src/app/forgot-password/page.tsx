import { AuthForm } from "@/components/auth-form";
import { firebaseConfig } from "@/lib/firebase/config";
import { demoMode } from "@/lib/firebase/session";

export default function ForgotPassword() {
  return <AuthForm mode="forgot" demo={demoMode} configured={Boolean(firebaseConfig)} />;
}
