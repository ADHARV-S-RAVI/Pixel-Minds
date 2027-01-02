import { safeUrl } from '../utils/text';
import { socialFields } from './social.mjs';

export const SITE_URL = 'https://pixel-minds.tech';
export const SITE_NAME = 'Pixel Minds';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const DEFAULT_LOGO_URL = `${SITE_URL}/logo.png`;

export interface SeoMetadata {
  title: string;
  socialTitle?: string;
  description: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  image: string;
  jsonLd?: Array<Record<string, unknown>>;
}

interface RouteSeoEntry {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  image?: string;
  breadcrumbLabel?: string;
}

export const STATIC_ROUTE_SEO: Record<string, RouteSeoEntry> = {
  '/': {
    title: 'Pixel Minds | Discover. Connect. Build.',
    description:
      'Discover hackathons, internships, scholarships and tech opportunities. Connect with innovators, find teammates and build your future.',
    robots: 'index, follow',
    ogType: 'website',
    image: DEFAULT_OG_IMAGE,
  },
  '/explore': {
    title: 'Explore Opportunities & Builder Categories | Pixel Minds',
    description:
      'Browse curated tech categories on Pixel Minds including hackathons, internships, fellowships, scholarships, and open-source programs.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Explore',
  },
  '/opportunities': {
    title: 'Verified Hackathons, Internships & Competitions | Pixel Minds',
    description:
      'Search and filter live verified hackathons, internships, coding competitions, and fellowships for students and builders.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Opportunities',
  },
  '/find-team': {
    title: 'SquadUp | Find a Team on Pixel Minds',
    description: 'Connect with developers, designers and innovators. Find teammates for hackathons, competitions and projects.',
    breadcrumbLabel: 'SquadUp', robots: 'index, follow',
  },
  '/feed': {
    title: 'Community Feed | Pixel Minds',
    description:
      'Connect with student builders, share hackathon experiences, find teammates, and follow live tech community updates on Pixel Minds.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Community Feed',
  },
  '/leaderboard': {
    title: 'Builder Leaderboard & Pixel Rankings | Pixel Minds',
    description:
      'See the top community contributors and Pixel earners across hackathons and verified opportunity sharing on Pixel Minds.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Leaderboard',
  },
  '/faq': {
    title: 'Frequently Asked Questions | Pixel Minds',
    description:
      'Find answers about Pixel Minds, earning Pixels, submitting opportunities, referrals, and account management.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'FAQ',
  },
  '/support': {
    title: 'Help & Support | Pixel Minds',
    description:
      'Get help with your Pixel Minds account, opportunity submissions, Pixel rewards, and community guidelines.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Support',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Pixel Minds',
    description:
      'Read the Pixel Minds Privacy Policy explaining how account, profile, and usage data are collected, protected, and managed.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Privacy Policy',
  },
  '/privacy': {
    title: 'Privacy Policy | Pixel Minds',
    description:
      'Read the Pixel Minds Privacy Policy explaining how account, profile, and usage data are collected, protected, and managed.',
    robots: 'noindex, nofollow',
    canonicalPath: '/privacy-policy',
    ogType: 'website',
  },
  '/terms': {
    title: 'Terms of Service | Pixel Minds',
    description:
      'Review the Pixel Minds Terms of Service governing platform access, opportunity submissions, and community conduct.',
    robots: 'index, follow',
    ogType: 'website',
    breadcrumbLabel: 'Terms of Service',
  },
  '/login': {
    title: 'Sign In | Pixel Minds',
    description: 'Sign in to your Pixel Minds account.',
    robots: 'noindex, nofollow',
  },
  '/signup': {
    title: 'Create Account | Pixel Minds',
    description: 'Create your Pixel Minds builder account.',
    robots: 'noindex, nofollow',
  },
  '/forgot-password': {
    title: 'Forgot Password | Pixel Minds',
    description: 'Reset your Pixel Minds account password.',
    robots: 'noindex, nofollow',
  },
  '/reset-password': {
    title: 'Reset Password | Pixel Minds',
    description: 'Set a new password for your Pixel Minds account.',
    robots: 'noindex, nofollow',
  },
  '/settings': {
    title: 'Account Settings | Pixel Minds',
    description: 'Manage your Pixel Minds profile, security, and session settings.',
    robots: 'noindex, nofollow',
  },
  '/applications': {
    title: 'My Applications | Pixel Minds',
    description: 'Track your submitted and applied opportunities on Pixel Minds.',
    robots: 'noindex, nofollow',
  },
  '/notifications': {
    title: 'Notifications | Pixel Minds',
    description: 'View your Pixel Minds account notifications.',
    robots: 'noindex, nofollow',
  },
  '/bookmarks': {
    title: 'Saved Bookmarks | Pixel Minds',
    description: 'View your bookmarked opportunities on Pixel Minds.',
    robots: 'noindex, nofollow',
  },
  '/submit': {
    title: 'Submit an Opportunity | Pixel Minds',
    description: 'Submit a hackathon, internship, or tech opportunity for review on Pixel Minds.',
    robots: 'noindex, nofollow',
  },
  '/profile': {
    title: 'Member Profile | Pixel Minds',
    description: 'Pixel Minds member profile.',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    title: 'Admin Console | Pixel Minds',
    description: 'Pixel Minds administration console.',
    robots: 'noindex, nofollow',
  },
  '/console': {
    title: 'Admin Console | Pixel Minds',
    description: 'Pixel Minds administration console.',
    robots: 'noindex, nofollow',
  },
  '/admin/login': {
    title: 'Admin Sign In | Pixel Minds',
    description: 'Pixel Minds administrator sign in.',
    robots: 'noindex, nofollow',
  },
};

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function buildBaseJsonLd(): Array<Record<string, unknown>> {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: DEFAULT_LOGO_URL,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/opportunities?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

const EVENT_ELIGIBLE_CATEGORIES = new Set([
  'hackathons',
  'competitions',
  'tech events',
  'workshops',
]);

export function buildOpportunitySeo(opp: {
  id: string | number;
  title: string;
  description?: string;
  org?: string;
  cat?: string;
  mode?: string;
  rawDeadline?: string | number;
  startDate?: string | number;
  endDate?: string | number;
  location?: string;
  imageUrl?: string;
  officialUrl?: string;
}): SeoMetadata {
  const cleanTitle = opp.title?.trim() || 'Opportunity Details';
  const { summary: cleanDesc, image: validImage } = socialFields(cleanTitle, opp.description, opp.imageUrl);
  const canonicalUrl = `${SITE_URL}/opportunities/${encodeURIComponent(String(opp.id))}`;

  const jsonLd: Array<Record<string, unknown>> = [
    buildBreadcrumbJsonLd([
      { name: 'Home', url: `${SITE_URL}/` },
      { name: 'Opportunities', url: `${SITE_URL}/opportunities` },
      { name: cleanTitle, url: canonicalUrl },
    ]),
  ];

  const catLower = (opp.cat || '').trim().toLowerCase();
  const parsedStart = typeof opp.startDate === 'string' ? Date.parse(opp.startDate) : opp.startDate;
  const parsedEnd = typeof opp.endDate === 'string' ? Date.parse(opp.endDate) : opp.endDate;
  const hasValidEventDates =
    typeof parsedStart === 'number' && Number.isFinite(parsedStart) && parsedStart > 0 &&
    typeof parsedEnd === 'number' && Number.isFinite(parsedEnd) && parsedEnd >= parsedStart;

  if (EVENT_ELIGIBLE_CATEGORIES.has(catLower) && hasValidEventDates) {
    const isoStart = new Date(parsedStart).toISOString();
    const isoEnd = new Date(parsedEnd).toISOString();
    const modeLower = (opp.mode || '').trim().toLowerCase();
    const attendanceMode =
      modeLower === 'offline'
        ? 'https://schema.org/OfflineEventAttendanceMode'
        : modeLower === 'hybrid'
        ? 'https://schema.org/MixedEventAttendanceMode'
        : 'https://schema.org/OnlineEventAttendanceMode';

    const eventSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: cleanTitle,
      description: cleanDesc,
      startDate: isoStart,
      endDate: isoEnd,
      eventAttendanceMode: attendanceMode,
      url: canonicalUrl,
      image: validImage || DEFAULT_OG_IMAGE,
      location:
        modeLower === 'offline' && opp.location?.trim()
          ? {
              '@type': 'Place',
              name: opp.location.trim(),
            }
          : {
              '@type': 'VirtualLocation',
              url: safeUrl(opp.officialUrl) || canonicalUrl,
            },
    };

    if (opp.org?.trim()) {
      eventSchema.organizer = {
        '@type': 'Organization',
        name: opp.org.trim(),
      };
    }

    jsonLd.push(eventSchema);
  }

  return {
    title: `${cleanTitle}${opp.org ? ` — ${opp.org}` : ''} | ${SITE_NAME}`,
    socialTitle: cleanTitle,
    description: cleanDesc,
    canonicalUrl,
    robots: 'index, follow',
    ogType: 'article',
    image: validImage || DEFAULT_OG_IMAGE,
    jsonLd,
  };
}

