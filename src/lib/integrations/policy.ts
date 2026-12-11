import { plannedCapabilities, type ConnectedAccount } from "./channels";

export type OutgoingKind = "sendPrivate" | "replyPublic" | "privateCommentReply" | "templates";
export type Decision = { code: "allowed" | "denied" | "permission_required" | "template_required" | "human_required" | "unsupported" | "not_configured"; reason: string };
export type SendContext = {
  account: ConnectedAccount; action: OutgoingKind; actor: "human" | "automatic"; workspaceActive: boolean;
  emergencyStop: boolean; optedOut: boolean; rateLimited: boolean; humanTakeover: boolean;
  automationEnabled: boolean; platformAutomation: boolean; accountAutomation: boolean;
  providerDecision?: Decision;
};
// The caller supplies the current policy verdict from its verified platform implementation.
export function evaluateSend(input: SendContext): Decision {
  if (!plannedCapabilities[input.account.platform].includes(input.action)) return { code: "unsupported", reason: "The platform does not support this action." };
  if (input.workspaceActive !== true || input.account.revokedAt || input.account.status !== "connected" || input.emergencyStop !== false ||
    input.optedOut !== false || input.rateLimited !== false) return { code: "denied", reason: "Workspace, account or customer controls block this action." };
  if (!input.account.enabledCapabilities.includes(input.action)) return { code: "permission_required", reason: "The account lacks this capability." };
  if (input.actor === "automatic" && (input.automationEnabled !== true || input.platformAutomation !== true ||
    input.accountAutomation !== true || input.humanTakeover !== false)) return { code: "human_required", reason: "Current automation or takeover controls require a human." };
  return input.providerDecision ?? { code: "not_configured", reason: "A verified platform policy is required." };
}
