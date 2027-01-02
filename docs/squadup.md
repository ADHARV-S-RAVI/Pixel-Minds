# SquadUp and public link previews

## Release order

1. Apply `supabase/migrations/20261228120000_squadup.sql` to an isolated Supabase project with the existing Pixel Minds schema. Use the SQL editor or the normal migration workflow. This migration requires the existing profiles and opportunities tables. It doesn't backfill people or registrations.
2. Point a Vercel preview at that project using `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or the legacy anon key). If set, `SUPABASE_URL` must identify the same project. Never put a service key in those variables. Use the existing `npm run build` command and `dist` output.
3. Check with two accounts, then verify public previews as described below. When ready for release, apply the same migration to production **before** deploying the frontend. To roll back the UI, redeploy the previous build. Leave the new tables intact to preserve member data.

## Privacy and behavior

- Profiles stay hidden until a member enables **Looking for teammates**. The card uses their existing display name, college and avatar. Turning off discovery hides the card. Interest is an explicit toggle and only contributes a person to event discovery when their card is public.
- Connect invites someone to an open team. A member can also create a team and invite in one transaction. Invitations and requests appear under **My Teams**. No polling or notification job runs.
- Positions exclude the owner. The database serializes seat changes for each team. Closing ends pending invitations and requests. Deleting removes the roster too.
- Only published database records have a foreign key for event matching. Older, bundled example hackathons link to general discovery. They still get their own share HTML.
- Direct browser roles have no table or internal view access. The two RPCs apply visibility and ownership checks using the session identity. Public search pages return up to 12 cards plus one row to determine whether a next page exists.

## Verification

Run `npm test` for the regular suite and isolated PGlite checks. After `npm run build`, run these additional checks.

- `node --test scripts/test-social.mjs` checks the raw HTTP response using local fixtures, including escaping, different banners, missing records and unsafe images.
- `node scripts/test-squad-layout.mjs` uses Playwright Chromium with a local Vite preview and intercepted external requests. Set `CHROMIUM_PATH` to a local Chromium executable if needed. Use the same Vite environment as the build.

On a public deployment, use a real published UUID for each of two opportunities and inspect the first response without running JavaScript.

```sh
curl -fsSL -A 'WhatsApp/2.24' "$BASE/opportunities/$ID" | grep -E 'canonical|og:|twitter:'
curl -fsSL -A 'facebookexternalhit/1.1' "$BASE/opportunities/$ID" | grep -E 'canonical|og:|twitter:'
curl -fsSIL "$BANNER_URL"
```

Confirm anonymous image access, a successful image content type, and the individual title, description and banner. Verify the URL in a WhatsApp chat and [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/). A protected preview can't be scraped. Canonicals always use the site's existing production domain. Facebook may follow that canonical, so repeat after release.

The handler uses the published record and caches successful HTML for 60 seconds at the edge. Social networks cache previews independently. Upload changed banners at new public URLs and use **Scrape Again** on Facebook. Use 1200 × 630 JPEG, PNG or WebP images. The fallback has these exact dimensions. Existing external banners retain their source dimensions and the metadata declares the preferred preview size. Only trusted Unsplash URLs are resized via URL parameters. The server does not fetch arbitrary user-supplied URLs.
