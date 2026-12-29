'use client';

import { useEffect, useRef, useState } from 'react';
import { needsOptions } from '@/lib/productOptions';
import { productPath } from '@/lib/seo/site';

/**
 * The D-Zone shop's landing page, laid out like the marketplace design in
 * Figma: announcement bar, dark header and category nav, a large rotating
 * banner beside a smaller one, pastel category tiles, a trust bar, deal
 * cards, promo tiles, price tiles, themed category bands and feature rows.
 * Data comes from GET /api/home; DzoneShop shows it when no category,
 * search or price filter is chosen.
 */

const ICONS = '/assets/shop';

export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const discountOf = (p) => {
  const price = Number(p.price || 0);
  const old = Number(p.oldPrice || 0);
  if (old > price && price > 0) return Math.round((1 - price / old) * 100);
  return 0;
};

const inStock = (p) =>
  Number(p.stock || 0) > 0 || (Array.isArray(p.variants) && p.variants.some((v) => Number(v.stock) > 0));


/*
 * Built-in D-Zone slides, shown until the admin adds D-Zone banners. They
 * open the D-Zone shop's product list. Photos: Unsplash (free licence).
 */
const FALLBACK_SLIDES = [
  {
    id: 'fallback-ride',
    title: 'Ride-ready gear',
    subtitle: 'Helmets, gloves and riding accessories',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-ride.jpg',
  },
  {
    id: 'fallback-kitchen',
    title: 'Smart home essentials',
    subtitle: 'Storage, organisers and everyday utility',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-kitchen.jpg',
  },
  {
    id: 'fallback-living',
    title: 'Upgrade every corner',
    subtitle: 'Lighting, decor and lifestyle for modern homes',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-living.jpg',
  },
  {
    id: 'fallback-storage',
    title: 'Organise your space',
    subtitle: 'Cabinets, racks and storage for every room',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-storage.jpg',
  },
];

// Category tile backgrounds, in the design's order.
const TILE_TINTS = ['#ffe7ed', '#e5eefe', '#fdf6cf', '#fce4fe', '#fde6ed', '#e7f6de', '#dcf5f6', '#fff1df'];

/* ---------------- Header ---------------- */

export function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 20.3 4.9 13.4C3.3 11.8 2.5 10.4 2.5 8.7a4.7 4.7 0 0 1 8.3-3l1.2 1.3 1.2-1.3a4.7 4.7 0 0 1 8.3 3c0 1.7-.8 3.1-2.4 4.7Z" />
    </svg>
  );
}

