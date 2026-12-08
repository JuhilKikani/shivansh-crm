# Product requirements

## Audience and outcome

Shivansh Embro serves clothing brand owners, startup founders, retailers, wholesalers and entrepreneurs. Salespeople need one place to respond, capture requirements and follow opportunities to order confirmation. Administrators need to manage approved commercial information, the sales team, Meta and AI settings. Customers communicate in Gujarati, Hindi, English, Hinglish and Roman Gujarati.

## Modules and completion signals

| Module | Acceptance outcome |
| --- | --- |
| Dashboard | Staff can see unanswered enquiries, due follow-ups, leads and connection or automation status. |
| Instagram Live Inbox | Staff can browse available history and incoming messages, filter and assign threads, add internal notes and send eligible replies. |
| Lead Management CRM | Staff can view a shared pipeline, update status, reschedule follow-ups and link an enquiry to a single active opportunity. |
| Comments Management | Staff can filter post and Reel comments, see current status and send eligible public replies. |
| Comment-to-DM | Admins can configure post or Reel scope, keyword and approved reply. The eligible comment receives at most one private reply through the app. |
| Product Catalogue | Staff can browse products and share approved media or links. Admins manage publication and versions. |
| AI Training Studio | Admins edit instructions and handoff rules, review examples and compare sandbox responses with latency, usage and cost. |
| Business Knowledge Base | Staff can find approved terms. Admins draft, review, publish and restore facts, FAQs, shipping, payment, MOQ and pricing rules. |
| AI Provider and Model Management | Admins manage OpenAI and Claude credentials and connection status, refresh models, validate configurations, switch active routes and restore non-secret versions. |
| Automation Settings | Admins manage rules, guardrails and the emergency AI switch. Salespeople manage allowed conversation modes. |
| Sales Team Management | Admins invite or deactivate staff, assign roles and review assignments. |
| Analytics and Reports | Staff can inspect lead funnel, sources, follow-ups and orders by date. Admins can inspect AI accuracy review and handoff outcomes. |
| Integration Settings | Admins connect Meta, monitor account, subscription and token status, synchronize available history and disconnect. |
| AI Usage and Cost Monitoring | Admins can segment attempts, latency, token usage and estimates by provider and model and define daily and monthly limits. |
| Security and Audit Logs | Admins can review credential, role, policy, model, fallback and deletion events with actor, timestamp and version. |
| Notification Center | Staff receive assignment, qualified lead, takeover and follow-up notices. Admins receive budget and integration alerts. |

## Sales workflow

A message or comment enters the inbox. A salesperson or the validated AI workflow records requirements and opens or updates an opportunity. Capture name, Instagram username and scoped ID, optional phone or WhatsApp, brand, city, product, quantity, fabric, GSM, embroidery, customization, budget, expected timeline, language, intent, score, priority, summary, owner, source and follow-up date. Preserve customer wording and provenance for extracted values. Salespeople control quotation, negotiation, order and loss decisions.

Pipeline stages are New Enquiry, Qualified, Assigned, Quotation Sent, Negotiation, Follow-up Required, Order Confirmed, Lost and On Hold. Cold, Warm and Hot are separate lead priorities. Use order confirmation and lost as terminal by default. A reopening must recheck active-opportunity uniqueness. Assignment and priority also have independent fields.

Every conversation supports AI Automatic, AI Copilot and Human Manual. Copilot prepares drafts for explicit human send. Manual mode persists until authorized staff resume AI. Manual CRM, catalogue and human Instagram replies within platform policy work with zero AI credentials.

## Measurement and owner inputs

Define first response time from inbound to first channel-accepted response and distinguish AI from human. Track unanswered enquiry rate, qualification and handoff rates, lead-to-order rate by enquiry cohort, stage movement, overdue follow-ups, AI draft acceptance and estimated cost per conversation and qualified lead. Validate baseline and targets during the pilot.

Business owners supply approved language examples, contacts, product assets, prices, MOQ, GSM, availability, shipping and payment rules, lead scoring and assignment policy. Confirm retention, team visibility, privacy requirements, reporting timezone and pilot success thresholds. See [open decisions](PROGRESS.md).

## Phase 2.4 company and channel foundation

Shivansh CRM serves multiple companies through one sign-in. Shivansh Embro provides embroidery, DTF printing, screen printing and puff printing. Shivansh Blanks sells plain garments for dispatch. Profiles, CRM records, AI preferences, knowledge and integrations are separate. Supported customer language preferences include Gujarati, Roman Gujarati, Hindi, Hinglish, English and mixed languages. Instagram, Facebook, WhatsApp Business and YouTube integration work follows the [staged roadmap](DEVELOPMENT_ROADMAP.md).
