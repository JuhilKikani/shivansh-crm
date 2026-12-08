import Link from "next/link";
import { Empty } from "@/components/ui/primitives";

export default function NotFound() {
  return <main className="center-page"><Empty title="Page not found" description="This workspace page is unavailable." /><Link className="button primary" href="/dashboard">Back to dashboard</Link></main>;
}
