import { categories, leadInput, productInput, type Conversation, type InboxRepository, type Lead, type LeadInput, type LeadRepository, type Product, type ProductInput, type ProductRepository } from "./domain";

export const blankLead: LeadInput = {
  name: "", handle: "", contact: "", product: "Oversize T-shirts", priority: "Warm", stage: "New Enquiry",
  assignee: "Unassigned", quantity: "", followUp: "", requirements: "",
};
export const blankProduct: ProductInput = {
  name: "", category: "Oversize T-shirts", description: "", fabric: "", gsm: "", colors: "", sizes: "",
  moq: "", pricing: "", customization: "", catalogue: "", availability: "Unconfigured", active: true, image: "",
};

const leads: LeadInput[] = [
  { ...blankLead, name: "Aarav Shah", handle: "@aarav.demo", product: "Oversize T-shirts", quantity: "80", requirements: "Sampling for a streetwear launch.", assignee: "Mira Desai" },
  { ...blankLead, name: "Diya Patel", handle: "@diya.demo", product: "Custom Embroidery", stage: "Qualified", priority: "Hot", quantity: "120", requirements: "Review placement and artwork for a brand logo.", assignee: "Dev Patel" },
  { ...blankLead, name: "Rohan Mehta", handle: "@rohan.demo", product: "Hoodies", stage: "Follow-up Required", priority: "Hot", quantity: "60", requirements: "Needs fabric options and a design review.", assignee: "Mira Desai" },
  { ...blankLead, name: "Zoya Khan", handle: "@zoya.demo", product: "Polo T-shirts", stage: "Quotation Sent", quantity: "100", requirements: "Uniform order with logo placement.", assignee: "Nisha Rao" },
  { ...blankLead, name: "Kabir Joshi", handle: "@kabir.demo", stage: "On Hold", priority: "Cold", requirements: "Planning next collection.", assignee: "Dev Patel" },
  { ...blankLead, name: "Anaya Shah", handle: "@anaya.demo", stage: "Order Confirmed", priority: "Warm", requirements: "Sample order confirmed.", assignee: "Nisha Rao" },
];
export const sampleLeads: Lead[] = leads.map((lead, i) => ({
  ...lead, id: "sample-lead-" + i, summary: lead.requirements, notes: [], activity: ["Sample enquiry recorded", "Current stage: " + lead.stage],
}));

export const sampleProducts: Product[] = categories.map((category, i) => ({
  ...blankProduct, id: "sample-product-" + i, category, name: category, description: "Demo catalogue entry. Commercial specifications are unconfigured.",
}));
export const sampleCatalogues = [
  { id: "essentials", name: "Apparel essentials", description: "Browse oversize tees, polos and hoodies.", categories: categories.slice(0, 3) },
  { id: "embroidery", name: "Custom embroidery", description: "Browse embroidery and customization.", categories: categories.slice(3) },
];

