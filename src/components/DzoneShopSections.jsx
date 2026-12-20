'use client';

import { useEffect, useRef } from 'react';

/**
 * The D-Zone shop's landing view, laid out like a marketplace: banner
 * carousel, category tiles, product rails, price tiles and store cards.
 * Data comes from GET /api/home; DzoneShop shows it when no category,
 * search or price filter is chosen.
 */

export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const discountOf = (p) => {
  const price = Number(p.price || 0);
  const old = Number(p.oldPrice || 0);
  if (old > price && price > 0) return Math.round((1 - price / old) * 100);
  return 0;
};

const inStock = (p) =>
  Number(p.stock || 0) > 0 || (Array.isArray(p.variants) && p.variants.some((v) => Number(v.stock) > 0));

const needsOptions = (p) => (p.sizes?.length || 0) > 0 || (p.colors?.length || 0) > 0;

/*
 * Built-in D-Zone slides, shown until the admin adds D-Zone banners. They
 * open the D-Zone shop's product list. Photos: Unsplash (free licence).
 */
const FALLBACK_SLIDES = [
  {
    id: 'fallback-ride',
    title: 'Ride-ready gear',
    subtitle: 'Helmets, gloves and riding accessories for every journey.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-ride.jpg',
  },
  {
    id: 'fallback-kitchen',
    title: 'Smart home essentials',
    subtitle: 'Storage, organisers and everyday utility products.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-kitchen.jpg',
  },
  {
    id: 'fallback-living',
    title: 'Upgrade every corner',
    subtitle: 'Lighting, decor and lifestyle products for modern homes.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-living.jpg',
  },
];

const TILE_TINTS = ['#fdecec', '#eaf3ff', '#eefaf1', '#fff6e5', '#f3edff', '#e9f8f8', '#fdeef7', '#f1f3f5'];
const PRICE_TINTS = [
  ['#ED1F24', '#ff6a3d'],
  ['#1f6feb', '#46a3ff'],
  ['#0f9d58', '#3ccf7f'],
  ['#7b3fe4', '#b06cff'],
];

const Icon = {
  chevL: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
  ),
  chevR: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
  ),
};

/* ---------------- Hero carousel ---------------- */

