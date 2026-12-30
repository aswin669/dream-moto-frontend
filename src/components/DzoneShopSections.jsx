'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Award, Bell, Bike, Briefcase, CircleHelp, CookingPot, Factory, Hand, Heart, House, LayoutGrid, Lightbulb, LogOut, Menu,
  Package, Percent, Phone, Plus, RotateCcw, Search, ShieldCheck, ShoppingCart, Sofa, Tag, Truck, User, Users, Wrench, X,
} from 'lucide-react';
import { SOCIAL } from './DzoneFooter';
import { needsOptions } from '@/lib/productOptions';
import { productPath } from '@/lib/seo/site';

/**
 * The D-Zone shop's landing page: a light header (greeting, search, alerts),
 * category icons, a rotating banner, Top Picks / New Arrivals tabs, deal
 * cards, promo tiles, price tiles, category bands and feature rows. Phones
 * get a tab bar at the bottom. Colours come from the logo (dzone-shop-theme.css).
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
    id: 'fallback-picks',
    title: 'Best Picks.\nBest Prices.',
    subtitle: 'Discover top-rated products at amazing prices.',
    ctaText: 'Shop now',
    // A see-through product picture, shown on the red shape.
    cutout: '/assets/banners/dzone-holder-cutout.webp',
  },
  {
    id: 'fallback-ride',
    title: 'Ride-ready\ngear.',
    subtitle: 'Helmets, gloves and riding accessories.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-ride.jpg',
  },
  {
    id: 'fallback-kitchen',
    title: 'Smart home\nessentials.',
    subtitle: 'Storage, organisers and everyday utility.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-kitchen.jpg',
  },
  {
    id: 'fallback-living',
    title: 'Upgrade\nevery corner.',
    subtitle: 'Lighting, decor and lifestyle for modern homes.',
    ctaText: 'Shop now',
    desktopImage: '/assets/banners/dzone-living.jpg',
  },
];

/* Line icons for categories without a picture, picked by name. */
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const HelmetIcon = (props) => (
  <svg viewBox="0 0 24 24" width="24" height="24" {...line} {...props}>
    <path d="M21 12.5A9 9 0 1 0 4.2 16.6L5 20h8.5a2 2 0 0 0 1.9-1.4l.6-2.1" />
    <path d="M21 12.5h-7.5a2 2 0 0 0 0 4H20a1 1 0 0 0 1-1Z" />
  </svg>
);
const HookIcon = (props) => (
  <svg viewBox="0 0 24 24" width="24" height="24" {...line} {...props}>
    <rect x="3" y="3" width="5" height="18" rx="1.5" />
    <path d="M8 7h7M8 13h4.5a2.5 2.5 0 0 1 2.5 2.5 3 3 0 0 0 6 0V13" />
  </svg>
);
const CATEGORY_ICONS = [
  [/hold|hook|hang|rack|stand|mount/i, HookIcon],
  [/helmet/i, HelmetIcon],
  [/hardware|tool|repair|fitting/i, Wrench],
  [/glove/i, Hand],
  [/kitchen|cook/i, CookingPot],
  [/light|lamp/i, Lightbulb],
  [/storage|organi|box|cabinet/i, Package],
  [/home|decor|living|furniture/i, Sofa],
  [/bike|moto|ride|riding/i, Bike],
];
const categoryIcon = (name) => (CATEGORY_ICONS.find(([re]) => re.test(name)) || [null, Tag])[1];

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

const ALERTS_SEEN_KEY = 'dz_shop_alerts_seen';

