'use client';

import { useEffect, useState } from 'react';
import { getPublicCategories, getPublicProducts } from '@/lib/publicApi';

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

const PAGE_SIZE = 12;

const PRICE_BANDS = [
  { label: 'Any price', min: undefined, max: undefined },
  { label: 'Under ₹500', min: undefined, max: 500 },
  { label: '₹500 – ₹1,000', min: 500, max: 1000 },
  { label: '₹1,000 – ₹5,000', min: 1000, max: 5000 },
  { label: 'Over ₹5,000', min: 5000, max: undefined },
];

function Stars({ value = 0, count }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  if (!v && !count) return null;
  return (
    <span className="az-stars" title={`${v.toFixed(1)} out of 5`}>
      <span className="az-stars-row" aria-hidden="true">
        <span className="az-stars-fill" style={{ width: `${(v / 5) * 100}%` }}>★★★★★</span>
        ★★★★★
      </span>
      {count ? <span className="az-stars-count">{Number(count).toLocaleString('en-IN')}</span> : null}
    </span>
  );
}

/**
 * D-Zone shop, laid out like a marketplace: top search bar, category strip,
 * filter sidebar, result grid, product page with a buy box. Only products
 * ticked for D-Zone and filed under a D-Zone category are listed. Cart and
 * checkout belong to DzoneHome.
 */
