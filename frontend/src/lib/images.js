/**
 * Sizes an Unsplash photo URL (from the API) for where it is shown. Requesting the exact crop keeps
 * thumbnails light; 2x covers high-density screens.
 */
export function unsplash(url, width, height) {
  if (!url) return null;
  const params = new URLSearchParams({ w: String(width), h: String(height), fit: 'crop', q: '70', auto: 'format' });
  return `${url}?${params}`;
}

export const unsplashSrcSet = (url, width, height) =>
  url ? `${unsplash(url, width, height)} 1x, ${unsplash(url, width * 2, height * 2)} 2x` : undefined;