export function resolveRouteSeo(pathname: string): SeoMetadata {
  const normalized = normalizePathname(pathname);
  const staticEntry = STATIC_ROUTE_SEO[normalized];

  if (staticEntry) {
    const canonicalPath = staticEntry.canonicalPath || normalized;
    const canonicalUrl = `${SITE_URL}${canonicalPath === '/' ? '/' : canonicalPath}`;
    let jsonLd: Array<Record<string, unknown>> | undefined;

    if (staticEntry.robots === 'index, follow') {
      if (normalized === '/') {
        jsonLd = buildBaseJsonLd();
      } else if (staticEntry.breadcrumbLabel) {
        jsonLd = [
          buildBreadcrumbJsonLd([
            { name: 'Home', url: `${SITE_URL}/` },
            { name: staticEntry.breadcrumbLabel, url: canonicalUrl },
          ]),
        ];
      }
    }

    return {
      title: staticEntry.title,
      description: staticEntry.description,
      canonicalUrl,
      robots: staticEntry.robots,
      ogType: staticEntry.ogType || 'website',
      image: staticEntry.image || DEFAULT_OG_IMAGE,
      jsonLd,
    };
  }

  if (normalized.startsWith('/opportunities/')) {
    return {
      title: `Opportunity Details | ${SITE_NAME}`,
      description:
        'View verified opportunity details, eligibility, deadlines, and official registration links on Pixel Minds.',
      canonicalUrl: `${SITE_URL}${normalized}`,
      robots: 'index, follow',
      ogType: 'article',
      image: DEFAULT_OG_IMAGE,
    };
  }

  if (normalized.startsWith('/admin') || normalized.startsWith('/console')) {
    return {
      title: `Admin Console | ${SITE_NAME}`,
      description: 'Pixel Minds administration.',
      canonicalUrl: `${SITE_URL}${normalized}`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      image: DEFAULT_OG_IMAGE,
    };
  }

  return {
    title: `Page Not Found | ${SITE_NAME}`,
    description: 'The requested page could not be found on Pixel Minds.',
    canonicalUrl: `${SITE_URL}${normalized}`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    image: DEFAULT_OG_IMAGE,
  };
}
