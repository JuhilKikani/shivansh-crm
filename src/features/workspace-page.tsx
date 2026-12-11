import { notFound } from "next/navigation";
import { DemoFollowUps } from "@/features/crm-followups";
import { FirebaseCrm } from "@/features/firebase-crm";
import { IntegrationOperations } from "@/features/integration-operations";
import { InstagramConnection } from "@/features/instagram-connection";
import { instagramConfig } from "@/lib/integrations/instagram/config";
import { DatabaseHealth } from "@/features/database-health";
import { storageEnabled } from "@/lib/firebase/storage-config";
import { adminContext } from "@/lib/firebase/admin";
import { schemas } from "@/lib/crm/resources";
import { channelNames, normalizedComment } from "@/lib/integrations/channels";
import { AiProviders, Playground, Training } from "@/features/ai";
import { Dashboard } from "@/features/dashboard";
import { Inbox } from "@/features/inbox";
import { Leads } from "@/features/leads";
import { Products } from "@/features/products";
import { AutomationPreferences, Auxiliary, InstagramSettings, OfflineComments } from "@/features/settings";

import { requireStaff, requireWorkspace, sessionUid } from "@/lib/firebase/session";
import { listMemberships } from "@/lib/firebase/workspaces";
import { editableCompany } from "@/lib/firebase/company-repository";
import { companyProfile } from "@/lib/crm/company";
import { CompanyProfilePage, ManageCompanies } from "@/features/companies";
import { WorkspaceLink } from "@/components/workspace-links";
import { redirect } from "next/navigation";
import { navItems } from "@/lib/navigation";

export type SectionQuery = { thread?: string; id?: string; assigned?: string; instagramDraft?: string };

export async function WorkspacePage({ section, workspace, searchParams }: { section: string; workspace?: string; searchParams: Promise<SectionQuery> }) {
  if (section === "companies" && workspace) {
    const memberships = await listMemberships(await sessionUid());
    if (!memberships.find(member => member.staff.workspace === workspace)?.staff.owner) redirect("/unauthorized");
    return <ManageCompanies active={workspace} companies={memberships.map(member => ({ ...member.summary, role: member.staff.role,
      revision: Number(member.company.get("companyRevision") ?? 0) }))} />;
  }
  const item = navItems.find(entry => entry.id === section);
  if (!item) notFound();
  const staff = await requireStaff(item.access, workspace);
  if (!staff.demo && workspace) {
    if (section === "company-profile") {
      const member = await requireWorkspace(workspace);
      const settings = await member.root.collection("settings").doc("workspace").get();
      return <CompanyProfilePage profile={editableCompany(member, settings.get("timezone"))} workspace={workspace} revision={Number(member.company.get("companyRevision") ?? 0)} />;
    }
    if (section === "comments") {
      const { root } = await requireWorkspace(workspace);
      const [latest, accounts] = await Promise.all([root.collection("socialComments").orderBy("createdAt", "desc").limit(50).get(),
        root.collection("socialAccounts").limit(50).get()]);
      const accountNames = new Map(accounts.docs.map(doc => [doc.id, String(doc.get("username") || doc.get("name") || doc.id)]));
      const media = { post: "Posts", reel: "Reels", short: "Shorts", video: "Videos", other: "Other" };
      return <OfflineComments instagramReplies={staff.role !== "sales_executive" && Boolean(instagramConfig()?.outboundEnabled)} instagramLeads={staff.role !== "sales_executive"} comments={latest.docs.flatMap(doc => {
        const stored = doc.data();
        if (stored.deleted) return [];
        const fields = Object.fromEntries(Object.keys(normalizedComment.shape).filter(key => key in stored).map(key => [key, stored[key]]));
        const comment = normalizedComment.safeParse(fields);
        if (!comment.success || comment.data.workspaceId !== workspace) return [];
        const value = comment.data;
        return [{ id: doc.id, name: value.displayName || value.username || "Channel customer", platform: channelNames[value.platform],
          media: media[value.mediaType], text: value.text, account: accountNames.get(value.accountId), mediaId: value.mediaId,
          time: value.occurredAt, parent: value.parentCommentId, privateEligible: typeof stored.providerCreatedAt === "string" &&
            ["reel", "post"].includes(value.mediaType) && Date.parse(stored.providerCreatedAt) + 7 * 86400000 > latest.readTime.toMillis(), status: value.replyStatus === "replied" ? "Replied" : "Unreplied" }];
      })} />;
    }
    if (section === "playground") return <Playground />;
    const { id, thread, assigned, instagramDraft } = await searchParams;
    const { db, projectId, emulator } = adminContext();
    if (section === "integrations") return <><InstagramSettings cloud /><InstagramConnection workspace={workspace} draftId={typeof instagramDraft === 'string' ? instagramDraft : undefined} /><IntegrationOperations workspace={workspace} /><DatabaseHealth staff={staff} projectId={projectId} emulator={emulator} storage={storageEnabled()} /></>;
    const settings = await db.doc("workspaces/" + staff.workspace + "/settings/workspace").get();
    if (section === "ai-providers" || section === "automations") {
      const config = Object.fromEntries(Object.keys(schemas.settings.shape).filter(key => settings.get(key) !== undefined).map(key => [key, settings.get(key)]));
      const preferences = settings.exists ? { ...config, id: settings.id, revision: Number(settings.get("revision") ?? 0) } : null;
      return section === "ai-providers" ? <AiProviders preferences={preferences} /> : <AutomationPreferences preferences={preferences} />;
    }
    const value = settings.get("timezone");
    const zone = schemas.settings.shape.timezone.safeParse(value);
    return <>{section === "settings" && <><WorkspaceLink className="button outline" href="/company-profile">Company Profile</WorkspaceLink><DatabaseHealth staff={staff} projectId={projectId} emulator={emulator} storage={storageEnabled()} /></>}<FirebaseCrm section={section} role={staff.role} zone={zone.success ? zone.data : "Asia/Kolkata"} assigned={typeof assigned === "string" ? assigned : undefined} recordId={typeof id === "string" ? id : typeof thread === "string" ? thread : undefined} storage={storageEnabled()} /></>;
  }

  switch (section) {
    case "company-profile": return <CompanyProfilePage profile={companyProfile.parse({ name: "Demo Company", slug: "demo-company" })} workspace="demo" revision={0} demo />;
    case "settings": return <><DatabaseHealth staff={staff} /><Auxiliary page={section} /></>;
    case "dashboard": return <Dashboard />;
    case "analytics": return <Dashboard analytics />;
    case "inbox": {
      const { thread } = await searchParams;
      return <Inbox initialThread={typeof thread === "string" ? thread : undefined} />;
    }
    case "leads": return <Leads />;
    case "followups": return <DemoFollowUps />;
    case "products": return <Products />;
    case "catalogues": return <Products catalogueOnly />;
    case "training": return <Training />;
    case "knowledge": return <Training knowledge />;
    case "playground": return <Playground />;
    case "ai-providers": return <AiProviders />;
    case "comments": return <OfflineComments demo />;
    case "integrations": return <InstagramSettings />;
    default: return <Auxiliary page={section} />;
  }
}
