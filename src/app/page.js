import './dzone.css';
import './dzone-home.css';
import DzoneHome from '../components/DzoneHome';
import { pageMetadata } from '@/lib/seo/metadata';
import { SITE } from '@/lib/seo/site';

export const metadata = pageMetadata({ title: SITE.title, description: SITE.description, path: '/' });

export default function HomePage() {
  return <DzoneHome />;
}
