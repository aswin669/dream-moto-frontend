import { preconnect, preload } from 'react-dom';
import { API_BASE_URL } from '@/lib/adminAuth';

/**
 * Puts a store's files in the first HTML response, so the browser fetches them
 * side by side at once. ChildStoreRunner still runs them in order; without this
 * each one is only asked for after the one before it has arrived.
 */
export function preloadChildStore({ css, scripts, image }) {
  preload(css, { as: 'style' });
  scripts.forEach((src) => preload(src, { as: 'script' }));
  if (image) preload(image, { as: 'image', fetchPriority: 'high' });
  preconnect(API_BASE_URL, { crossOrigin: 'anonymous' });
}
