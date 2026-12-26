# Install Pixel Minds and enable Web Push

The PWA installs from the HTTPS site. Choose **Install Pixel Minds** on the home page or visit
`/install`. Chrome and Edge offer a native prompt when eligible. On iOS or iPadOS 16.4+
open the site in Safari, select **Share → Add to Home Screen**, then launch the installed app.
Use **Notifications** or **Settings → Device notifications** to opt in separately on each device.
If permission is denied, allow notifications in site settings and reload.

## Configure a staging deployment first

1. Apply [the inbox and push migration](../supabase/migrations/20261217120000_inbox_web_push.sql)
   in the staging Supabase SQL editor after the existing migrations. It adds dismissal state,
   a private device table and scoped database functions. It does not send or clear existing alerts.
2. Run `npm ci` and then `npx web-push generate-vapid-keys` once in a private terminal.
   Save the pair securely. Generate a separate random webhook secret with `openssl rand -hex 32`.
   Do not commit the values, paste them into chat, or use a VITE_ prefix for secrets.
3. In Vercel, configure the following for that deployment and rebuild. Use the same project
   for the existing public client configuration and the server. Keep preview and production separate.

| Server environment variable | Value |
| --- | --- |
| SUPABASE_URL | Project URL. VITE_SUPABASE_URL is also supported. |
| SUPABASE_SERVICE_ROLE_KEY | Server-only service role key. SUPABASE_SECRET_KEY is also supported. |
| VAPID_PUBLIC_KEY | Generated public key |
| VAPID_PRIVATE_KEY | Matching private key |
| VAPID_SUBJECT | A monitored mailto: address for the site operator |
| PUSH_WEBHOOK_SECRET | The random secret from step 2 |

4. In **Supabase → Database → Webhooks**, enable webhooks and create one webhook on
   **public.user_notifications**, **INSERT only**. Use **POST** to the final HTTPS origin
   plus `/api/web-push` (avoid redirects), timeout 10000 ms. Set headers
   `Content-Type: application/json` and `x-push-secret` to the same webhook secret.
   Use the default Supabase record payload. Do not attach the webhook to the shared
   notifications table or to updates. The URL must accept authenticated webhook traffic
   without a Vercel login page.
5. Check that GET `/api/web-push` returns only a public key. A 503 means the server is missing
   configuration. A plain Vite preview serves static files and cannot run the Vercel function.
   Sign in with two staging users. Enable alerts only for the first and close the app.
   Send a test notification only to that account through the admin UI. Check the device alert,
   tap it to open the inbox, then disable alerts and repeat. Check **Clear read**, **Clear all**
   and single dismissals after reload. Verify the other recipient still has their own copy.
6. Repeat the verified steps with production-specific settings only when ready to release.
   Apply the migration before deploying the frontend. Keep the VAPID pair stable across releases.

## Behavior and troubleshooting

- The sender looks up the delivery ID in Supabase. It ignores webhook-supplied text and URLs.
  Only unread, visible items for active accounts and current sessions qualify. Each account
  can have ten devices. Expired endpoints returning 404 or 410 are removed.
- Alerts are best effort. The push service can queue messages for 15 minutes. Delivery depends
  on the browser, network, OS settings and battery restrictions. There is no server retry queue.
  The inbox remains available if push fails. Do not include sensitive content in notification previews.
- Check webhook history for 401 (secret mismatch), 400 (wrong event), or 502 (database or
  push service failure). Test on a real HTTPS device before rollout. To pause sending, disable the webhook.
- Run `npm test` for offline checks. The in-memory SQL tests simulate users and sessions
  without connecting to a Supabase project.
