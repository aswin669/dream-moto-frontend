'use client';

import { useEffect, useState } from 'react';
import { getPublicCategories, getPublicProducts, getStorefrontHome } from '@/lib/publicApi';
import '../app/dzone-market.css';
import DzoneFooter from './DzoneFooter';
import {
  BusinessBanner,
  CategoryTiles,
  HeroBanners,
  HomeSkeleton,
  LoadError,
  PriceTiles,
  ProductGrid,
  ProductRail,
  Section,
  StoreCards,
  TrustStrip,
} from './DzoneShopSections';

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
  // For the main-site footer: opens the home page's modals, and the subscribe toast.
  openModal,
  onSubscribed,
}) {
  // An "Under ₹N" tile adds its own band to these.
  const [priceBands, setPriceBands] = useState(PRICE_BANDS);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('');
  const [band, setBand] = useState(0);
  // Landing view (GET /api/home) until a category, search or price is chosen,
  // or "View all" asks for the full list.
  const [browseAll, setBrowseAll] = useState(false);
  const [home, setHome] = useState(null);
  const [homeError, setHomeError] = useState('');
  // Bumped by "Try again" to reload the landing data or the product list.
  const [homeAttempt, setHomeAttempt] = useState(0);
  const [listAttempt, setListAttempt] = useState(0);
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
  }, [homeAttempt]);

  const landing = !browseAll && !category && !query && band === 0;

  useEffect(() => {
    let active = true;
    setHomeError('');
    getStorefrontHome('d-zone')
      .then((data) => active && setHome(data))
      .catch((e) => active && setHomeError(e instanceof Error ? e.message : 'Could not load the shop.'));
    return () => {
      active = false;
    };
  }, [homeAttempt]);

  useEffect(() => {
    if (landing) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    const b = priceBands[band];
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
  }, [landing, category, query, sort, band, page, priceBands, listAttempt]);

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

  const scrollTop = () => document.querySelector('.az-shop')?.scrollTo({ top: 0 });

  // Back to the landing view: no category, search or price filter.
  const goLanding = () => {
    setBrowseAll(false);
    setCategory('');
    setSearch('');
    setQuery('');
    setBand(0);
    setPage(1);
    setDetail(null);
    scrollTop();
  };

  // The full product list (the landing's "View all" links).
  const showAll = () => {
    setBrowseAll(true);
    setDetail(null);
    scrollTop();
  };

  const pickFromLanding = (slug) => {
    pickCategory(slug);
    scrollTop();
  };

  // An "Under ₹N" tile: select that band, adding it when it isn't listed.
  const pickMaxPrice = (max) => {
    const i = priceBands.findIndex((b) => b.min === undefined && b.max === max);
    if (i >= 0) setBand(i);
    else {
      setPriceBands([...priceBands, { label: `Under ${money(max)}`, min: undefined, max }]);
      setBand(priceBands.length);
    }
    setPage(1);
    scrollTop();
  };

  const cardProps = {
    wishlist: wishlist.map(String),
    onOpen: (p) => {
      openDetail(p);
      scrollTop();
    },
    onAdd: (p) => onAdd(p, {}),
    onToggleWishlist,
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
        <button type="button" className={landing && !detail ? 'on' : ''} onClick={goLanding}>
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
            <button type="button" onClick={() => setDetail(null)}>‹ Back</button>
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
      ) : landing ? (
        /* ---------------- Landing (marketplace) ---------------- */
        <div className="dzm-landing">
          {homeError ? (
            <LoadError
              message={`We couldn't load the shop. ${homeError}`}
              onRetry={() => setHomeAttempt((n) => n + 1)}
            />
          ) : !home ? (
            <HomeSkeleton />
          ) : (
            <HeroBanners banners={home.banners} onShopAll={showAll} />
          )}

          {home && (
            <>
              {home.categories.length > 0 && (
                <Section title="Shop by category" onAction={showAll} action="All products">
                  <CategoryTiles categories={home.categories} onCategory={pickFromLanding} />
                </Section>
              )}

              {home.deals.length > 0 && (
                <Section title="Today's best deals" tone="deal" onAction={showAll}>
                  <ProductRail products={home.deals} {...cardProps} />
                </Section>
              )}

              <section className="dzm-section">
                <div className="dzm-wrap">
                  <StoreCards onShopAll={showAll} />
                </div>
              </section>

              {home.topPicks.length > 0 && (
                <Section title="Top picks for you" onAction={showAll}>
                  <ProductGrid products={home.topPicks} {...cardProps} />
                </Section>
              )}

              {home.priceBands.length > 0 && (
                <Section title="Shop by price">
                  <PriceTiles bands={home.priceBands} onPick={pickMaxPrice} />
                </Section>
              )}

              {home.categoryRows.map((row) => (
                <Section
                  key={row.category.id}
                  title={`Best of ${row.category.name}`}
                  onAction={() => pickFromLanding(row.category.slug)}
                >
                  <ProductRail products={row.products} {...cardProps} />
                </Section>
              ))}

              {home.bestsellers.length > 0 && (
                <Section title="Bestsellers" tone="soft" onAction={showAll}>
                  <ProductRail products={home.bestsellers} {...cardProps} />
                </Section>
              )}

              {openModal && (
                <BusinessBanner onEnquiry={() => openModal({ type: 'enquiry', title: 'Business & B2B Enquiry' })} />
              )}

              {home.newArrivals.length > 0 && (
                <Section title="New arrivals" onAction={showAll}>
                  <ProductGrid products={home.newArrivals} {...cardProps} />
                </Section>
              )}
            </>
          )}

          <TrustStrip />
        </div>
      ) : (
        /* ---------------- Results (category, search, price or "View all") ---------------- */
        <div className="dzm-landing">
          <section className="dzm-section">
            <div className="dzm-wrap">
              <div className="dzm-panel">
                <div className="dzm-head">
                  <h2>
                    {query ? <>Results for &ldquo;{query}&rdquo;</> : currentCategory ? currentCategory.name : 'All products'}
                  </h2>
                  <label className="dzm-sort">
                    Sort by
                    <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
                      <option value="">Featured</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                      <option value="rating">Customer rating</option>
                      <option value="newest">Newest first</option>
                    </select>
                  </label>
                </div>

                <div className="dzm-chips" role="group" aria-label="Category">
                  <button
                    type="button"
                    className={!category ? 'on' : ''}
                    aria-pressed={!category}
                    onClick={() => { pickCategory(''); setBrowseAll(true); }}
                  >
                    All products
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={category === c.slug ? 'on' : ''}
                      aria-pressed={category === c.slug}
                      onClick={() => pickCategory(c.slug)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
                <div className="dzm-chips" role="group" aria-label="Price">
                  {priceBands.map((b, i) => (
                    <button
                      key={b.label}
                      type="button"
                      className={band === i ? 'on' : ''}
                      aria-pressed={band === i}
                      onClick={() => { setBand(i); setPage(1); }}
                    >
                      {b.label}
                    </button>
                  ))}
                  {query && (
                    <button type="button" className="dzm-chip-clear" onClick={() => { setQuery(''); setSearch(''); setPage(1); }}>
                      Clear search ✕
                    </button>
                  )}
                </div>

                <p className="dzm-count">
                  {loading ? 'Loading…' : total === 0 ? 'No products found' : `Showing ${first}–${last} of ${total}`}
                </p>

                {error ? (
                  <div className="dzm-error" role="alert">
                    <p>We couldn&apos;t load the products. {error}</p>
                    <button type="button" onClick={() => setListAttempt((n) => n + 1)}>Try again</button>
                  </div>
                ) : loading ? (
                  <div className="dzm-grid" aria-busy="true">
                    {Array.from({ length: 6 }).map((_, i) => <div key={i} className="dzm-sk dzm-sk-card" />)}
                  </div>
                ) : products.length === 0 ? (
                  <div className="dzm-empty">
                    <p>Nothing matches these filters yet.</p>
                    <button type="button" className="dzm-viewall" onClick={goLanding}>Back to the shop</button>
                  </div>
                ) : (
                  <ProductGrid products={products} {...cardProps} />
                )}

                {totalPages > 1 && !error && (
                  <div className="dzm-pager">
                    <button type="button" disabled={page <= 1} onClick={() => { setPage((n) => n - 1); scrollTop(); }}>‹ Previous</button>
                    <span>Page {page} of {totalPages}</span>
                    <button type="button" disabled={page >= totalPages} onClick={() => { setPage((n) => n + 1); scrollTop(); }}>Next ›</button>
                  </div>
                )}
              </div>
            </div>
          </section>
          <TrustStrip />
        </div>
      )}

      {openModal && (
        <DzoneFooter
          openModal={openModal}
          onSubscribed={onSubscribed}
          onHomeLink={(hash) => {
            onClose();
            // The home page's sections are under the shop; scroll once it closes.
            setTimeout(() => {
              if (hash === '#top') window.scrollTo({ top: 0, behavior: 'smooth' });
              else document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
            }, 0);
          }}
        />
      )}
    </div>
  );
}
