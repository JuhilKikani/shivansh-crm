import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { expect, it, vi } from "vitest";
import { accountRecord } from "@/lib/integrations/channels";
import { registerVerifiedAccount, routeVerifiedAccount } from "@/lib/firebase/social-routing";

vi.mock("server-only", () => ({}));

it("claims a provider account once and routes only to an active matching account", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:18080");
  const app = initializeApp({ projectId: "demo-shivansh" }, "phase24-routing");
  const db = getFirestore(app);
  const first = db.doc("workspaces/routing-a");
  const second = db.doc("workspaces/routing-b");
  try {
    await Promise.all([first.set({ status: "active" }), second.set({ status: "active" })]);
    const account = accountRecord.parse({ workspaceId: first.id, accountId: "inst-a", platform: "instagram",
      externalAccountId: "test-instagram", name: "Synthetic account", status: "connected", enabledCapabilities: ["receivePrivate"] });
    const competing = { ...account, workspaceId: second.id, accountId: "inst-b" };
    const result = await Promise.allSettled([registerVerifiedAccount(db, account), registerVerifiedAccount(db, competing)]);
    expect(result.filter(item => item.status === "fulfilled")).toHaveLength(1);
    const winner = result[0].status === "fulfilled" ? account : competing;
    await registerVerifiedAccount(db, winner);
    expect(await routeVerifiedAccount(db, "instagram", "test-instagram")).toMatchObject({ workspaceId: winner.workspaceId, accountId: winner.accountId });
    expect(await routeVerifiedAccount(db, "facebook", "test-instagram")).toBeNull();
    expect(await routeVerifiedAccount(db, "instagram", "unknown")).toBeNull();
    await expect(registerVerifiedAccount(db, { ...winner, platform: "youtube", enabledCapabilities: ["sendPrivate"] })).rejects.toThrow(/unsupported/i);
    const selected = db.collection("workspaces").doc(winner.workspaceId);
    await selected.update({ status: "archived" });
    expect(await routeVerifiedAccount(db, "instagram", "test-instagram")).toBeNull();
  } finally { await deleteApp(app); }
});
