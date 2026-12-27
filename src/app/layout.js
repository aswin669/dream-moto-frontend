import { Hanken_Grotesk, Plus_Jakarta_Sans, Playfair_Display, Inter, Barlow_Condensed, Fraunces } from 'next/font/google';
import OrganizationJsonLd from '@/components/seo/OrganizationJsonLd';
import { SITE, getSiteUrl } from '@/lib/seo/site';

// Only the fonts at the top of the D-Zone pages are fetched ahead; the others load where they are used.
const hankenGrotesk = Hanken_Grotesk({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-hanken'
});

// The D-Zone home's italic display face (Figma: Fraunces Italic, SOFT 0, WONK 1).
const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['italic'],
  axes: ['SOFT', 'WONK', 'opsz'],
  variable: '--font-fraunces'
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  preload: false
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
  preload: false
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  preload: false
});

const barlow = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800', '900'],
  style: ['normal', 'italic'],
  variable: '--font-barlow',
  preload: false
});

export const metadata = {
  // Resolves relative canonical / Open Graph URLs against the public origin.
  metadataBase: new URL(getSiteUrl()),
  title: SITE.title,
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    locale: SITE.locale,
    title: SITE.title,
    description: SITE.description,
    images: [{ url: SITE.ogImage, alt: SITE.name }]
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE.title,
    description: SITE.description,
    images: [SITE.ogImage]
  },
  robots: { index: true, follow: true },
  icons: {
    icon: '/assets/icon-192.png',
    shortcut: '/favicon.ico',
    apple: '/assets/icon-192.png'
  }
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${hankenGrotesk.variable} ${plusJakarta.variable} ${playfair.variable} ${inter.variable} ${barlow.variable} ${fraunces.variable}`}
    >
      <body style={{ margin: 0 }}>
        <OrganizationJsonLd />
        {children}
      </body>
    </html>
  );
}
