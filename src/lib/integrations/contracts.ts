export const providerNames = ["OpenAI", "Anthropic Claude"] as const;
export type Provider = (typeof providerNames)[number];
export type Model = { id: string; label: string; thinking: string[]; temperature: boolean; maxTokens: number };
export type AiRoute = { provider: Provider | "Unconfigured"; model: string; thinking: string; tokens: string; temperature: string };
export type Preview = { text: string; qualified: boolean; catalogue: string; tokens: number; latency: number; estimatedCost: number };

export interface ProviderPreviewService {
  listModels(provider: Provider): Model[];
  checkConnection(): { code: "SIMULATED"; message: string };
  preview(provider: Provider, message: string): Preview;
}
export type InstagramSettings = {
  status: "Not Connected"; account: null; webhook: "Inactive"; permissions: "Not granted";
  lastSync: null; messages: "Unavailable"; comments: "Unavailable"; error: null;
};
export interface InstagramSettingsReader { getStatus(): InstagramSettings; }
