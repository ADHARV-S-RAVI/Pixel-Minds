import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  resolveRouteSeo,
  buildOpportunitySeo,
  serializeJsonLd,
} from '../seo/seoConfig';

describe('Technical SEO & Metadata Suite', () => {
  it('resolves unique titles, descriptions, canonicals, and index/follow for all public routes', () => {
    const publicRoutes = [
      '/',
      '/explore',
      '/opportunities',
      '/feed',
      '/leaderboard',
      '/faq',
      '/support',
      '/privacy-policy',
      '/terms',
    ];

    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const route of publicRoutes) {
      const seo = resolveRouteSeo(route);
      assert.strictEqual(seo.robots, 'index, follow', `${route} must be index, follow`);
      assert.strictEqual(
        seo.canonicalUrl,
        `${SITE_URL}${route === '/' ? '/' : route}`,
        `${route} canonical must match SITE_URL`,
      );
      assert.strictEqual(seo.image, DEFAULT_OG_IMAGE);
      assert.ok(seo.title.length > 10, `${route} title must be non-empty`);
      assert.ok(seo.description.length > 30, `${route} description must be meaningful`);
      titles.add(seo.title);
      descriptions.add(seo.description);
      assert.ok(seo.jsonLd && seo.jsonLd.length >= 1, `${route} should include JSON-LD`);
    }

    assert.strictEqual(titles.size, publicRoutes.length, 'Every public route must have a unique title');
    assert.strictEqual(descriptions.size, publicRoutes.length, 'Every public route must have a unique description');
  });

  it('marks all private, auth, and admin routes as noindex, nofollow', () => {
    const privateRoutes = [
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password',
      '/settings',
      '/applications',
      '/notifications',
      '/bookmarks',
      '/submit',
      '/admin',
      '/console',
      '/admin/login',
      '/profile',
      '/privacy',
      '/nonexistent-page',
    ];

    for (const route of privateRoutes) {
      const seo = resolveRouteSeo(route);
      assert.strictEqual(seo.robots, 'noindex, nofollow', `${route} must be noindex, nofollow`);
    }
  });

  it('builds dynamic Opportunity SEO with Event schema only for event-eligible categories', () => {
    const hackathonSeo = buildOpportunitySeo({
      id: 'opp-123',
      title: 'BuildIndia Hackathon 2026',
      description: '48-hour national AI hackathon for student builders.',
      org: 'Pixel Minds',
      cat: 'Hackathons',
      mode: 'Online',
      rawDeadline: Date.UTC(2026, 11, 20, 12, 0, 0),
      startDate: Date.UTC(2027, 0, 10, 9, 0, 0),
      endDate: Date.UTC(2027, 0, 12, 17, 0, 0),
      imageUrl: 'https://cdn.example.com/hack.png',
    });

    assert.strictEqual(hackathonSeo.robots, 'index, follow');
    assert.strictEqual(hackathonSeo.canonicalUrl, `${SITE_URL}/opportunities/opp-123`);
    assert.strictEqual(hackathonSeo.image, 'https://cdn.example.com/hack.png');
    assert.ok(hackathonSeo.jsonLd?.some((item) => item['@type'] === 'Event'));
    assert.ok(hackathonSeo.jsonLd?.some((item) => item['@type'] === 'BreadcrumbList'));
    const eventSchema = hackathonSeo.jsonLd?.find((item) => item['@type'] === 'Event');
    assert.strictEqual(eventSchema?.startDate, new Date(Date.UTC(2027, 0, 10, 9, 0, 0)).toISOString());
    assert.strictEqual(eventSchema?.endDate, new Date(Date.UTC(2027, 0, 12, 17, 0, 0)).toISOString());

    const deadlineOnlySeo = buildOpportunitySeo({
      id: 'opp-789',
      title: 'Deadline Is Not An Event Date',
      cat: 'Hackathons',
      rawDeadline: Date.UTC(2026, 11, 20, 12, 0, 0),
    });
    assert.strictEqual(deadlineOnlySeo.jsonLd?.some((item) => item['@type'] === 'Event'), false);

    const internshipSeo = buildOpportunitySeo({
      id: 'opp-456',
      title: 'Frontend Engineering Intern',
      description: 'Summer internship role.',
      org: 'Acme Labs',
      cat: 'Internships',
      mode: 'Remote',
      rawDeadline: Date.UTC(2026, 11, 25, 12, 0, 0),
    });

    assert.strictEqual(internshipSeo.image, DEFAULT_OG_IMAGE);
    assert.strictEqual(
      internshipSeo.jsonLd?.some((item) => item['@type'] === 'Event'),
      false,
      'Internships must not be labeled as Event schema',
    );
  });

  it('safely serializes JSON-LD against script injection', () => {
    const serialized = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    assert.strictEqual(serialized.includes('</script>'), false);
    assert.strictEqual(serialized.includes('\\u003c/script\\u003e'), true);
  });

  it('validates robots.txt and sitemap.xml consistency', () => {
    const robotsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    const sitemapXml = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
    const llmsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/llms.txt'), 'utf8');
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

    assert.ok(robotsTxt.includes('Disallow: /settings'));
    assert.ok(robotsTxt.includes('Disallow: /admin'));
    assert.ok(robotsTxt.includes('Disallow: /profile'));
    assert.ok(robotsTxt.includes('Disallow: /login'));
    assert.ok(robotsTxt.includes('Sitemap: https://pixel-minds.tech/sitemap.xml'));
    assert.ok(llmsTxt.includes(`canonical website is ${SITE_URL}/`));
    assert.ok(llmsTxt.includes('Explore** is a personalized, swipeable selection'));
    assert.ok(llmsTxt.includes('Community Feed** contains member-authored posts'));
    assert.ok(indexHtml.includes(`href="${SITE_URL}/"`), 'Home canonical must use SITE_URL');
    assert.ok(indexHtml.includes(`property="og:url" content="${SITE_URL}/"`), 'Open Graph URL must match the canonical URL');

    const locMatches = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    assert.ok(locMatches.length >= 9);
    assert.strictEqual(new Set(locMatches).size, locMatches.length, 'sitemap.xml must not contain duplicate URLs');
    assert.strictEqual(sitemapXml.includes('<lastmod>'), false, 'sitemap.xml must not contain fabricated lastmod dates');
    for (const loc of locMatches) {
      assert.ok(loc.startsWith(SITE_URL), `Sitemap URL ${loc} must use canonical domain`);
      assert.strictEqual(loc.includes('/settings') || loc.includes('/admin') || loc.includes('/profile'), false);
    }
  });
});
