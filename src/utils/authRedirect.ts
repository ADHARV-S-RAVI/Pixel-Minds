export const CANONICAL_PRODUCTION_ORIGIN = 'https://pixelminds.tech';

export interface OriginLocationLike {
  origin?: string;
  hostname?: string;
}

/**
 * Resolves the canonical origin for auth callbacks and links:
 * - Localhost / 127.0.0.1: preserves local dev origin
 * - Official domains and Vercel previews: preserves the user's current origin so PKCE storage stays same-origin
 * - Vercel preview deployments (*.vercel.app): preserves preview origin so PKCE stays same-origin
 * - Fallback / SSR: returns https://pixelminds.tech
 */
export function getCanonicalOrigin(
  locationLike?: OriginLocationLike | null,
  configuredSiteUrl?: string
): string {
  const hostname = locationLike?.hostname?.toLowerCase() || '';
  const origin = locationLike?.origin?.replace(/\/+$/, '') || '';

  // 1. If visiting via any official domain, return origin directly so PKCE storage keys match
  if (
    hostname === 'pixelminds.tech' ||
    hostname === 'www.pixelminds.tech' ||
    hostname === 'pixel-minds.tech' ||
    hostname === 'www.pixel-minds.tech'
  ) {
    return origin || CANONICAL_PRODUCTION_ORIGIN;
  }

  // 2. Localhost development always stays local
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return origin;
  }

  // 3. Preview callbacks must stay on the exact origin holding the PKCE verifier.
  if (hostname.endsWith('.vercel.app')) {
    return origin;
  }

  // 4. Use VITE_SITE_URL only when no browser origin is available (SSR).
  const configured = configuredSiteUrl?.trim().replace(/\/+$/, '');
  if (configured && (!origin || origin === 'null')) {
    return configured;
  }

  // 4. Fallback / SSR default
  if (!hostname || !origin || origin === 'null') {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  // Preserve the active origin for PKCE storage on custom and preview domains.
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
