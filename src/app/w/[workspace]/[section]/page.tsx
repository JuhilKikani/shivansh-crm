import { WorkspacePage, type SectionQuery } from "@/features/workspace-page";

export default async function Page({ params, searchParams }: { params: Promise<{ workspace: string; section: string }>; searchParams: Promise<SectionQuery> }) {
  const { workspace, section } = await params;
  return <WorkspacePage section={section} workspace={workspace} searchParams={searchParams} />;
}
