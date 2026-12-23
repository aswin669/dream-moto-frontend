import { NOINDEX } from '@/lib/seo/metadata';

// Private or transactional page: keep it out of search results.
export const metadata = {
  title: 'Application received — D-ZONE Creator Partners',
  ...NOINDEX,
  alternates: { canonical: '/affiliate/apply/success' },
};

export default function Layout({ children }) {
  return children;
}
