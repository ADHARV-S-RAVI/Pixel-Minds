export const origin = 'https://pixel-minds.tech';
export const fallback = origin + '/og-image.png';

export function socialFields(title, description, images) {
  const text = (description || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  let summary = text || `Explore ${title} and discover participation details on Pixel Minds.`;
  if (summary.length > 180) summary = summary.slice(0, 177).replace(/\s+\S*$/, '') + '…';
  let candidates = (images || '').split(',');
  if (images?.trim().startsWith('[')) {
    try {
      const list = JSON.parse(images);
      if (Array.isArray(list)) candidates = list.filter((item) => typeof item === 'string');
    } catch {
      /* Malformed records fall back to the branded image. */
    }
  }
  for (const value of candidates) {
    try {
      const url = new URL(value.trim());
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        /\/(?:sign|authenticated|private)\/|\.(?:svg|pdf|html?)$/i.test(url.pathname) ||
        [...url.searchParams.keys()].some((k) =>
          /token|signature|expires|credential|^sig$|^x-amz|^x-goog/i.test(k),
        ) ||
        /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(url.hostname)
      )
        continue;
      if (url.hostname === 'images.unsplash.com') {
        url.searchParams.set('w', '1200');
        url.searchParams.set('h', '630');
        url.searchParams.set('fit', 'crop');
      }
      return { summary, image: url.href };
    } catch {
      /* Try the next stored banner. */
    }
  }
  return { summary, image: fallback };
}
