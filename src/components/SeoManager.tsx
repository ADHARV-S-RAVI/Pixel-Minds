import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { resolveRouteSeo, serializeJsonLd, type SeoMetadata } from '../seo/seoConfig';

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(jsonLd?: Array<Record<string, unknown>>) {
  if (typeof document === 'undefined') return;
  const existing = document.head.querySelector('script#pm-seo-jsonld');
  if (!jsonLd || jsonLd.length === 0) {
    if (existing) existing.remove();
    return;
  }

  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'pm-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  const payload = jsonLd.length === 1 ? jsonLd[0] : jsonLd;
  script.textContent = serializeJsonLd(payload);
}

export function applySeoMetadata(meta: SeoMetadata) {
  if (typeof document === 'undefined') return;

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots);
  upsertCanonicalLink(meta.canonicalUrl);

  const alt = meta.socialTitle ? meta.socialTitle + ' | Pixel Minds' : 'Pixel Minds | Discover. Connect. Build.';
  upsertMetaTag('property', 'og:image:alt', alt);
  upsertMetaTag('name', 'twitter:image:alt', alt);
  // Open Graph
  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:title', meta.socialTitle || meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:image', meta.image);

  // Twitter / X
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:url', meta.canonicalUrl);
  upsertMetaTag('name', 'twitter:title', meta.socialTitle || meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', meta.image);

  // Structured Data
  upsertJsonLd(meta.jsonLd);
}

export function RouteSeoSync() {
  const location = useLocation();

  useEffect(() => {
    const meta = resolveRouteSeo(location.pathname);
    applySeoMetadata(meta);
  }, [location.pathname]);

  return null;
}
