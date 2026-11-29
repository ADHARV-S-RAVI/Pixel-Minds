export const CANONICAL_PRODUCTION_ORIGIN = 'https://pixel-minds.tech';

export interface OriginLocationLike {
  origin?: string;
  hostname?: string;
}

/**
 * Resolves the canonical origin for auth callbacks and links:
 * - Localhost / 127.0.0.1: preserves local dev origin
 * - Official domain (pixel-minds.tech / www.pixel-minds.tech): normalizes to https://pixel-minds.tech
 * - Vercel preview deployments (*.vercel.app): preserves preview origin so PKCE stays same-origin
 * - Fallback / SSR: returns https://pixel-minds.tech
 */
export function getCanonicalOrigin(
  locationLike?: OriginLocationLike | null,
  configuredSiteUrl?: string
): string {
  const hostname = locationLike?.hostname?.toLowerCase() || '';
  const origin = locationLike?.origin?.replace(/\/+$/, '') || '';

  // 1. Production users visiting via official domains must ALWAYS resolve to CANONICAL_PRODUCTION_ORIGIN,
  // even if an environment variable (like VITE_SITE_URL) was misconfigured with a Vercel URL.
  if (hostname === 'pixel-minds.tech' || hostname === 'www.pixel-minds.tech') {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  // 2. Localhost development always stays local
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return origin;
  }

  // 3. If an explicit site URL is configured and we are not on official custom domain, respect it
  const configured = configuredSiteUrl?.trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }

  // 4. Fallback / SSR default
  if (!hostname || !origin || origin === 'null') {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  // 5. Vercel preview branch deployments (*.vercel.app)
  if (hostname.endsWith('.vercel.app')) {
    return origin;
  }

  return origin;
}

/**
 * Builds an environment-aware redirect URL for Supabase OAuth, email signup, and password resets.
 */
export function getAuthRedirectUrl(
  path = '/',
  locationLike?: OriginLocationLike | null,
  configuredSiteUrl?: string
): string {
  const winLoc =
    locationLike !== undefined
      ? locationLike
      : typeof window !== 'undefined'
        ? window.location
        : null;
  const envSiteUrl =
    configuredSiteUrl !== undefined
      ? configuredSiteUrl
      : (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SITE_URL) || undefined;

  const base = getCanonicalOrigin(winLoc, envSiteUrl);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}