export default function DzoneShop({
  onClose,
  onAdd,
  onOpenCart,
  cartCount,
  wishlist,
  onToggleWishlist,
  user,
  onSignIn,
  initialCategory = '',
  initialProduct = null,
}) {
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('');
  const [band, setBand] = useState(0);
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [activeImg, setActiveImg] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');

  useEffect(() => {
    let active = true;
    getPublicCategories('d-zone')
      .then((list) => active && setCategories(list))
      .catch(() => active && setCategories([]));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const b = PRICE_BANDS[band];
    getPublicProducts({
      store: 'd-zone',
      category: category || undefined,
      search: query || undefined,
      sort: sort || undefined,
      minPrice: b.min,
      maxPrice: b.max,
      page,
      limit: PAGE_SIZE,
    })
      .then((res) => {
        if (!active) return;
        setProducts(res.data);
        setTotal(res.meta?.total ?? res.data.length);
        setTotalPages(Math.max(1, res.meta?.totalPages || 1));
      })
      .catch((e) => {
        if (!active) return;
        setProducts([]);
        setTotal(0);
        setError(e instanceof Error ? e.message : 'Could not load products.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [category, query, sort, band, page]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (detail) setDetail(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, onClose]);

  // Opened from a home-page card: go straight to that product.
  useEffect(() => {
    if (initialProduct) openDetail(initialProduct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProduct]);

  const pickCategory = (slug) => {
    setCategory(slug);
    setPage(1);
    setDetail(null);
  };

  const openDetail = (p) => {
    setDetail(p);
    setError('');
    setActiveImg(p.image || '');
    setSize(Array.isArray(p.sizes) && p.sizes.length === 1 ? p.sizes[0] : '');
    setColor(Array.isArray(p.colors) && p.colors.length === 1 ? p.colors[0] : '');
  };

  // Returns true when the item went into the cart.
  const addFromDetail = () => {
    const needSize = Array.isArray(detail.sizes) && detail.sizes.length > 0;
    const needColor = Array.isArray(detail.colors) && detail.colors.length > 0;
    if ((needSize && !size) || (needColor && !color)) {
      setError(`Please choose ${needSize && !size ? 'a size' : 'a colour'} first.`);
      return false;
    }
    setError('');
    onAdd(detail, { size: size || undefined, color: color || undefined });
    return true;
  };

  const inStock = (p) => (p.stock ?? 1) > 0;
  const off = (p) => {
    const old = Number(p.oldPrice || 0);
    return old > p.price ? Math.round((1 - p.price / old) * 100) : 0;
  };
  const currentCategory = categories.find((c) => c.slug === category);
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE);

  return (
    <div className="az-shop" role="dialog" aria-label="D-Zone Shop">
      {/* Top bar */}
      <header className="az-top">
        <button type="button" className="az-logo" aria-label="D-ZONE home" onClick={() => { setDetail(null); onClose(); }}>
          <img src="/assets/dzone-logo.png" alt="D-ZONE" />
        </button>
        <form
          className="az-search"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
            setPage(1);
            setDetail(null);
          }}
        >
          <select
            value={category}
            onChange={(e) => pickCategory(e.target.value)}
            aria-label="Search in category"
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="search"
            placeholder="Search D-Zone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" aria-label="Search">🔍</button>
        </form>
        <button type="button" className="az-signin" onClick={onSignIn}>
          {user ? `Hi, ${String(user.name || '').split(' ')[0]}` : 'Sign In'}
        </button>
        <button type="button" className="az-cart" onClick={onOpenCart}>
          <span className="az-cart-n">{cartCount}</span>
          <span>Cart</span>
        </button>
      </header>

      {/* Category strip */}
      <nav className="az-strip" aria-label="Categories">
        <button type="button" className={!category ? 'on' : ''} onClick={() => pickCategory('')}>
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={category === c.slug ? 'on' : ''}
            onClick={() => pickCategory(c.slug)}
          >
            {c.name}
          </button>
        ))}
        <button type="button" className="az-strip-home" onClick={onClose}>
          ← Back to D-Zone home
        </button>
      </nav>

      {detail ? (
        /* ---------------- Product page ---------------- */
        <div className="az-page">
          <p className="az-crumb">
            <button type="button" onClick={() => setDetail(null)}>‹ Back to results</button>
            {detail.category?.name ? <> &nbsp;|&nbsp; {detail.category.name}</> : null}
          </p>
          <div className="az-pdp">
            <div className="az-pdp-gallery">
              <div className="az-pdp-thumbs">
                {[detail.image, ...(Array.isArray(detail.gallery) ? detail.gallery : [])]
                  .filter(Boolean)
                  .map((src) => (
                    <button
                      key={src}
                      type="button"
                      className={src === activeImg ? 'on' : ''}
                      onMouseEnter={() => setActiveImg(src)}
                      onClick={() => setActiveImg(src)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
              </div>
              <div className="az-pdp-main">
                <img src={activeImg || detail.image || '/assets/store-all-dzone.png'} alt={detail.name} />
              </div>
            </div>

            <div className="az-pdp-info">
              <h1>{detail.name}</h1>
              <Stars value={detail.rating} count={detail.ratingCount} />
              <hr />
              <div className="az-pdp-price">
                {off(detail) > 0 && <span className="az-off">-{off(detail)}%</span>}
                <span className="az-price-big">{money(detail.price)}</span>
              </div>
              {off(detail) > 0 && (
                <p className="az-mrp">
                  M.R.P.: <s>{money(detail.oldPrice)}</s>
                </p>
              )}
              <p className="az-tax">Inclusive of all taxes</p>
              {Array.isArray(detail.sizes) && detail.sizes.length > 0 && (
                <label className="az-opt">
                  <b>Size</b>
                  <select value={size} onChange={(e) => setSize(e.target.value)}>
                    <option value="">Select</option>
                    {detail.sizes.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              {Array.isArray(detail.colors) && detail.colors.length > 0 && (
                <label className="az-opt">
                  <b>Colour</b>
                  <select value={color} onChange={(e) => setColor(e.target.value)}>
                    <option value="">Select</option>
                    {detail.colors.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
              {detail.description && (
                <>
                  <h3 className="az-about">About this item</h3>
                  <p className="az-desc">{detail.description}</p>
                </>
              )}
              {detail.specs && Object.keys(detail.specs).length > 0 && (
                <table className="az-specs">
                  <tbody>
                    {Object.entries(detail.specs).map(([k, v]) => (
                      <tr key={k}>
                        <th>{k}</th>
                        <td>{String(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <aside className="az-buybox">
              <div className="az-price-big">{money(detail.price)}</div>
              <p className="az-deliv">
                <b>FREE delivery</b> on eligible orders. Delivery charge, if any, is shown at checkout.
              </p>
              <p className={inStock(detail) ? 'az-instock' : 'az-outstock'}>
                {inStock(detail) ? 'In stock' : 'Currently unavailable'}
              </p>
              {error && <p className="az-err">{error}</p>}
              <button type="button" className="az-btn-cart" disabled={!inStock(detail)} onClick={addFromDetail}>
                Add to Cart
              </button>
              <button
                type="button"
                className="az-btn-buy"
                disabled={!inStock(detail)}
                onClick={() => {
                  if (addFromDetail()) onOpenCart();
                }}
              >
                Buy Now
              </button>
              <button type="button" className="az-btn-wish" onClick={() => onToggleWishlist(detail.id)}>
                {wishlist.includes(detail.id) ? '♥ Saved to Wishlist' : '♡ Add to Wishlist'}
              </button>
              <p className="az-sold">Sold by <b>D-Zone</b></p>
            </aside>
          </div>
        </div>
      ) : (
        /* ---------------- Results ---------------- */
        <>
        <section className="az-head">
          <div className="az-eyebrow">
            <span>D-ZONE SHOP</span>
            <i />
          </div>
          <h2 className="az-title">
            {currentCategory ? currentCategory.name.toUpperCase() : 'EVERYDAY PRODUCTS'}
            <br />
            <em className="serif-italic">{currentCategory ? 'on D-Zone' : 'for a better lifestyle'}</em>
          </h2>
        </section>
        <div className="az-page az-results" id="az-results">
          <aside className="az-filters">
            <h4>Department</h4>
            <ul>
              <li>
                <button type="button" className={!category ? 'on' : ''} onClick={() => pickCategory('')}>
                  All products
                </button>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <button type="button" className={category === c.slug ? 'on' : ''} onClick={() => pickCategory(c.slug)}>
                    {c.name}
                    {typeof c.productCount === 'number' ? <small> ({c.productCount})</small> : null}
                  </button>
                </li>
              ))}
            </ul>
            <h4>Price</h4>
            <ul>
              {PRICE_BANDS.map((b, i) => (
                <li key={b.label}>
                  <button type="button" className={band === i ? 'on' : ''} onClick={() => { setBand(i); setPage(1); }}>
                    {b.label}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <main className="az-list">
            <div className="az-bar">
              <span>
                {loading
                  ? 'Loading…'
                  : total === 0
                    ? 'No results'
                    : `${first}-${last} of ${total} results`}
                {currentCategory ? <> for <b>{currentCategory.name}</b></> : null}
                {query ? <> matching <b>“{query}”</b></> : null}
              </span>
              <label>
                Sort by:{' '}
                <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
                  <option value="">Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Avg. Customer Review</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </label>
            </div>

            {error && <p className="az-err">{error}</p>}
            {!loading && !error && products.length === 0 && (
              <p className="az-empty">No products in this category yet.</p>
            )}

            <div className="az-grid">
              {products.map((p) => (
                <article key={p.id} className="az-card">
                  <button type="button" className="az-card-img" onClick={() => openDetail(p)} aria-label={`View ${p.name}`}>
                    {off(p) > 0 && <span className="az-badge">{off(p)}% OFF</span>}
                    {p.tag && <span className="az-tag">{p.tag}</span>}
                    <img src={p.image || '/assets/store-all-dzone.png'} alt={p.name} loading="lazy" />
                  </button>
                  <button type="button" className="az-card-title" onClick={() => openDetail(p)}>
                    {p.name}
                  </button>
                  <Stars value={p.rating} count={p.ratingCount} />
                  <div className="az-card-price">
                    <span className="az-price">{money(p.price)}</span>
                    {off(p) > 0 && (
                      <>
                        <span className="az-mrp-sm">M.R.P: <s>{money(p.oldPrice)}</s></span>
                        <span className="az-off-sm">({off(p)}% off)</span>
                      </>
                    )}
                  </div>
                  <p className="az-free">FREE delivery on eligible orders</p>
                  {!inStock(p) ? (
                    <p className="az-outstock">Currently unavailable</p>
                  ) : Array.isArray(p.sizes) && p.sizes.length > 0 ? (
                    <button type="button" className="az-btn-cart az-sm" onClick={() => openDetail(p)}>
                      See options
                    </button>
                  ) : (
                    <button type="button" className="az-btn-cart az-sm" onClick={() => onAdd(p, {})}>
                      Add to cart
                    </button>
                  )}
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="az-pager">
                <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>‹ Previous</button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" disabled={page >= totalPages} onClick={() => setPage((n) => n + 1)}>Next ›</button>
              </div>
            )}
          </main>
        </div>
        </>
      )}
    </div>
  );
}
