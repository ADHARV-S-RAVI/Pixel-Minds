# Manual AdSense placements

1. Apply [the ad settings migration](../supabase/migrations/20261227120000_manual_ads.sql) to Supabase and deploy the branch. The migration starts with ads disabled. The site also skips ads if it cannot read settings.
2. In AdSense, confirm that pixel-minds.tech is approved for publisher ca-pub-2083428554410339. Check that [ads.txt](https://pixel-minds.tech/ads.txt) lists the publisher after deployment.
3. In **Ads → By site**, turn off Auto ads for the domain. In **Privacy & messaging**, publish the required regional consent and privacy messages, including consent withdrawal options. Verify the Google certified consent flow in the regions you serve before rollout. The app relies on the AdSense account for these choices and for creative controls such as video.
4. In **Ads → By ad unit**, create responsive display units for Home, Opportunities and Opportunity details. Copy the 10 digits in each unit’s `data-ad-slot` attribute. Each unit gets its own reporting in AdSense.
5. In **Pixel Minds → Admin Console → Advertising**, enter the slot IDs, select **Enable manual ads** and save. Blank fields skip individual placements. Disable the switch and save to stop ads on subsequent page loads.

Home shows one unit after Explore Categories. A page of opportunity search results shows one unit after the eighth card if present. Detail pages show one unit below the application controls before recommendations. Bookmarks and Explore are excluded.

The banners use the available width and reserve 100 pixels on mobile or 90 pixels from 768 pixels wide. They load near the viewport after the splash closes. An offline browser, a failed script or an unfilled response removes the unit. No ad interaction awards Pixels.

When checking deployment, verify consent, browser security policy messages, the mobile navigation and the application button. Use simulated creatives during development. Compare revenue per 1,000 sessions with outbound application clicks per session and repeat visits before increasing ad density.
