# Install Pixel Minds and enable Web Push

The PWA installs from the HTTPS site. Choose **Install Pixel Minds** in the footer or visit
`/install`. Chrome and Edge offer a native prompt when eligible. On iOS or iPadOS 16.4+
open the site in Safari, select **Share → Add to Home Screen**, then launch the installed app.
The site offers installation once per page load until installation is detected. Dismissing
the offer lasts through in-app navigation. On the installed app,
signed-in users can tap **Enable notifications** and accept the phone’s permission
request. This subscribes and registers the device immediately. Neither the website
nor a test alert is required. **Notifications** and **Settings → Device notifications**
offer the same control.

If permission was already granted, the installed app checks the subscription on
sign-in and on return to the foreground. It retries interrupted registrations
when connectivity returns. **Turn off alerts** persists even if the OS permission
remains granted. Signing out removes the subscription from the device. A different
account must opt in separately. If permission is denied, allow alerts in the phone's
settings and return to the installed app.

## Inbox works but the phone is silent

Registration on the device and delivery from Supabase are separate steps. To check the
existing dashboard webhook **before changing anything**, run this read-only query in the
Supabase SQL editor. It deliberately omits headers, secrets and device identifiers.

```sql
select t.tgname as hook, t.tgenabled in ('O','A') as enabled,
       (t.tgtype & 4) = 4 as fires_on_insert,
       position('/api/web-push' in encode(t.tgargs,'escape')) > 0 as targets_push
from pg_trigger t join pg_proc p on p.oid = t.tgfoid
where t.tgrelid = 'public.user_notifications'::regclass
  and p.proname = 'http_request' and not t.tgisinternal;
```

If no active INSERT hook targets push, follow step 4 below. Existing dashboard hooks
work with the original sender without a code update. For production the destination
is `https://pixel-minds.tech/api/web-push` if that is the final origin with no redirect.
Use the staging deployment's own origin for staging.

After the delivery migration, run `select public.inbox_push_route();` in the SQL editor.
A result of `webhook` means a dashboard trigger was detected, `relay` means the optional
Vault route is configured, and `missing` means no supported route was detected. Detection
cannot validate the remote URL, credentials or delivery.

For an optional diagnostic, choose **Settings → Device notifications → Troubleshoot → Test push**.
The test creates one inbox message for the current account and alerts its subscribed
devices. It is limited to once a minute. Keep the screen open for up to 15 seconds.
Only a matching service worker acknowledgement or browser notification counts as
confirmation. If the browser confirms but there is no banner, check OS notification
permissions, banner settings, Focus / Do Not Disturb and background restrictions.
If automatic recovery fails, tap **Retry**. For a closed-app check use step 5.

## Configure a staging deployment first

1. Apply [the inbox and push migration](../supabase/migrations/20261217120000_inbox_web_push.sql)
   in the staging Supabase SQL editor after the existing migrations. It adds dismissal state,
   a private device table and scoped database functions. It does not send or clear existing alerts.
   Then apply [the admin sender migration](../supabase/migrations/20261218120000_admin_notification_delivery.sql).
   It replaces the send function and leaves existing inbox rows intact.
   Apply [the delivery migration](../supabase/migrations/20261220120000_web_push_delivery.sql)
   for registration recovery, the device test and optional Vault relay. It does not replay old messages.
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

4. In **Supabase → Database → Webhooks**, check for an existing webhook first. Create one if missing on
   **public.user_notifications**, **INSERT only**. Use **POST** to the final HTTPS origin
   plus `/api/web-push` (avoid redirects), timeout 10000 ms. Set headers
   `Content-Type: application/json` and `x-push-secret` to the same webhook secret.
   Use the default Supabase record payload. Do not attach the webhook to the shared
   notifications table or to updates. The URL must accept authenticated webhook traffic
   without a Vercel login page.

   Alternatively, if dashboard webhooks are unavailable, enable the **pg_net** and
   **Vault** extensions in Supabase and add two secrets in the Vault dashboard.
   Set `pixel_minds_push_url` to the full HTTPS endpoint above and `pixel_minds_push_secret`
   to the **same** value as Vercel's `PUSH_WEBHOOK_SECRET`. Never put the secret in SQL
   history or source control. The migration checks for an enabled dashboard push
   webhook first and skips its Vault relay if one exists. Use only one route.

5. Check that GET `/api/web-push` returns only a public key. A 503 means the server is missing
   configuration. A plain Vite preview serves static files and cannot run the Vercel function.
   Sign in with two staging users. Enable alerts only for the first and close the app.
   From **Admin → Send notification**, leave **Only me (test)** selected for your own
   admin account or choose **Specific User** for the first staging user. The recipient
   count measures inbox delivery. **Everyone** requires confirmation. Check the device alert,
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
  push service failure). Test on a real HTTPS device before rollout. For a 200 response inspect the counts.
  `eligible: 0` means no current device matched the unread message. `expired` counts
  subscriptions rejected with 404 or 410. `accepted` counts push service acceptances,
  which do not guarantee OS display. To pause both routes, remove the Vault URL if set
  and disable the dashboard webhook.
- Run `npm test` for offline checks. The in-memory SQL tests simulate users and sessions
  without connecting to a Supabase project.