export function HeroBanners({ banners, onShopAll }) {
  const slides = banners && banners.length ? banners : FALLBACK_SLIDES;
  const trackRef = useRef(null);
  const pausedRef = useRef(false);

  const step = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    if (dir > 0 && atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    if (slides.length < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => {
      if (!pausedRef.current && !document.hidden) step(1);
    }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <section
      className="dzm-hero"
      aria-label="Offers"
      onMouseEnter={() => { pausedRef.current = true; }}
      onMouseLeave={() => { pausedRef.current = false; }}
      onFocus={() => { pausedRef.current = true; }}
      onBlur={() => { pausedRef.current = false; }}
    >
      <div className="dzm-wrap dzm-hero-shell">
        <div className={`dzm-hero-track ${slides.length === 1 ? 'single' : ''}`} ref={trackRef}>
          {slides.map((b) => {
            const body = (
              <>
                <picture>
                  {b.mobileImage && <source media="(max-width: 640px)" srcSet={b.mobileImage} />}
                  <img src={b.desktopImage} alt="" loading="eager" />
                </picture>
                <span className="dzm-hero-shade" />
                <span className="dzm-hero-copy">
                  <strong>{b.title}</strong>
                  {b.subtitle && <small>{b.subtitle}</small>}
                  <em>{b.ctaText || 'Shop now'} →</em>
                </span>
              </>
            );
            return b.ctaUrl ? (
              <a key={b.id} href={b.ctaUrl} className="dzm-hero-slide">{body}</a>
            ) : (
              <button key={b.id} type="button" className="dzm-hero-slide" onClick={onShopAll}>{body}</button>
            );
          })}
        </div>
        {slides.length > 1 && (
          <>
            <button type="button" className="dzm-hero-nav prev" onClick={() => step(-1)} aria-label="Previous offer">{Icon.chevL}</button>
            <button type="button" className="dzm-hero-nav next" onClick={() => step(1)} aria-label="Next offer">{Icon.chevR}</button>
          </>
        )}
      </div>
    </section>
  );
}

/* ---------------- Section shell ---------------- */

export function Section({ id, title, action, onAction, tone, children }) {
  return (
    <section className={`dzm-section ${tone ? `dzm-tone-${tone}` : ''}`} id={id}>
      <div className="dzm-wrap">
        <div className="dzm-panel">
          <div className="dzm-head">
            <h2>{title}</h2>
            {onAction && (
              <button type="button" className="dzm-viewall" onClick={onAction}>
                {action || 'View all'} {Icon.chevR}
              </button>
            )}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Category tiles ---------------- */

export function CategoryTiles({ categories, onCategory }) {
  return (
    <div className="dzm-cats">
      {categories.map((c, i) => (
        <button key={c.id} type="button" className="dzm-cat" onClick={() => onCategory(c.slug)}>
          <span className="dzm-cat-media" style={{ background: TILE_TINTS[i % TILE_TINTS.length] }}>
            {c.image ? (
              <img src={c.image} alt="" loading="lazy" />
            ) : (
              <span className="dzm-cat-glyph">{c.icon || c.name.charAt(0)}</span>
            )}
          </span>
          <span className="dzm-cat-name">{c.name}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Products ---------------- */

export function ProductCard({ product: p, saved, onOpen, onAdd, onToggleWishlist }) {
  const off = discountOf(p);
  const available = inStock(p);
  const rating = Number(p.rating || 0);
  return (
    <article
      className="dzm-card"
      role="link"
      tabIndex={0}
      onClick={() => onOpen(p)}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(p); }}
    >
      <div className="dzm-card-media">
        <img src={p.image || '/assets/store-all-dzone.png'} alt={p.name} loading="lazy" />
        {off > 0 && <span className="dzm-off">{off}% off</span>}
        <button
          type="button"
          className={`dzm-wish ${saved ? 'on' : ''}`}
          aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          aria-pressed={saved}
          onClick={(e) => { e.stopPropagation(); onToggleWishlist(p.id); }}
        >
          {saved ? '♥' : '♡'}
        </button>
      </div>
      <div className="dzm-card-body">
        {p.category?.name && <span className="dzm-card-cat">{p.category.name}</span>}
        <h3 className="dzm-card-name">{p.name}</h3>
        {rating > 0 && (
          <span className="dzm-rating">
            <b>{rating.toFixed(1)} ★</b>
            {p.ratingCount ? <span>({Number(p.ratingCount).toLocaleString('en-IN')})</span> : null}
          </span>
        )}
        <div className="dzm-price">
          <strong>{money(p.price)}</strong>
          {off > 0 && <s>{money(p.oldPrice)}</s>}
        </div>
        <button
          type="button"
          className="dzm-add"
          disabled={!available}
          onClick={(e) => {
            e.stopPropagation();
            if (needsOptions(p)) onOpen(p);
            else onAdd(p);
          }}
        >
          {!available ? 'Out of stock' : needsOptions(p) ? 'Choose options' : 'Add to cart'}
        </button>
      </div>
    </article>
  );
}

export function ProductRail({ products, ...cardProps }) {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <div className="dzm-rail">
      <button type="button" className="dzm-rail-nav prev" onClick={() => scroll(-1)} aria-label="Scroll left">{Icon.chevL}</button>
      <div className="dzm-rail-track" ref={ref}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} saved={cardProps.wishlist.includes(String(p.id))} {...cardProps} />
        ))}
      </div>
      <button type="button" className="dzm-rail-nav next" onClick={() => scroll(1)} aria-label="Scroll right">{Icon.chevR}</button>
    </div>
  );
}

export function ProductGrid({ products, ...cardProps }) {
  return (
    <div className="dzm-grid">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} saved={cardProps.wishlist.includes(String(p.id))} {...cardProps} />
      ))}
    </div>
  );
}

