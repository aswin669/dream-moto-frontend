import { pageMetadata } from '@/lib/seo/metadata';
import { preloadChildStore } from '@/lib/preloadChildStore';

// The store page is a client component that sets document.title at runtime;
// this gives crawlers the same title in the first HTML response.
export const metadata = pageMetadata({
  title: 'Dream Moto — Ride Beyond Limits | Premium Motorcycle Gear & Storefront',
  description:
    'Dream Moto by D-ZONE: motorcycle accessories and riding gear. Browse the Dream Moto store.',
  path: '/dream-moto-store',
  images: [{ url: '/assets/store-dream-moto.png', alt: 'Dream Moto' }],
});

export default function Layout({ children }) {
  preloadChildStore({
    css: '/moto/styles.css',
    scripts: ['/moto/store-data.js', '/moto/app.js'],
    image: '/moto/assets/hero-dock.webp',
  });
  return children;
}
