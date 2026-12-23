import { NOINDEX } from '@/lib/seo/metadata';

// Private or transactional page: keep it out of search results.
export const metadata = {
  title: 'Respond to your application — D-ZONE Creator Partners',
  ...NOINDEX,
  alternates: { canonical: '/affiliate/respond' },
};

export default function Layout({ children }) {
  return children;
}
