import { AuthForm } from "@/components/auth-form";
import { firebaseConfig, googleEnabled } from "@/lib/firebase/config";
import { demoMode } from "@/lib/firebase/session";

export default function Login() {
  return <AuthForm mode="login" demo={demoMode} configured={Boolean(firebaseConfig)} google={googleEnabled} />;
}
