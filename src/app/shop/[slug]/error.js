'use client';

import '../../dzone.css';
import '../../dzone-home.css';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import DzoneHome from '../../../components/DzoneHome';
import { getPublicProduct } from '@/lib/publicApi';

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/**
 * Shown when the server could not load the product in time, usually because the
 * API was asleep (it takes about a minute to wake). The browser can wait that
 * long, so load the product here and open the page as normal.
 */
export default function ProductPageError({ error }) {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    console.error('[product page] server render failed:', error?.message);
  }, [error]);

  useEffect(() => {
    let active = true;
    setProblem('');
    getPublicProduct(safeDecode(String(slug)), 'd-zone', { signal: AbortSignal.timeout(90000) })
      .then((p) => {
        if (active) setProduct(p);
      })
      .catch((e) => {
        if (!active) return;
        setProblem(e?.status === 404 ? 'This product is no longer available.' : "We couldn't load this product.");
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  if (product) return <DzoneHome startInShop initialShopProduct={product} />;

  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
      <p role="status">{problem || 'Loading product… this can take up to a minute.'}</p>
      {problem && (
        <p style={{ display: 'flex', gap: 16 }}>
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          <a href="/shop">Back to shop</a>
        </p>
      )}
    </main>
  );
}