/** "All Categories" button; the list shows only after a click. */
function CategoryMenu({ categories, category, onCategory, onAllCategories }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // Close only the list, not the product page under it.
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const pick = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className="dzs-allcats-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="dzs-allcats"
        aria-expanded={open}
        aria-controls="dzs-allcats-list"
        onClick={() => setOpen((o) => !o)}
      >
        All Categories
        <img src={`${ICONS}/chevron-down.svg`} width="12" height="12" alt="" />
      </button>
      {open && (
        <ul className="dzs-allcats-list" id="dzs-allcats-list">
          <li>
            <button type="button" onClick={() => pick(onAllCategories)}>All products</button>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={category === c.slug ? 'on' : ''}
                aria-current={category === c.slug ? 'true' : undefined}
                onClick={() => pick(() => onCategory(c.slug))}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ShopHeader({
  categories,
  category,
  search,
  onSearchChange,
  onSearch,
  onCategory,
  onAllCategories,
  onDeals,
  onLogo,
  user,
  onAccount,
  onWishlist,
  wishlistCount,
  onCart,
  cartCount,
  onTrack,
  onContact,
}) {
  const firstName = user ? String(user.name || '').split(' ')[0] : '';
  return (
    <div className="dzs-top">
      <div className="dzs-announce">
        <div className="dzs-wrap dzs-announce-inner">
          <p>
            <img src={`${ICONS}/sparkles.svg`} width="16" height="16" alt="" />
            <span>Fresh deals on D-Zone products every day</span>
            <button type="button" onClick={onDeals}>Shop Now</button>
          </p>
          <div className="dzs-announce-links">
            {onContact && (
              <button type="button" onClick={onContact}>
                <img src={`${ICONS}/phone.svg`} width="14" height="14" alt="" />
                <b>Contact us</b>
              </button>
            )}
            {onContact && onTrack && <span aria-hidden="true">|</span>}
            {onTrack && (
              <button type="button" onClick={onTrack}>Track Order</button>
            )}
          </div>
        </div>
      </div>

      <header className="dzs-header">
        <div className="dzs-wrap dzs-header-inner">
          <button type="button" className="dzs-logo" aria-label="D-ZONE shop home" onClick={onLogo}>
            <img src="/assets/home/logo-header.svg" width="176" height="32" alt="D-ZONE" />
          </button>
          <form
            className="dzs-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              onSearch();
            }}
          >
            <input
              type="search"
              placeholder="Search for products, brands and more..."
              aria-label="Search D-Zone"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            <button type="submit" aria-label="Search">
              <img src={`${ICONS}/search.svg`} width="18" height="18" alt="" />
            </button>
          </form>
          <div className="dzs-actions">
            <button type="button" className="dzs-account" onClick={onAccount} aria-label={user ? `Account, ${firstName}` : 'Sign in or register'}>
              <img src={`${ICONS}/user.svg`} width="20" height="20" alt="" />
              <span>
                <b>{user ? `Hi, ${firstName}` : 'Sign In / Register'}</b>
                <small>Account &amp; Orders</small>
              </span>
            </button>
            <button type="button" className="dzs-icon-btn" onClick={onWishlist} aria-label="Wishlist">
              <span className="dzs-icon-wrap">
                <img src={`${ICONS}/heart.svg`} width="22" height="22" alt="" />
                {wishlistCount > 0 && <span className="dzs-count">{wishlistCount}</span>}
              </span>
              <span className="dzs-icon-label">Wishlist</span>
            </button>
            <button type="button" className="dzs-icon-btn" onClick={onCart} aria-label="Cart">
              <span className="dzs-icon-wrap">
                <img src={`${ICONS}/cart.svg`} width="22" height="22" alt="" />
                {cartCount > 0 && <span className="dzs-count">{cartCount}</span>}
              </span>
              <span className="dzs-icon-label">Cart</span>
            </button>
          </div>
        </div>
      </header>

      <nav className="dzs-nav" aria-label="Categories">
        <div className="dzs-wrap dzs-nav-inner">
          <CategoryMenu
            categories={categories}
            category={category}
            onCategory={onCategory}
            onAllCategories={onAllCategories}
          />
          <span className="dzs-nav-divider" aria-hidden="true" />
          <div className="dzs-nav-links">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={category === c.slug ? 'on' : ''}
                aria-current={category === c.slug ? 'true' : undefined}
                onClick={() => onCategory(c.slug)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </nav>
    </div>
  );
}

/* ---------------- Hero banners ---------------- */

/** Title split as in the design: the last word on its own line in red. */
function BannerTitle({ title, big = 114, small = 84, width = 350 }) {
  const words = String(title || '').trim().toUpperCase().split(/\s+/);
  const last = words.length > 1 ? words.pop() : '';
  const first = words.join(' ');
  // Shrink long words so each line fits the copy column (sizes are at the 840px design width).
  const fit = (text, max) => Math.max(36, Math.min(max, Math.floor(width / (0.52 * Math.max(1, text.length)))));
  return (
    <strong className="dzs-banner-title">
      <span style={{ '--fs': fit(first, big) }}>{first}</span>
      {last && <span className="red" style={{ '--fs': fit(last, small) }}>{last}</span>}
    </strong>
  );
}

function BannerLink({ banner, onShopAll, className, children, label }) {
  return banner.ctaUrl ? (
    <a href={banner.ctaUrl} className={className} aria-label={label}>{children}</a>
  ) : (
    <button type="button" className={className} onClick={onShopAll} aria-label={label}>{children}</button>
  );
}

export function HeroBanners({ banners, onShopAll }) {
  // One full-width carousel of up to 4 banners.
  const slides = (banners && banners.length ? banners : FALLBACK_SLIDES).slice(0, 4);
  const [index, setIndex] = useState(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => {
      if (!pausedRef.current && !document.hidden) setIndex((i) => (i + 1) % slides.length);
    }, 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  const current = Math.min(index, slides.length - 1);
  const go = (step) => setIndex((current + step + slides.length) % slides.length);

  return (
    <section className="dzs-hero single" aria-label="Offers">
      <div
        className="dzs-hero-main"
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => { pausedRef.current = false; }}
        onFocus={() => { pausedRef.current = true; }}
        onBlur={() => { pausedRef.current = false; }}
      >
        {slides.map((b, i) => (
          <BannerLink
            key={b.id}
            banner={b}
            onShopAll={onShopAll}
            className={`dzs-hero-slide ${i === current ? 'on' : ''}`}
            label={b.title}
          >
            <picture>
              {b.mobileImage && <source media="(max-width: 640px)" srcSet={b.mobileImage} />}
              <img src={b.desktopImage} alt="" loading={i === 0 ? 'eager' : 'lazy'} />
            </picture>
            <span className="dzs-hero-shade" />
            <span className="dzs-hero-copy" aria-hidden={i !== current}>
              <BannerTitle title={b.title} />
              {b.subtitle && <small>{b.subtitle}</small>}
              <em>{b.ctaText || 'Shop now'}</em>
            </span>
          </BannerLink>
        ))}
        {slides.length > 1 && (
          <>
            <button type="button" className="dzs-hero-arrow prev" aria-label="Previous offer" onClick={() => go(-1)}>
              <img src="/assets/shop/chevron-left.svg" alt="" />
            </button>
            <button type="button" className="dzs-hero-arrow next" aria-label="Next offer" onClick={() => go(1)}>
              <img src="/assets/shop/chevron-right.svg" alt="" />
            </button>
            <div className="dzs-hero-dots" role="tablist" aria-label="Choose offer">
              {slides.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={i === current}
                  aria-label={`Offer ${i + 1}: ${b.title}`}
                  className={i === current ? 'on' : ''}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* ---------------- Section shell ---------------- */

export function Section({ id, title, subtitle, action, onAction, children, className = '' }) {
  return (
    <section className={`dzs-section ${className}`} id={id}>
      <div className="dzs-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {onAction && (
          <button type="button" className="dzs-viewall" onClick={onAction}>
            {action || 'View all'} →
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/* ---------------- Category tiles ---------------- */

export function CategoryTiles({ categories, onCategory }) {
  return (
    <div className="dzs-cats">
      {categories.map((c, i) => (
        <button
          key={c.id}
          type="button"
          className="dzs-cat"
          style={{ background: TILE_TINTS[i % TILE_TINTS.length] }}
          onClick={() => onCategory(c.slug)}
        >
          <span className="dzs-cat-media">
            {c.image ? <img src={c.image} alt="" loading="lazy" /> : <span className="dzs-cat-glyph">{c.icon || c.name.charAt(0)}</span>}
          </span>
          <span className="dzs-cat-name">{c.name}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Trust bar ---------------- */

export function TrustStrip() {
  const items = [
    { icon: '/assets/home/icon-factory.svg', tint: '#f4eeff', title: 'In-house Manufacturing', sub: 'Made by Dream Plastics' },
    { icon: '/assets/home/icon-award.svg', tint: '#f9f5e8', title: 'Made in India', sub: 'For Indian homes and roads' },
    { icon: `${ICONS}/truck.svg`, tint: '#e8f7ee', title: 'Cash on Delivery', sub: 'On eligible pincodes' },
    { icon: '/assets/home/icon-shield.svg', tint: '#eaf2ff', title: 'Secure Payments', sub: 'Your details stay protected' },
  ];
  return (
    <ul className="dzs-trust">
      {items.map((it) => (
        <li key={it.title}>
          <span className="dzs-trust-icon" style={{ background: it.tint }}>
            <img src={it.icon} width="20" height="20" alt="" />
          </span>
          <span>
            <strong>{it.title}</strong>
            <small>{it.sub}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- Products ---------------- */

export function ProductCard({ product: p, saved, onOpen, onAdd, onToggleWishlist, compact = false }) {
  const off = discountOf(p);
  const available = inStock(p);
  const rating = Number(p.rating || 0);
  return (
    <article
      className={`dzs-card ${compact ? 'compact' : ''}`}
      role="link"
      tabIndex={0}
      aria-label={p.name}
      onClick={() => onOpen(p)}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(p); }}
    >
      <div className="dzs-card-media">
        <img src={p.image || '/assets/store-all-dzone.webp'} alt="" loading="lazy" />
        {off > 0 && !compact && <span className="dzs-badge">{off}% OFF</span>}
        <button
          type="button"
          className={`dzs-heart ${saved ? 'on' : ''}`}
          aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          aria-pressed={saved}
          onClick={(e) => { e.stopPropagation(); onToggleWishlist(p.id); }}
        >
          <HeartIcon />
        </button>
        <button
          type="button"
          className="dzs-plus"
          disabled={!available}
          aria-label={!available ? `${p.name} is out of stock` : needsOptions(p) ? `Choose options for ${p.name}` : `Add ${p.name} to cart`}
          title={!available ? 'Out of stock' : needsOptions(p) ? 'Choose options' : 'Add to cart'}
          onClick={(e) => {
            e.stopPropagation();
            if (needsOptions(p)) onOpen(p);
            else onAdd(p);
          }}
        >
          <img src={`${ICONS}/plus.svg`} width="16" height="16" alt="" />
        </button>
      </div>
      <div className="dzs-card-info">
        <h3 className="dzs-card-name">
          {p.slug ? (
            // A real link to the product page, for crawlers and new-tab opens; a plain click opens it in place.
            <a
              href={productPath(p.slug)}
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpen(p);
              }}
            >
              {p.name}
            </a>
          ) : (
            p.name
          )}
        </h3>
        <div className="dzs-pricing">
          <b>{money(p.price)}</b>
          {off > 0 && <s>{money(p.oldPrice)}</s>}
          {off > 0 && <em>{compact ? `${off}% off` : `${off}% OFF`}</em>}
        </div>
        {!available ? (
          <span className="dzs-oos">Out of stock</span>
        ) : rating > 0 && !compact ? (
          <span className="dzs-rating">
            <img src={`${ICONS}/star.svg`} width="14" height="14" alt="" />
            <b>{rating.toFixed(1)}</b>
            {p.ratingCount ? <span>({Number(p.ratingCount).toLocaleString('en-IN')})</span> : null}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function Arrows({ onPrev, onNext, light = false }) {
  return (
    <>
      <button type="button" className={`dzs-arrow prev ${light ? 'light' : ''}`} onClick={onPrev} aria-label="Scroll left">
        <img src={`${ICONS}/chevron-left.svg`} width="16" height="16" alt="" />
      </button>
      <button type="button" className={`dzs-arrow next ${light ? 'light' : ''}`} onClick={onNext} aria-label="Scroll right">
        <img src={`${ICONS}/chevron-right.svg`} width="16" height="16" alt="" />
      </button>
    </>
  );
}

const useScroller = () => {
  const ref = useRef(null);
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  return [ref, scroll];
};

export function ProductRail({ products, ...cardProps }) {
  const [ref, scroll] = useScroller();
  return (
    <div className="dzs-rail">
      {products.length > 6 && <Arrows onPrev={() => scroll(-1)} onNext={() => scroll(1)} />}
      <div className="dzs-rail-track" ref={ref}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} saved={cardProps.wishlist.includes(String(p.id))} {...cardProps} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- Flash sales and limited-time deals ---------------- */

/** The sales still running at `now`, each with the time its countdown ends. */
export function runningSales(sales, now) {
  return (sales || [])
    .map((s) => {
      const products = s.products.filter((p) => !p.saleEndsAt || Date.parse(p.saleEndsAt) > now);
      // Deals end one by one; count down to the next.
      const ends = s.discountPercent === null
        ? Math.min(...products.map((p) => Date.parse(p.saleEndsAt || s.endsAt)))
        : Date.parse(s.endsAt);
      return { ...s, products, ends };
    })
    .filter((s) => s.products.length > 0 && s.ends > now);
}

function Countdown({ ends }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((ends - now) / 1000));
  const two = (n) => String(n).padStart(2, '0');
  const days = Math.floor(left / 86400);
  return (
    <span className="dzs-countdown" role="timer" aria-live="off">
      {days > 0 && `${days}d `}
      {two(Math.floor((left % 86400) / 3600))}:{two(Math.floor((left % 3600) / 60))}:{two(left % 60)}
    </span>
  );
}

export function SaleSection({ sale, ...cardProps }) {
  const isDeals = sale.discountPercent === null;
  return (
    <section className="dzs-section dzs-sale">
      <div className="dzs-head">
        <div>
          <h2>{sale.name}</h2>
          <p>{isDeals ? 'Special prices for a short time' : `${sale.discountPercent}% off while the sale lasts`}</p>
        </div>
        <div className="dzs-sale-ends">
          {isDeals && sale.products.length > 1 ? 'Next deal ends in' : 'Ends in'} <Countdown ends={sale.ends} />
        </div>
      </div>
      <ProductRail products={sale.products} {...cardProps} />
    </section>
  );
}

export function ProductGrid({ products, ...cardProps }) {
  return (
    <div className="dzs-grid">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} saved={cardProps.wishlist.includes(String(p.id))} {...cardProps} />
      ))}
    </div>
  );
}

/* ---------------- Promo tiles ---------------- */

export function StoreCards({ onShopAll }) {
  // D-Zone promos only; every tile opens D-Zone's own products.
  const tiles = [
    { key: 'kitchen', lead: 'Cook in', name: 'Style', img: '/assets/banners/dzone-cooking.jpg' },
    { key: 'home', lead: 'Upgrade your', name: 'Home', img: '/assets/banners/dzone-home.jpg' },
    { key: 'made', lead: 'Made in', name: 'India', img: '/assets/home/manufacturing-floor.webp' },
  ];
  return (
    <div className="dzs-promos" id="stores">
      {tiles.map((t) => {
        const body = (
          <>
            <img src={t.img} alt="" loading="lazy" className="dzs-promo-bg" />
            <span className="dzs-promo-shade" />
            <img src="/assets/home/logo-header.svg" alt="D-ZONE" className="dzs-promo-logo" />
            <span className="dzs-promo-copy">
              <i>{t.lead}</i>
              <strong>{t.name}</strong>
              <span className="dzs-promo-cta">
                Shop Now
                <img src={`${ICONS}/arrow-circle.svg`} width="52" height="52" alt="" />
              </span>
            </span>
          </>
        );
        return (
          <button key={t.key} type="button" className="dzs-promo" onClick={onShopAll} aria-label={`${t.lead} ${t.name}: shop now`}>{body}</button>
        );
      })}
    </div>
  );
}

/* ---------------- Price tiles ---------------- */

export function PriceTiles({ bands, onPick }) {
  return (
    <div className="dzs-prices">
      {bands.map((b) => (
        <button
          key={b.max}
          type="button"
          className="dzs-price-tile"
          aria-label={`Under ${money(b.max)}: ${b.productCount} product${b.productCount === 1 ? '' : 's'}`}
          onClick={() => onPick(b.max)}
        >
          <small>Under</small>
          <strong>{money(b.max)}</strong>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Category band (like "Back to School") ---------------- */

export function CategoryBand({ title, products, onOpen, onViewAll }) {
  const [ref, scroll] = useScroller();
  return (
    <section className="dzs-band">
      <h2 className="dzs-band-title">{title}</h2>
      <div className="dzs-band-bg">
        <div className="dzs-wrap dzs-band-inner">
          {products.length > 7 && <Arrows light onPrev={() => scroll(-1)} onNext={() => scroll(1)} />}
          <div className="dzs-band-track" ref={ref}>
            {products.map((p) => (
              <button key={p.id} type="button" className="dzs-band-item" onClick={() => onOpen(p)}>
                <span className="dzs-band-box">
                  <img src={p.image || '/assets/store-all-dzone.webp'} alt="" loading="lazy" />
                </span>
                <span className="dzs-band-name">{p.name}</span>
                <span className="dzs-band-price">{money(p.price)}</span>
              </button>
            ))}
          </div>
          {onViewAll && (
            <button type="button" className="dzs-band-all" onClick={onViewAll}>
              See everything in {title} →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Feature row (like "Track Every Move") ---------------- */

export function FeatureRow({ category, products, onShop, ...cardProps }) {
  const [ref, scroll] = useScroller();
  const art = category.image || products.find((p) => p.image)?.image;
  return (
    <section className="dzs-feature">
      <button type="button" className={`dzs-feature-banner ${category.image ? 'photo' : ''}`} onClick={onShop}>
        {art && <img src={art} alt="" loading="lazy" />}
        <span className="dzs-feature-shade" />
        <strong>{category.name}</strong>
        <em>
          SHOP NOW
          <img src={`${ICONS}/arrow-right.svg`} width="12" height="12" alt="" />
        </em>
      </button>
      <div className="dzs-feature-panel">
        <div className="dzs-feature-head">
          <h2>Best of {category.name}</h2>
          <p>Top picks from {category.name}, made for every day.</p>
        </div>
        <div className="dzs-feature-rail">
          {products.length > 4 && <Arrows onPrev={() => scroll(-1)} onNext={() => scroll(1)} />}
          <div className="dzs-feature-track" ref={ref}>
            {products.map((p) => (
              <ProductCard key={p.id} product={p} compact saved={cardProps.wishlist.includes(String(p.id))} {...cardProps} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Business banner ---------------- */

export function BusinessBanner({ onEnquiry }) {
  return (
    <section className="dzs-business">
      <div>
        <small>For business</small>
        <h2>Bulk orders, distribution and OEM manufacturing</h2>
        <p>Talk to our team about wholesale prices, dealerships or custom plastic products from Dream Plastics.</p>
      </div>
      <div className="dzs-business-ctas">
        <button type="button" onClick={onEnquiry}>Business enquiry →</button>
        <a href="/affiliate">Become a creator partner</a>
      </div>
    </section>
  );
}

/* ---------------- Loading & errors ---------------- */

export function LoadError({ message, onRetry }) {
  return (
    <div className="dzm-error" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="dzm-skeleton" aria-busy="true" aria-label="Loading">
      <div className="dzm-sk-row dzm-sk-hero-row">
        <div className="dzm-sk dzm-sk-hero" />
        <div className="dzm-sk dzm-sk-hero" />
      </div>
      <div className="dzm-sk-row">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="dzm-sk dzm-sk-tile" />)}
      </div>
      <div className="dzm-sk-row">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="dzm-sk dzm-sk-card" />)}
      </div>
    </div>
  );
}