/** Bell: what is on in the shop now. The red count goes away once the list has been opened. */
function AlertsMenu({ alerts, onTrack }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(null); // null until read, so no count flashes up
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    try {
      setSeen(JSON.parse(localStorage.getItem(ALERTS_SEEN_KEY) || '[]'));
    } catch {
      setSeen([]);
    }
  }, []);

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

  const unseen = Array.isArray(seen) ? alerts.filter((a) => !seen.includes(a.id)).length : 0;
  const toggle = () => {
    setOpen((o) => !o);
    if (!unseen) return;
    const ids = alerts.map((a) => a.id);
    setSeen(ids);
    try {
      localStorage.setItem(ALERTS_SEEN_KEY, JSON.stringify(ids));
    } catch {
      // storage full or blocked
    }
  };
  const pick = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className="dzx-alerts" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="dzx-iconbtn"
        aria-label={unseen ? `Notifications, ${unseen} new` : 'Notifications'}
        aria-expanded={open}
        aria-controls="dzx-alerts-list"
        onClick={toggle}
      >
        <Bell size={22} aria-hidden="true" />
        {unseen > 0 && <span className="dzs-count">{unseen}</span>}
      </button>
      {open && (
        <div className="dzx-alerts-list" id="dzx-alerts-list">
          <strong>Notifications</strong>
          {alerts.length === 0 && <p>Nothing new right now.</p>}
          {alerts.map((a) => (
            <button key={a.id} type="button" onClick={() => pick(a.onClick)}>
              <span className="dzx-alert-icon"><Percent size={16} aria-hidden="true" /></span>
              <span><b>{a.title}</b><small>{a.text}</small></span>
            </button>
          ))}
          {onTrack && (
            <button type="button" onClick={() => pick(onTrack)}>
              <span className="dzx-alert-icon"><Truck size={16} aria-hidden="true" /></span>
              <span><b>Track your order</b><small>See where your parcel is</small></span>
            </button>
          )}
        </div>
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
  onMenu,
  menuOpen,
  user,
  onAccount,
  onWishlist,
  wishlistCount,
  onCart,
  cartCount,
  alerts,
  onTrack,
  onContact,
}) {
  const name = user ? String(user.name || '').trim() || 'My account' : '';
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

      {/* Phones show only the menu button, logo and bell over the search box; the rest is in ShopTabBar. */}
      <header className="dzs-header">
        <div className="dzs-wrap dzs-header-inner">
          <button type="button" className="dzx-menubtn" aria-label="Menu" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onMenu}>
            <Menu size={26} aria-hidden="true" />
          </button>
          <button type="button" className="dzs-logo" aria-label="D-ZONE shop home" onClick={onLogo}>
            <img src="/assets/home/logo-header-dark.svg" width="176" height="32" alt="D-ZONE" />
          </button>
          <form
            className="dzs-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              onSearch();
            }}
          >
            <button type="submit" aria-label="Search">
              <Search size={20} aria-hidden="true" />
            </button>
            <input
              type="search"
              placeholder="Search for products, brands..."
              aria-label="Search D-Zone"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </form>
          <button type="button" className="dzx-hello" onClick={onAccount} aria-label={user ? `Account, ${name}` : 'Sign in or register'}>
            <span className="dzx-avatar"><User size={22} aria-hidden="true" /></span>
            <span className="dzx-hello-text">
              <small>Hello, 👋</small>
              <b>{user ? name : 'Sign in'}</b>
            </span>
          </button>
          <div className="dzs-actions">
            <AlertsMenu alerts={alerts} onTrack={onTrack} />
            <button type="button" className="dzx-iconbtn dzx-wide" onClick={onWishlist} aria-label="Wishlist">
              <Heart size={22} aria-hidden="true" />
              {wishlistCount > 0 && <span className="dzs-count">{wishlistCount}</span>}
            </button>
            <button type="button" className="dzx-iconbtn dzx-wide" onClick={onCart} aria-label="Cart">
              <ShoppingCart size={22} aria-hidden="true" />
              {cartCount > 0 && <span className="dzs-count">{cartCount}</span>}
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

