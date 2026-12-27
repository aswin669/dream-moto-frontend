import '../dzone.css';
import { pageMetadata } from '@/lib/seo/metadata';
import VerifyEmail from './VerifyEmail';

export const metadata = pageMetadata({ title: 'Verify your email | D-ZONE', path: '/verify-email', noindex: true });

export default function Page() {
  return <VerifyEmail />;
}
