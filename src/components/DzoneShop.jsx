'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { getPublicCategories, getPublicProducts, getStorefrontHome, loadWithCache } from '@/lib/publicApi';
import '../app/dzone-market.css';
import '../app/dzone-shop-theme.css';
import DzoneFooter from './DzoneFooter';
import DzoneReviews from './DzoneReviews';
import { optionAvailable, priceFor, productOptions, stockFor } from '@/lib/productOptions';
import { productPath } from '@/lib/seo/site';
import {
  BusinessBanner,
  CategoryBand,
  CategoryTiles,
  FeatureRow,
  HeartIcon,
  HeroBanners,
  HomeSkeleton,
  LoadError,
  PicksTabs,
  PriceTiles,
  ProductGrid,
  ProductRail,
  runningSales,
  SaleSection,
  Section,
  ShopHeader,
  ShopMenu,
  ShopTabBar,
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
const SHOP_PATH = '/shop';

/** The only choice for a size/colour picker, pre-selected; '' when there are several (or none). */
function singleOption(p, kind) {
  if (!p) return '';
  const list = productOptions(p)[kind];
  return list.length === 1 ? list[0] : '';
}

export default function DzoneShop({
  covered,
  onAdd,
  onOpenCart,
  cartCount,
  wishlist,
  onToggleWishlist,
  user,
  onSignIn,
  // Opens the account dashboard on a tab ('orders', 'wishlist', ...); asks to sign in first.
  onOpenAccount,
  onSignOut,
  initialCategory = '',
  initialProduct = null,
  // Approved reviews for initialProduct, loaded on the server (/shop/[slug]).
  initialReviews = null,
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
  const [menuOpen, setMenuOpen] = useState(false); // the phone header's three-line menu
  // Landing view (GET /api/home) until a category, search or price is chosen,
  // or "View all" asks for the full list.
  const [browseAll, setBrowseAll] = useState(false);
  const [home, setHome] = useState(null);
  const [homeError, setHomeError] = useState('');
  const [saleClock, setSaleClock] = useState(0); // when `home.sales` was last checked for ended sales
  // Bumped by "Try again" to reload the landing data or the product list.
  const [homeAttempt, setHomeAttempt] = useState(0);
  const [listAttempt, setListAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Seeded from initialProduct so /shop/[slug] renders the product page on the server.
  const [detail, setDetail] = useState(initialProduct);
  const [activeImg, setActiveImg] = useState(initialProduct?.image || '');
  const [size, setSize] = useState(() => singleOption(initialProduct, 'sizes'));
  const [color, setColor] = useState(() => singleOption(initialProduct, 'colors'));
  // Products shown so far, by page address, so Back/Forward can reopen them.
  const visitedRef = useRef(
    new Map(initialProduct?.slug ? [[productPath(initialProduct.slug), initialProduct]] : [])
  );

  useEffect(() => {
    let active = true;
    loadWithCache('shop-categories', () => getPublicCategories('d-zone'), (list) => active && setCategories(list))
      .catch(() => active && setCategories([]));
    return () => {
      active = false;
    };
  }, [homeAttempt]);

  const landing = !browseAll && !category && !query && band === 0;

  useEffect(() => {
    let active = true;
    setHomeError('');
    loadWithCache('shop-home', () => getStorefrontHome('d-zone'), (data) => active && setHome(data))
      .catch((e) => active && setHomeError(e instanceof Error ? e.message : 'Could not load the shop.'));
    return () => {
      active = false;
    };
  }, [homeAttempt]);

  // When a sale ends, take it off the page, then reload for normal prices once
  // the server's one-minute cache has passed.
  useEffect(() => {
    const now = Date.now();
    setSaleClock(now);
    const next = Math.min(...runningSales(home?.sales, now).map((s) => s.ends)) - now;
    if (!(next < 86_400_000)) return undefined; // none, or not today
    const hide = setTimeout(() => setSaleClock(Date.now()), next + 50);
    const reload = setTimeout(() => setHomeAttempt((n) => n + 1), next + 61_000);
    return () => {
      clearTimeout(hide);
      clearTimeout(reload);
    };
  }, [home]);
  const sales = saleClock ? runningSales(home?.sales, saleClock) : [];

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
      if (e.key === 'Escape' && !covered) setDetail(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [covered]);

  // Opened from a home-page card: go straight to that product.
  useEffect(() => {
    if (initialProduct) openDetail(initialProduct);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProduct]);

  // A product page has its own address, /shop/<slug>. Leaving it (Back, a
  // category, search, Escape...) returns the address to /shop.
  useEffect(() => {
    if (detail) return;
    if (!window.location.pathname.startsWith(`${SHOP_PATH}/`)) return;
    if (window.history.state?.dzProduct) window.history.back();
    else window.history.replaceState(null, '', SHOP_PATH);
  }, [detail]);

  // Back/Forward between the list and a product page.
  useEffect(() => {
    const onPop = () => {
      const path = window.location.pathname;
      if (path === SHOP_PATH) {
        setDetail(null);
        return;
      }
      if (!path.startsWith(`${SHOP_PATH}/`)) return;
      const seen = visitedRef.current.get(path);
      if (seen) {
        openDetail(seen);
      } else {
        window.history.replaceState(null, '', SHOP_PATH);
        setDetail(null);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickCategory = (slug) => {
    setCategory(slug);
    setPage(1);
    setDetail(null);
  };

  // The shop scrolls inside its own full-screen panel, so it gets its own smooth scroller.
  const shopRef = useRef(null);
  const lenisRef = useRef(null);
  useEffect(() => {
    const lenis = new Lenis({
      wrapper: shopRef.current,
      content: shopRef.current,
      // Read the height live: the panel's content changes with every view.
      naiveDimensions: true,
      autoRaf: true,
      allowNestedScroll: true,
      respectReducedMotion: true,
    });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Jumps go through Lenis so they win over a glide that is still running.
  const scrollTop = () => lenisRef.current?.scrollTo(0, { immediate: true, force: true });
  const scrollToId = (id) => {
    const el = document.getElementById(id);
    if (el) lenisRef.current?.scrollTo(el);
  };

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

  // A part of the landing page, from anywhere in the shop.
  const showSection = (id) => {
    if (!landing || detail) goLanding();
    setTimeout(() => scrollToId(id), 60);
  };
  const showDeals = () => showSection('dzs-deals');

  // The bell's list: sales and deals that are on now.
  const alerts = [
    ...sales.map((s) => ({
      id: `sale-${s.id}`,
      title: s.name,
      text: s.discountPercent === null ? 'Special prices for a short time' : `${s.discountPercent}% off while the sale lasts`,
      onClick: () => showSection('dzs-sales'),
    })),
    ...(home?.deals.length
      ? [{
          id: `deals-${home.deals.map((p) => p.id).join(',')}`,
          title: "Today's best deals",
          text: `${home.deals.length} product${home.deals.length === 1 ? '' : 's'} at a lower price`,
          onClick: showDeals,
        }]
      : []),
  ];

  const openAccountTab = () => (onOpenAccount ? onOpenAccount(user ? 'menu' : undefined) : onSignIn());
  const openWishlist = () => (onOpenAccount ? onOpenAccount('wishlist') : onSignIn());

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
    setSize(singleOption(p, 'sizes'));
    setColor(singleOption(p, 'colors'));
    if (p.slug) {
      const path = productPath(p.slug);
      visitedRef.current.set(path, p);
      if (window.location.pathname !== path) {
        window.history.pushState({ dzShop: true, dzProduct: true }, '', path);
      }
    }
  };

  // Returns true when the item went into the cart.
  const addFromDetail = () => {
    const opts = productOptions(detail);
    const needSize = opts.sizes.length > 0;
    const needColor = opts.colors.length > 0;
    if ((needSize && !size) || (needColor && !color)) {
      setError(`Please choose ${needSize && !size ? 'a size' : 'a colour'} first.`);
      return false;
    }
    if (stockFor(detail, size, color) <= 0) {
      setError('That option is out of stock. Please choose another.');
      return false;
    }
    setError('');
    onAdd(detail, { size: size || undefined, color: color || undefined });
    return true;
  };

  // On the product page, stock follows the chosen size/colour.
  const inStock = (p) => (p === detail ? stockFor(p, size, color) : Number(p.stock ?? 1)) > 0;
  const detailOpts = detail ? productOptions(detail) : { sizes: [], colors: [] };
  const detailPrice = detail ? priceFor(detail, size, color) : 0;
  // A picker for one option kind; choices that are sold out with the other pick are disabled.
  const optionSelect = (kind, label, values, value, setValue) => (
    <label className="az-opt">
      <b>{label}</b>
      <select
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError('');
        }}
      >
        <option value="">Select</option>
        {values.map((v) => {
          const ok = optionAvailable(detail, kind, v, size, color);
          return (
            <option key={v} value={v} disabled={!ok}>
              {v}{ok ? '' : ' (out of stock)'}
            </option>
          );
        })}
      </select>
    </label>
  );
  const off = (p) => {
    const old = Number(p.oldPrice || 0);
    return old > p.price ? Math.round((1 - p.price / old) * 100) : 0;
  };
  const currentCategory = categories.find((c) => c.slug === category);
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE);

  return (
    <div className="az-shop" ref={shopRef} role="dialog" aria-label="D-Zone Shop">
      <ShopHeader
        categories={categories}
        category={category}
        search={search}
        onSearchChange={setSearch}
        onSearch={() => {
          setQuery(search.trim());
          setPage(1);
          setDetail(null);
          scrollTop();
        }}
        onCategory={(slug) => { pickCategory(slug); scrollTop(); }}
        onAllCategories={() => { setCategory(''); showAll(); }}
        onDeals={showDeals}
        onLogo={goLanding}
        onMenu={() => setMenuOpen(true)}
        menuOpen={menuOpen}
        user={user}
        onAccount={openAccountTab}
        onWishlist={openWishlist}
        alerts={alerts}
        wishlistCount={wishlist.length}
        onCart={onOpenCart}
        cartCount={cartCount}
        onTrack={openModal ? () => openModal({ type: 'track' }) : undefined}
        onContact={openModal ? () => openModal({ type: 'enquiry', title: 'Contact Us' }) : undefined}
      />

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
                <img src={activeImg || detail.image || '/assets/store-all-dzone.webp'} alt={detail.name} />
              </div>
            </div>

            <div className="az-pdp-info">
              <h1>{detail.name}</h1>
              <a
                href="#dz-reviews"
                className="az-rating-link"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToId('dz-reviews');
                }}
              >
                {detail.ratingCount ? (
                  <Stars value={detail.rating} count={detail.ratingCount} />
                ) : (
                  <span className="az-rating-none">Be the first to review</span>
                )}
              </a>
              <hr />
              <div className="az-pdp-price">
                {off(detail) > 0 && <span className="az-off">-{off(detail)}%</span>}
                <span className="az-price-big">{money(detailPrice)}</span>
              </div>
              {off(detail) > 0 && (
                <p className="az-mrp">
                  M.R.P.: <s>{money(detail.oldPrice)}</s>
                </p>
              )}
              <p className="az-tax">Inclusive of all taxes</p>
              {detailOpts.sizes.length > 0 && optionSelect('size', 'Size', detailOpts.sizes, size, setSize)}
              {detailOpts.colors.length > 0 && optionSelect('color', 'Colour', detailOpts.colors, color, setColor)}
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
              <div className="az-price-big">{money(detailPrice)}</div>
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
              <button type="button" className={`az-btn-wish ${wishlist.includes(detail.id) ? 'on' : ''}`} onClick={() => onToggleWishlist(detail.id)}>
                <HeartIcon />
                {wishlist.includes(detail.id) ? 'Saved to Wishlist' : 'Add to Wishlist'}
              </button>
              <p className="az-sold">Sold by <b>D-Zone</b></p>
            </aside>
          </div>
          <DzoneReviews
            product={detail}
            user={user}
            onSignIn={onSignIn}
            initialReviews={initialProduct && detail.id === initialProduct.id ? initialReviews : null}
          />
        </div>
      ) : landing ? (
        /* ---------------- Landing (marketplace) ---------------- */
        <div className="dzs-landing">
          <div className="dzs-wrap dzs-stack">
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

            {home && home.categories.length > 0 && (
              <Section title="Shop by Category" className="dzx-cats-section">
                <CategoryTiles categories={home.categories} onCategory={pickFromLanding} onAll={showAll} />
              </Section>
            )}

            {home && (
              <PicksTabs topPicks={home.topPicks} newArrivals={home.newArrivals} onSeeAll={showAll} {...cardProps} />
            )}

            {sales.length > 0 && (
              <div className="dzx-sales" id="dzs-sales">
                {sales.map((sale) => (
                  <SaleSection key={sale.id} sale={sale} {...cardProps} />
                ))}
              </div>
            )}

            {home && home.deals.length > 0 && (
              <Section
                id="dzs-deals"
                title="Today's Best Deals"
                subtitle="Limited-time offers on customer favourites"
                onAction={showAll}
                action="View all deals"
              >
                <ProductRail products={home.deals} {...cardProps} />
              </Section>
            )}

            {home && <StoreCards onShopAll={showAll} />}

            {home && home.priceBands.length > 0 && (
              <Section title="Shop by Price">
                <PriceTiles bands={home.priceBands} onPick={pickMaxPrice} />
              </Section>
            )}
          </div>

          {/* Category rows alternate between a full-width band and a banner + product panel. */}
          {home &&
            home.categoryRows.map((row, i) =>
              i % 2 === 0 ? (
                <CategoryBand
                  key={row.category.id}
                  title={row.category.name}
                  products={row.products}
                  onOpen={cardProps.onOpen}
                  onViewAll={() => pickFromLanding(row.category.slug)}
                />
              ) : (
                <div key={row.category.id} className="dzs-wrap">
                  <FeatureRow
                    category={row.category}
                    products={row.products}
                    onShop={() => pickFromLanding(row.category.slug)}
                    {...cardProps}
                  />
                </div>
              )
            )}

          {home && (
            <div className="dzs-wrap dzs-stack">
              {home.bestsellers.length > 0 && (
                <Section title="Bestsellers" subtitle="What D-Zone customers buy most" onAction={showAll}>
                  <ProductRail products={home.bestsellers} {...cardProps} />
                </Section>
              )}

              {openModal && (
                <BusinessBanner onEnquiry={() => openModal({ type: 'enquiry', title: 'Business & B2B Enquiry' })} />
              )}

              <TrustStrip />
            </div>
          )}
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
          <div className="dzm-wrap dzm-trust-wrap">
            <TrustStrip />
          </div>
        </div>
      )}

      {openModal && (
        <DzoneFooter
          openModal={openModal}
          onSubscribed={onSubscribed}
          shopLinks={[
            { label: 'Shop Home', onClick: goLanding },
            { label: 'All Products', onClick: () => { goLanding(); showAll(); } },
            ...categories.slice(0, 4).map((c) => ({
              label: c.name,
              onClick: () => { goLanding(); pickCategory(c.slug); },
            })),
          ]}
        />
      )}

      {menuOpen && (
        <ShopMenu
          onClose={() => setMenuOpen(false)}
          user={user}
          onSignIn={onSignIn}
          onAccount={(tab) => (onOpenAccount ? onOpenAccount(tab) : onSignIn())}
          onSignOut={onSignOut}
          categories={categories}
          category={detail ? '' : category}
          onCategory={(slug) => { goLanding(); pickCategory(slug); }}
          onAllProducts={() => { goLanding(); showAll(); }}
          onDeals={home?.deals.length ? showDeals : undefined}
          openModal={openModal}
        />
      )}

      <ShopTabBar
        active={landing && !detail ? 'home' : 'categories'}
        onHome={goLanding}
        onCategories={() => { goLanding(); showAll(); }}
        onCart={onOpenCart}
        cartCount={cartCount}
        onWishlist={openWishlist}
        wishlistCount={wishlist.length}
        onProfile={openAccountTab}
      />
    </div>
  );
}
