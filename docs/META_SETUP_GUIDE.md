# Meta Developer setup

Begin with Shivansh Embro. In the Instagram mobile app, open your Embro profile, then open Settings and activity and find Account type and tools or the professional account controls. Confirm the account is currently Business or Creator. Record the visible username for the account confirmation screen. Use your private Instagram session.

After this check, select the existing app in the Meta App Dashboard if it supports Instagram API with Instagram Login. Otherwise select the Instagram API use case and add the Instagram product. Use the app's Instagram-specific app ID and secret. Add the account and any required testers under the Instagram setup or app roles and have testers accept their invitations. Standard Access applies to eligible owned or managed accounts added to the app. Confirm the actual access level listed by Meta per permission. [Create an Instagram app](https://developers.facebook.com/documentation/instagram-platform/create-an-instagram-app) ? [Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login)

Set the exact OAuth redirect to `https://<approved-host>/api/integrations/instagram/callback` and set the same host in `APP_ORIGIN`. Use the three requested Instagram Business scopes from the authorization guide. The webhook endpoint is `https://<approved-host>/api/integrations/instagram/webhook`. Set the privately generated verify token and subscribe to documented fields for the approved scope. Configure the account subscription after authorization. Start with outbound disabled.

Sign into the CRM through the approved HTTPS origin, select Embro, open Integrations and authorize the matching professional account through Meta. Compare the account shown by Meta with the company confirmation card before confirming. Test the connection and request approval for a bounded history import and controlled test participants. Connect Blanks only after first-account verification and separate owner approval. [Instagram API with Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login)

## Shivansh CRM's current Meta app

The new app offers Unified Login. Its managing portfolio is Shivansh Embro and the portfolio owns the professional Instagram account. Use the configuration already created in the dashboard. Verify the requested assets and permissions in Preview. Use `instagram_basic`, `instagram_manage_messages` and `instagram_manage_comments` for this pilot. Publishing and advertising are outside scope. Share only the intended professional account during authorization.

Register the exact `https://<approved-host>/api/integrations/instagram/callback` URL after a stable, owner-approved HTTPS origin is ready. Use the Meta app credentials, existing Unified Login configuration ID and Graph API v27.0 in the private runtime configuration. [Meta setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)

## Phase 3A.1 live preflight

The existing Embro Unified Login app and v27.0 grant passed the profile and credential checks. Meta reported the `messages` subscription during the controlled DM test. Before enabling the `comments` field, confirm the approved Reel belongs to the authorized account and restrict the local callback to the approved tester and exact comment. Keep the existing callback and redirect while the temporary hostname is healthy. If it changes, register the new OAuth redirect and verify the new Webhook Callback URL in the same Meta app.
