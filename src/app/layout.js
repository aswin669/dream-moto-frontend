import { Hanken_Grotesk, Plus_Jakarta_Sans, Playfair_Display, Inter, Barlow_Condensed, Fraunces } from 'next/font/google';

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
  variable: '--font-jakarta'
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair'
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter'
});

const barlow = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800', '900'],
  style: ['normal', 'italic'],
  variable: '--font-barlow'
});

export const metadata = {
  title: 'D-ZONE — Everyday Products for a Better Lifestyle | Dream Moto & Decore Dreams',
  description:
    'D-ZONE is an Indian multi-category consumer products company uniting Dream Moto Accessories, Decore Dreams, and Dream Plastics.',
  icons: {
    icon: '/assets/favicon.png',
    shortcut: '/assets/favicon.png',
    apple: '/assets/favicon.png'
  }
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${hankenGrotesk.variable} ${plusJakarta.variable} ${playfair.variable} ${inter.variable} ${barlow.variable} ${fraunces.variable}`}
    >
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
