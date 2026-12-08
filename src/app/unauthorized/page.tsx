import Link from "next/link";
import { Empty } from "@/components/ui/primitives";

export default function Unauthorized() {
  return <main className="center-page"><Empty title="Access restricted" description="This page requires a staff invitation or a different workspace role." error /><Link className="button primary" href="/login">Return to sign-in</Link></main>;
}
