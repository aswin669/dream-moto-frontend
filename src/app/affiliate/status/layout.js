import { NOINDEX } from '@/lib/seo/metadata';

// Private or transactional page: keep it out of search results.
export const metadata = {
  title: 'Check application status — D-ZONE Creator Partners',
  ...NOINDEX,
  alternates: { canonical: '/affiliate/status' },
};

export default function Layout({ children }) {
  return children;
}
