import '../dzone.css';
import '../dzone-home.css';
import DzoneHome from '../../components/DzoneHome';

export const metadata = {
  title: 'Shop D-Zone — Home, Motorcycle & Lifestyle Products',
};

/** /shop: the D-Zone home page with the shop open, so the shop has its own address. */
export default function ShopPage() {
  return <DzoneHome startInShop />;
}
