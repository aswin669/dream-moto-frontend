import '../dzone.css';
import { pageMetadata } from '@/lib/seo/metadata';
import ResetPassword from './ResetPassword';

export const metadata = pageMetadata({ title: 'Choose a new password | D-ZONE', path: '/reset-password', noindex: true });

export default function Page() {
  return <ResetPassword />;
}
