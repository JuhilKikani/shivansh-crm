import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return <main className="loading-page" aria-busy="true"><span className="sr-only">Loading workspace</span><Skeleton /><Skeleton /><Skeleton /></main>;
}
