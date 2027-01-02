import { origin, socialFields } from './social.mjs';

const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function renderOpportunity(template, id, row) {
  const title = row?.title?.trim() || 'Opportunity details';
  const { summary, image } = socialFields(title, row?.description, row?.image_url);
  const url = origin + '/opportunities/' + encodeURIComponent(String(id));
  const tags = {
    description: summary,
    robots: row ? 'index, follow' : 'noindex, nofollow',
    'og:title': title,
    'og:description': summary,
    'og:image': image,
    'og:url': url,
    'og:image:alt': title + ' | Pixel Minds',
    'og:type': 'article',
    'twitter:title': title,
    'twitter:description': summary,
    'twitter:image': image,
    'twitter:url': url,
    'twitter:image:alt': title + ' | Pixel Minds',
  };
  return template
    .replace(/<script id="pm-seo-jsonld"[\s\S]*?<\/script>/i, '')
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escape(title)} | Pixel Minds</title>`)
    .replace(/<link rel="canonical"[^>]*>/i, () => `<link rel="canonical" href="${escape(url)}" />`)
    .replace(/<meta\s+(name|property)="([^"]+)"[^>]*>/gi, (tag, attr, name) =>
      Object.hasOwn(tags, name) ? `<meta ${attr}="${name}" content="${escape(tags[name])}" />` : tag,
    );
}
