"use client";

import { Button, Empty } from "@/components/ui/primitives";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="center-page"><Empty title="The workspace could not load" description="Try again to reload this screen." error /><Button onClick={reset}>Try again</Button></main>;
}