/* ---------------- Price tiles ---------------- */

export function PriceTiles({ bands, onPick }) {
  return (
    <div className="dzm-prices">
      {bands.map((b, i) => {
        const [from, to] = PRICE_TINTS[i % PRICE_TINTS.length];
        return (
          <button
            key={b.max}
            type="button"
            className="dzm-price-tile"
            style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
            onClick={() => onPick(b.max)}
          >
            <small>Under</small>
            <strong>{money(b.max)}</strong>
            <span>{b.productCount} product{b.productCount === 1 ? '' : 's'} →</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Stores ---------------- */

export function StoreCards({ onShopAll }) {
  return (
    <div className="dzm-stores" id="stores">
      <button type="button" className="dzm-store" onClick={onShopAll}>
        <img src="/assets/store-all-dzone.png" alt="" loading="lazy" />
        <span className="dzm-store-shade" />
        <span className="dzm-store-copy">
          <img src="/assets/dzone-card-logo.png" alt="D-ZONE" className="dzm-store-logo" />
          <strong>All products in one place</strong>
          <em>Shop D-Zone →</em>
        </span>
      </button>
      <a href="/dream-moto-store" className="dzm-store">
        <img src="/assets/store-dream-moto.png" alt="" loading="lazy" />
        <span className="dzm-store-shade" />
        <span className="dzm-store-copy">
          <img src="/assets/dream-moto-logo.png" alt="Dream Moto" className="dzm-store-logo" />
          <strong>Motorcycle &amp; automotive accessories</strong>
          <em>Visit Dream Moto →</em>
        </span>
      </a>
      <a href="/dream-decore" className="dzm-store">
        <img src="/assets/store-dream-decore.png" alt="" loading="lazy" />
        <span className="dzm-store-shade" />
        <span className="dzm-store-copy">
          <img src="/assets/dream-decore-logo.png" alt="Decore Dreams" className="dzm-store-logo" />
          <strong>Home decor, organisers &amp; lifestyle</strong>
          <em>Visit Decore Dreams →</em>
        </span>
      </a>
    </div>
  );
}

/* ---------------- Trust strip & business banner ---------------- */

export function TrustStrip() {
  const items = [
    ['In-house manufacturing', 'Made by Dream Plastics'],
    ['Made in India', 'Designed for Indian homes and roads'],
    ['Cash on delivery', 'On eligible pincodes'],
    ['Secure payments', 'UPI, cards and netbanking'],
  ];
  return (
    <div className="dzm-wrap">
      <ul className="dzm-trust">
        {items.map(([title, sub]) => (
          <li key={title}>
            <strong>{title}</strong>
            <span>{sub}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BusinessBanner({ onEnquiry }) {
  return (
    <section className="dzm-section">
      <div className="dzm-wrap">
        <div className="dzm-business">
          <div>
            <small>For business</small>
            <h2>Bulk orders, distribution and OEM manufacturing</h2>
            <p>Talk to our team about wholesale prices, dealerships or custom plastic products from Dream Plastics.</p>
          </div>
          <div className="dzm-business-ctas">
            <button type="button" onClick={onEnquiry}>Business enquiry →</button>
            <a href="/affiliate">Become a creator partner</a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Loading & errors ---------------- */

export function LoadError({ message, onRetry }) {
  return (
    <div className="dzm-wrap">
      <div className="dzm-error" role="alert">
        <p>{message}</p>
        <button type="button" onClick={onRetry}>Try again</button>
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="dzm-wrap dzm-skeleton" aria-busy="true" aria-label="Loading">
      <div className="dzm-sk dzm-sk-hero" />
      <div className="dzm-sk-row">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="dzm-sk dzm-sk-tile" />)}
      </div>
      <div className="dzm-sk-row">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="dzm-sk dzm-sk-card" />)}
      </div>
    </div>
  );
}
