import { pageMetadata } from '@/lib/seo/metadata';

// The store page is a client component that sets document.title at runtime;
// this gives crawlers the same title in the first HTML response.
export const metadata = pageMetadata({
  title: 'Decore Dreams — Architectural Living & Studio Decor | By D-ZONE',
  description: 'Decore Dreams by D-ZONE: home and studio decor. Browse the Decore Dreams store.',
  path: '/dream-decore',
  images: [{ url: '/assets/store-dream-decore.png', alt: 'Decore Dreams' }],
});

export default function Layout({ children }) {
  return children;
}
