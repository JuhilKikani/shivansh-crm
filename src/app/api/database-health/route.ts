import { crmIdentity } from "@/lib/firebase/crm-auth";
import { crmJson, crmResponse } from "@/lib/firebase/crm-response";

export function GET(request: Request) {
  return crmResponse(async () => {
    const context = await crmIdentity(request, false);
    await context.root.get();
    return crmJson({ firestore: "Connected" });
  });
}