/** The three-line menu: slides in from the left. Mounted only while open; the dialog keeps focus inside it. */
export function ShopMenu({
  onClose, user, onSignIn, onAccount, onSignOut, categories, category, onCategory, onAllProducts, onDeals, openModal,
}) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close(); // gives focus back to the menu button
  }, []);

  const go = (action) => () => {
    onClose();
    action();
  };
  const item = (Icon, label, action, on = false) => (
    <li key={label}>
      <button type="button" className={on ? 'on' : ''} aria-current={on ? 'true' : undefined} onClick={go(action)}>
        <Icon size={20} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </li>
  );

  return (
    <dialog
      ref={ref}
      className="dzx-menu"
      aria-label="Menu"
      data-lenis-prevent
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }} // not the product page under it
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="dzx-menu-panel">
        <div className="dzx-menu-head">
          <img src="/assets/home/logo-header-dark.svg" width="132" height="24" alt="D-ZONE" />
          <button type="button" className="dzx-menu-close" aria-label="Close menu" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <button type="button" className="dzx-menu-user" onClick={go(user ? () => onAccount('profile') : onSignIn)}>
          <span className="dzx-avatar"><User size={22} aria-hidden="true" /></span>
          <span>
            <b>{user ? user.name || 'My account' : 'Sign in / Register'}</b>
            <small>{user ? user.email : 'Orders, addresses and wishlist'}</small>
          </span>
        </button>

        <h2>Shop</h2>
        <ul>
          {item(LayoutGrid, 'All Products', onAllProducts)}
          {categories.map((c) => item(categoryIcon(c.name), c.name, () => onCategory(c.slug), category === c.slug))}
          {onDeals && item(Percent, "Today's Best Deals", onDeals)}
        </ul>

        <h2>Orders</h2>
        <ul>
          {item(Package, 'My Orders', () => onAccount('orders'))}
          {openModal && item(Truck, 'Track Order', () => openModal({ type: 'track' }))}
        </ul>

        {openModal && (
          <>
            <h2>Help</h2>
            <ul>
              {item(Phone, 'Contact Us', () => openModal({ type: 'enquiry', title: 'Contact Us' }))}
              {item(RotateCcw, 'Returns & Refunds', () => openModal({ type: 'info', key: 'returns' }))}
              {item(CircleHelp, 'FAQs', () => openModal({ type: 'info', key: 'faq' }))}
            </ul>
          </>
        )}

        <h2>Business</h2>
        <ul>
          {openModal && item(Briefcase, 'Business Enquiry', () => openModal({ type: 'enquiry', title: 'Business & B2B Enquiry' }))}
          <li>
            <a href="/affiliate"><Users size={20} aria-hidden="true" /><span>Creator Partner</span></a>
          </li>
        </ul>

        <div className="dzx-menu-foot">
          {SOCIAL.map(([label, href, icon]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}>
              <img src={`/assets/home/${icon}.svg`} width="22" height="22" alt="" />
            </a>
          ))}
          {user && onSignOut && (
            <button type="button" onClick={go(onSignOut)}><LogOut size={18} aria-hidden="true" />Log Out</button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Phones only: the shop's main places, fixed to the bottom of the screen. */
export function ShopTabBar({ active, onHome, onCategories, onCart, cartCount, onWishlist, wishlistCount, onProfile }) {
  const tabs = [
    { key: 'home', label: 'Home', Icon: House, onClick: onHome },
    { key: 'categories', label: 'Categories', Icon: LayoutGrid, onClick: onCategories },
    { key: 'cart', label: 'Cart', Icon: ShoppingCart, onClick: onCart, count: cartCount },
    { key: 'wishlist', label: 'Wishlist', Icon: Heart, onClick: onWishlist, count: wishlistCount },
    { key: 'profile', label: 'Profile', Icon: User, onClick: onProfile },
  ];
  return (
    <nav className="dzx-tabbar" aria-label="Shop">
      {tabs.map(({ key, label, Icon, onClick, count }) => (
        <button
          key={key}
          type="button"
          className={active === key ? 'on' : ''}
          aria-current={active === key ? 'page' : undefined}
          onClick={onClick}
        >
          <span className="dzx-tab-icon">
            <Icon size={22} aria-hidden="true" />
            {count > 0 && <span className="dzs-count">{count}</span>}
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}

/* ---------------- Hero banners ---------------- */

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
            className={`dzs-hero-slide ${b.cutout ? 'cutout' : ''} ${i === current ? 'on' : ''}`}
            label={b.title}
          >
            {b.cutout ? (
              <>
                <span className="dzx-blob" />
                <img className="dzx-cutout" src={b.cutout} alt="" />
              </>
            ) : (
              <>
                <picture>
                  {b.mobileImage && <source media="(max-width: 640px)" srcSet={b.mobileImage} />}
                  <img src={b.desktopImage} alt="" loading={i === 0 ? 'eager' : 'lazy'} />
                </picture>
                <span className="dzs-hero-shade" />
              </>
            )}
            <span className="dzs-hero-copy" aria-hidden={i !== current}>
              <strong className="dzs-banner-title">{b.title}</strong>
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

export function CategoryTiles({ categories, onCategory, onAll }) {
  return (
    <div className="dzs-cats">
      <button type="button" className="dzs-cat" onClick={onAll}>
        <span className="dzs-cat-media"><LayoutGrid aria-hidden="true" /></span>
        <span className="dzs-cat-name">All</span>
      </button>
      {categories.map((c) => {
        const Icon = categoryIcon(c.name);
        return (
          <button key={c.id} type="button" className="dzs-cat" onClick={() => onCategory(c.slug)}>
            <span className="dzs-cat-media">
              {c.image ? <img src={c.image} alt="" loading="lazy" /> : <Icon aria-hidden="true" />}
            </span>
            <span className="dzs-cat-name">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Trust bar ---------------- */

export function TrustStrip() {
  const items = [
    { Icon: Factory, title: 'In-house Manufacturing', sub: 'Made by Dream Plastics' },
    { Icon: Award, title: 'Made in India', sub: 'For Indian homes and roads' },
    { Icon: Truck, title: 'Cash on Delivery', sub: 'On eligible pincodes' },
    { Icon: ShieldCheck, title: 'Secure Payments', sub: 'Your details stay protected' },
  ];
  return (
    <ul className="dzs-trust">
      {items.map((it) => (
        <li key={it.title}>
          <span className="dzs-trust-icon"><it.Icon size={20} aria-hidden="true" /></span>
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
          <Plus size={18} aria-hidden="true" />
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
            <span className="dzr-stars" role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
              <span className="dzr-stars-fill" style={{ width: `${(Math.min(5, rating) / 5) * 100}%` }}>★★★★★</span>
              ★★★★★
            </span>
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

/** "Top Picks" and "New Arrivals" as two tabs over one grid. */
export function PicksTabs({ topPicks, newArrivals, onSeeAll, ...cardProps }) {
  const tabs = [
    { key: 'top', label: 'Top Picks', products: topPicks },
    { key: 'new', label: 'New Arrivals', products: newArrivals },
  ].filter((t) => t.products.length > 0);
  const [active, setActive] = useState('top');
  if (!tabs.length) return null;
  const tab = tabs.find((t) => t.key === active) || tabs[0];
  return (
    <section className="dzs-section" aria-label="Picked for you">
      <div className="dzx-picks-head">
        <div className="dzx-pills" role="group" aria-label="Show">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={t === tab ? 'on' : ''}
              aria-pressed={t === tab}
              onClick={() => setActive(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" className="dzx-seeall" onClick={onSeeAll}>See All</button>
      </div>
      <ProductGrid products={tab.products} {...cardProps} />
    </section>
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
