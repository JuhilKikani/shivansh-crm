import type { InstagramSettingsReader, Model, Provider, ProviderPreviewService } from "./contracts";

const fixtures: Record<Provider, Model[]> = {
  OpenAI: [{ id: "sample-openai-chat", label: "Sample conversational model", thinking: ["Provider default", "None", "Low"], temperature: true, maxTokens: 4096 },
    { id: "sample-openai-reasoning", label: "Sample reasoning model", thinking: ["Provider default", "Low", "Medium", "High"], temperature: false, maxTokens: 8192 }],
  "Anthropic Claude": [{ id: "sample-claude-chat", label: "Sample conversational model", thinking: ["Provider default", "Adaptive"], temperature: false, maxTokens: 8192 }],
};

export const previewProviders: ProviderPreviewService = {
  listModels(provider) { return fixtures[provider].map(model => ({ ...model, thinking: [...model.thinking] })); },
  checkConnection() { return { code: "SIMULATED", message: "Network check is disabled in Phase 1. No provider was contacted." }; },
  preview(provider, message) {
    const language = /[\u0a80-\u0aff]/.test(message) ? "gu" : /[\u0900-\u097f]/.test(message) ? "hi" : "en";
    const examples = {
      gu: ["કૃપા કરીને જથ્થો અને ડિઝાઇનની વિગતો મોકલો.", "તમને કયા પ્રકારની કસ્ટમાઇઝેશન જોઈએ છે?"],
      hi: ["कृपया मात्रा और डिज़ाइन की जानकारी साझा करें।", "आपको किस तरह की कस्टमाइज़ेशन चाहिए?"],
      en: ["Could you share your target quantity and artwork requirements?", "Which product and customization options are you considering?"],
    };
    const index = provider === "OpenAI" ? 0 : 1;
    const catalogue = /embroider|એમ્બ્રોઇડરી|कढ़ाई/i.test(message) ? "Custom embroidery" : "Apparel essentials";
    return { text: examples[language][index], qualified: /\d{2,}/.test(message), catalogue,
      tokens: 45 + Math.ceil(message.length / 4) + index * 9, latency: 280 + index * 73, estimatedCost: .0004 + index * .0002 };
  },
};
export const mockInstagram: InstagramSettingsReader = {
  getStatus() {
    return { status: "Not Connected", account: null, webhook: "Inactive", permissions: "Not granted",
      lastSync: null, messages: "Unavailable", comments: "Unavailable", error: null };
  },
};
