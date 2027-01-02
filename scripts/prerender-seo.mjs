import {renderOpportunity} from '../src/seo/renderOpportunity.mjs';
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://pixel-minds.tech';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
const DEFAULT_LOGO_URL = `${SITE_URL}/logo.png`;

const PRERENDER_ROUTES = [
  {
    route: '/',
    title: 'Pixel Minds | Discover. Connect. Build.',
    description:
      'Discover hackathons, internships, scholarships and tech opportunities. Connect with innovators, find teammates and build your future.',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Pixel Minds',
        url: SITE_URL,
        logo: DEFAULT_LOGO_URL,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Pixel Minds',
        url: SITE_URL,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/opportunities?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  },
  {
    route: '/explore',
    title: 'Explore Opportunities & Builder Categories | Pixel Minds',
    description:
      'Browse curated tech categories on Pixel Minds including hackathons, internships, fellowships, scholarships, and open-source programs.',
    breadcrumb: 'Explore',
  },
  {
    route: '/opportunities',
    title: 'Verified Hackathons, Internships & Competitions | Pixel Minds',
    description:
      'Search and filter live verified hackathons, internships, coding competitions, and fellowships for students and builders.',
    breadcrumb: 'Opportunities',
  },
  { route: '/find-team', title: 'SquadUp | Find a Team on Pixel Minds', description: 'Connect with developers, designers and innovators. Find teammates for hackathons, competitions and projects.', breadcrumb: 'SquadUp' },
  { route: '/profile', title: 'Member profile | Pixel Minds', description: 'Discover the Pixel Minds community.', private: true },
  {
    route: '/feed',
    title: 'Community Feed | Pixel Minds',
    description:
      'Connect with student builders, share hackathon experiences, find teammates, and follow live tech community updates on Pixel Minds.',
    breadcrumb: 'Community Feed',
  },
  {
    route: '/leaderboard',
    title: 'Builder Leaderboard & Pixel Rankings | Pixel Minds',
    description:
      'See the top community contributors and Pixel earners across hackathons and verified opportunity sharing on Pixel Minds.',
    breadcrumb: 'Leaderboard',
  },
  {
    route: '/faq',
    title: 'Frequently Asked Questions | Pixel Minds',
    description:
      'Find answers about Pixel Minds, earning Pixels, submitting opportunities, referrals, and account management.',
    breadcrumb: 'FAQ',
  },
  {
    route: '/support',
    title: 'Help & Support | Pixel Minds',
    description:
      'Get help with your Pixel Minds account, opportunity submissions, Pixel rewards, and community guidelines.',
    breadcrumb: 'Support',
  },
  {
    route: '/privacy-policy',
    title: 'Privacy Policy | Pixel Minds',
    description:
      'Read the Pixel Minds Privacy Policy explaining how account, profile, and usage data are collected, protected, and managed.',
    breadcrumb: 'Privacy Policy',
  },
  {
    route: '/terms',
    title: 'Terms of Service | Pixel Minds',
    description:
      'Review the Pixel Minds Terms of Service governing platform access, opportunity submissions, and community conduct.',
    breadcrumb: 'Terms of Service',
  },
];

function escapeAttr(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function injectSeoIntoHtml(html, entry) {
  const canonicalUrl = `${SITE_URL}${entry.route === '/' ? '/' : entry.route}`;
  const jsonLdPayload = entry.jsonLd
    ? entry.jsonLd
    : {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: entry.breadcrumb || entry.title, item: canonicalUrl },
        ],
      };

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeText(entry.title)}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/i, `<meta name="description" content="${escapeAttr(entry.description)}" />`)
    .replace(/<link\s+rel="canonical"[\s\S]*?\/>/i, `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`)
    .replace(/<meta\s+name="robots"[\s\S]*?\/>/i, `<meta name="robots" content="index, follow" />`)
    .replace(/<meta\s+property="og:url"[\s\S]*?\/>/i, `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`)
    .replace(/<meta\s+property="og:title"[\s\S]*?\/>/i, `<meta property="og:title" content="${escapeAttr(entry.title)}" />`)
    .replace(/<meta\s+property="og:description"[\s\S]*?\/>/i, `<meta property="og:description" content="${escapeAttr(entry.description)}" />`)
    .replace(/<meta\s+property="og:image"[\s\S]*?\/>/i, `<meta property="og:image" content="${escapeAttr(DEFAULT_OG_IMAGE)}" />`)
    .replace(/<meta\s+name="twitter:url"[\s\S]*?\/>/i, `<meta name="twitter:url" content="${escapeAttr(canonicalUrl)}" />`)
    .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/i, `<meta name="twitter:title" content="${escapeAttr(entry.title)}" />`)
    .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/i, `<meta name="twitter:description" content="${escapeAttr(entry.description)}" />`)
    .replace(/<meta\s+name="twitter:image"[\s\S]*?\/>/i, `<meta name="twitter:image" content="${escapeAttr(DEFAULT_OG_IMAGE)}" />`);

  const jsonLdScript = `<script id="pm-seo-jsonld" type="application/ld+json">${serializeJsonLd(jsonLdPayload)}</script>`;
  if (/<script\s+id="pm-seo-jsonld"[\s\S]*?<\/script>/i.test(out)) {
    out = out.replace(/<script\s+id="pm-seo-jsonld"[\s\S]*?<\/script>/i, jsonLdScript);
  } else {
    out = out.replace(/<\/head>/i, `  ${jsonLdScript}\n  </head>`);
  }

  return entry.private ? out.replace('content="index, follow"', 'content="noindex, nofollow"') : out;
}

const distDir = path.resolve(process.cwd(), 'dist');
const templatePath = path.join(distDir, 'index.html');

if (fs.existsSync(templatePath)) {
  const templateHtml = fs.readFileSync(templatePath, 'utf8');
  for (const entry of PRERENDER_ROUTES) {
    const rendered = injectSeoIntoHtml(templateHtml, entry);
    const targetPath =
      entry.route === '/'
        ? templatePath
        : path.join(distDir, entry.route.slice(1), 'index.html');
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, rendered, 'utf8');
  }
  // Older public examples live in the app bundle, outside Supabase.
  const { tsImport } = await import('tsx/esm/api');
  const { VERIFIED_OPPORTUNITIES } = await tsImport('../src/data/verifiedOpportunities.ts', import.meta.url);
  for (const record of VERIFIED_OPPORTUNITIES) {
    const directory = path.join(distDir, 'opportunities', record.id);
    fs.mkdirSync(directory, {recursive:true});
    fs.writeFileSync(path.join(directory, 'index.html'),renderOpportunity(templateHtml, record.id, {
      title: record.title, description:record.description, image_url:record.imageUrl
    }));
  }
  console.log(`[prerender-seo] Generated SEO HTML for ${PRERENDER_ROUTES.length} public routes.`);
}