const conversation = {
  contact: "Unprovided", unread: 0, activity: "Today", notes: [], assignee: "Mira Desai",
  draft: "Thanks for your enquiry. Could you share the quantity and any customization requirements?",
};
export const sampleConversations: Conversation[] = [
  { ...conversation, id: "aarav", name: "Aarav Shah", handle: "@aarav.demo", language: "English", product: "Oversize T-shirts", score: 62, intent: "Exploring samples", mode: "AI Copilot", unread: 1, activity: "8 min",
    summary: "Preparing a first streetwear collection and asking about sampling.", requirements: "Oversize tees for a brand launch",
    messages: [{ id: "a1", direction: "incoming", text: "Hi! I’m planning a streetwear launch. Can you help with oversize tees and sampling?", time: "10:12" }, { id: "a2", direction: "outgoing", text: "Happy to help. Do you have a quantity or a design in mind?", time: "10:14" }, { id: "a3", direction: "incoming", text: "Around 80 pieces. I’m still finalizing the artwork.", time: "10:17" }] },
  { ...conversation, id: "diya", name: "Diya Patel", handle: "@diya.demo", language: "Gujarati", product: "Custom Embroidery", score: 88, intent: "Ready to review quote", mode: "AI Automatic", unread: 2, activity: "24 min", assignee: "Dev Patel",
    summary: "Wants embroidered shirts for her brand; needs a design review.", requirements: "120 pieces; review artwork and placement",
    draft: "કૃપા કરીને લોગો અને અંદાજિત જથ્થો મોકલો જેથી અમારી ટીમ તપાસી શકે.",
    messages: [{ id: "d1", direction: "incoming", text: "નમસ્તે! મારી બ્રાન્ડ માટે લોગો એમ્બ્રોઇડરી કરાવવી છે.", time: "10:01" }, { id: "d2", direction: "incoming", text: "લગભગ ૧૨૦ પીસ જોઈએ છે. આ ડિઝાઇન જોઈ શકશો?", time: "10:03", attachment: "sample-logo-artwork.png" }] },
  { ...conversation, id: "rohan", name: "Rohan Mehta", handle: "@rohan.demo", language: "Roman Gujarati", product: "Hoodies", score: 80, intent: "Evaluating options", mode: "Human Manual", activity: "1 hr",
    summary: "Needs hoodie fabric options and customization review.", requirements: "60 hoodies with custom branding",
    messages: [{ id: "r1", direction: "incoming", text: "Kem cho? 60 hoodies mate fabric options ane logo ni details joiye chhe.", time: "09:20" }, { id: "r2", direction: "outgoing", text: "Tamaru design share karsho? Team review kari shake.", time: "09:28" }] },
  { ...conversation, id: "zoya", name: "Zoya Khan", handle: "@zoya.demo", language: "Hindi", product: "Polo T-shirts", score: 73, intent: "Comparing suppliers", mode: "AI Copilot", assignee: "Nisha Rao",
    summary: "Exploring branded uniforms for a retail team.", requirements: "About 100 polos with logo",
    messages: [{ id: "z1", direction: "incoming", text: "नमस्ते, हमारी टीम के लिए लोगो वाली पोलो टी-शर्ट चाहिए। क्या आप विकल्प भेज सकते हैं?", time: "08:45" }] },
  { ...conversation, id: "kabir", name: "Kabir Joshi", handle: "@kabir.demo", language: "Hinglish", product: "Oversize T-shirts", score: 39, intent: "Early research", mode: "AI Automatic",
    summary: "Researching products and customization for a future launch.", requirements: "Catalogue and customization options",
    messages: [{ id: "k1", direction: "incoming", text: "Hey, brand start kar raha hoon. Oversize tees ka catalogue share kar do please.", time: "08:08" }] },
];

export const mockLeads: LeadRepository = {
  save(records, value, existing) {
    const { name, handle, contact, product, priority, stage, assignee, quantity, followUp, requirements } = value;
    const input = leadInput.parse({ name, handle, contact, product, priority, stage, assignee, quantity, followUp, requirements });
    const duplicate = records.some(lead => lead.id !== existing?.id && ["Order Confirmed", "Lost"].indexOf(lead.stage) < 0 && ["Order Confirmed", "Lost"].indexOf(input.stage) < 0
      && input.handle && lead.handle.toLowerCase() === input.handle.toLowerCase() && lead.product === input.product);
    if (duplicate) throw Error("This customer already has an active opportunity for this product.");
    const saved = {
      ...input, id: existing?.id ?? crypto.randomUUID(), summary: existing?.summary ?? "", notes: existing?.notes ?? [],
      activity: [...(existing?.activity ?? []), existing ? (existing.stage !== input.stage ? "Moved to " + input.stage : "Lead updated") : "Lead created"],
    };
    return existing ? records.map(lead => lead.id === saved.id ? saved : lead) : [saved, ...records];
  },
};

export const mockProducts: ProductRepository = {
  save(records, value, existing) {
    const input = productInput.parse(value);
    const saved = { ...input, id: existing?.id ?? crypto.randomUUID() };
    return existing ? records.map(product => product.id === saved.id ? saved : product) : [saved, ...records];
  },
};

export const mockInbox: InboxRepository = {
  recordReply(thread, text, attachment) {
    const trimmed = text.trim();
    if (trimmed.length > 1000 || !trimmed && !attachment) return thread;
    return { ...thread, messages: [...thread.messages, { id: crypto.randomUUID(), direction: "outgoing", text: trimmed, time: "Just now", attachment }] };
  },
};
