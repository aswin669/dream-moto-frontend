'use client';

import { useEffect, useRef, useState } from 'react';
import { TESTIMONIALS } from '../data/dzoneData';
import { getPublicBestsellers, getPublicProducts } from '@/lib/publicApi';
import {
  clearCustomerSession,
  getCustomerToken,
  getCustomerUser,
  loginCustomer,
  registerCustomer,
} from '@/lib/customerAuth';
import { checkPincode, createOrder, getMyOrders } from '@/lib/ordersApi';
import { payCheckoutOnline } from '@/lib/paymentsApi';
import { captureReferral, getReferral } from '@/lib/affiliateRef';
import {
  addCartItem,
  clearCart as clearServerCart,
  getCart,
  mergeCart,
  removeCartItem,
  updateCartItemQty,
} from '@/lib/cartApi';
import {
  extractWishlistProductIds,
  getWishlist,
  syncWishlist,
  toggleWishlistItem,
} from '@/lib/wishlistApi';
import { submitContactForm } from '@/lib/analyticsAndContactApi';
import { getFeaturedReviews } from '@/lib/reviewsApi';
import DzoneShop from './DzoneShop';

const money = (n) => {
  const num = Number(n || 0);
  return '₹' + (num >= 10000 ? num.toLocaleString('en-IN') : String(num));
};

export default function DzoneHome() {
  const [bestsellers, setBestsellers] = useState([]);
  const [loadingBestsellers, setLoadingBestsellers] = useState(true);
  const [serverSubtotal, setServerSubtotal] = useState(null);
  const [customerUser, setCustomerUser] = useState(null);
  const [authTab, setAuthTab] = useState('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutResult, setCheckoutResult] = useState(null);
  const [payMethod, setPayMethod] = useState('ONLINE');
  // Courier check for the typed pincode: null until six digits are entered.
  const [pinCheck, setPinCheck] = useState(null);
  const pinSeq = useRef(0);
  const onPincodeChange = (value) => {
    const pin = value.replace(/\s/g, '');
    const seq = ++pinSeq.current;
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPinCheck(null);
      return;
    }
    setPinCheck({ pincode: pin, loading: true });
    checkPincode(pin)
      .then((r) => {
        if (seq !== pinSeq.current) return;
        setPinCheck(r);
        if (!r.codAvailable) setPayMethod('ONLINE');
      })
      .catch(() => {
        if (seq === pinSeq.current) setPinCheck(null);
      });
  };
  const pinBlocked = !!pinCheck && !pinCheck.loading && pinCheck.checked && !pinCheck.deliverable;
  const codBlocked = !!pinCheck && !pinCheck.loading && pinCheck.checked && !pinCheck.codAvailable;
  const [paying, setPaying] = useState(false);

  // Opens the payment gateway for an ONLINE checkout and records the outcome
  // on the confirmation shown to the shopper.
  const payForCheckout = async (result) => {
    setPaying(true);
    try {
      const outcome = await payCheckoutOnline(result.checkoutId, 'D-Zone');
      if (outcome === 'paid') {
        setCheckoutResult((prev) =>
          prev && prev.checkoutId === result.checkoutId
            ? {
                ...prev,
                orders: (prev.orders || []).map((o) =>
                  o.paymentMethod === 'ONLINE' ? { ...o, paymentStatus: 'PAID' } : o
                ),
              }
            : prev
        );
        showToast('Payment received. Thank you!');
      } else if (outcome === 'dismissed') {
        showToast('Payment was not completed. You can pay from this screen.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setPaying(false);
    }
  };
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [cart, setCart] = useState([]);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [testimonialOffset, setTestimonialOffset] = useState(0);
  const [testimonials, setTestimonials] = useState(TESTIMONIALS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [modalMode, setModalMode] = useState(null); // { type: 'story' | 'enquiry' | 'info', title?, key? }
  const [toastMsg, setToastMsg] = useState('');
  const [newsEmail, setNewsEmail] = useState('');
  const scrollLockRef = useRef(false);
  const scrollTimerRef = useRef(null);

  // ?ref=CODE from an influencer link: record the visit and keep it for checkout.
  useEffect(() => {
    captureReferral('d-zone');
  }, []);

  useEffect(() => {
    let active = true;
    const mapProduct = (p) => {
      const price = Number(p.price || 0);
      const oldPrice = p.oldPrice ? Number(p.oldPrice) : price;
      const discount =
        typeof p.discount === 'number'
          ? p.discount
          : oldPrice > price
            ? Math.round((1 - price / oldPrice) * 100)
            : 0;
      const stores = Array.isArray(p.stores) && p.stores.length ? p.stores : [p.store].filter(Boolean);
      const primaryStore = p.store || stores[0] || 'dream-moto';
      const targetStore =
        primaryStore === 'd-zone'
          ? stores.find((s) => s === 'dream-decore' || s === 'dream-moto') || 'dream-moto'
          : primaryStore;
      const isDecore = targetStore === 'dream-decore';
      return {
        id: p.id,
        brand: stores.includes('d-zone')
          ? 'D-ZONE'
          : isDecore
            ? 'DREAMS DECORE'
            : 'DREAM MOTO',
        storeUrl: `/${isDecore ? 'dream-decore' : 'dream-moto-store'}/#/product/${encodeURIComponent(p.slug || p.id)}`,
        name: p.name,
        price,
        oldPrice,
        discount,
        image: p.image || '/assets/store-all-dzone.png',
      };
    };

    getPublicBestsellers({ limit: 8 })
      .then(async (items) => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setBestsellers(items.map(mapProduct));
          return;
        }
        const fallback = await getPublicProducts({ limit: 8 });
        if (!active) return;
        setBestsellers((fallback.data || []).map(mapProduct));
      })
      .catch(() => {
        if (active) setBestsellers([]);
      })
      .finally(() => {
        if (active) setLoadingBestsellers(false);
      });

    getFeaturedReviews({ limit: 8 })
      .then((items) => {
        if (!active || !Array.isArray(items) || items.length === 0) return;
        setTestimonials(
          items.map((r) => {
            const author =
              r.authorName ||
              r.user?.name ||
              r.customer?.name ||
              r.customerName ||
              'Verified Customer';
            return {
              id: r.id,
              stars: Math.max(1, Math.min(5, Number(r.rating) || 5)),
              quote: `"${r.comment || r.title || ''}"`,
              name: `${author} - Customer`,
              avatar: '/assets/store-all-dzone.png',
            };
          })
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const syncServerCart = (serverCart) => {
    if (!serverCart || !Array.isArray(serverCart.items)) return;
    const mapped = serverCart.items.map((it) => ({
      itemId: it.id,
      id: it.productId,
      qty: Number(it.qty || 1),
      size: it.size || undefined,
      color: it.color || undefined,
      unitPrice: Number(it.unitPrice ?? it.product?.price ?? 0),
      name: it.product?.name || '',
      image: it.product?.image || '/assets/store-all-dzone.png',
      brand: (it.store || it.product?.store) === 'dream-decore' ? 'DREAMS DECORE' : 'DREAM MOTO',
    }));
    setCart(mapped);
    setServerSubtotal(typeof serverCart.subtotal === 'number' ? serverCart.subtotal : null);
  };

  useEffect(() => {
    setCustomerUser(getCustomerUser());
    getCart().then(syncServerCart).catch(() => {});
    if (getCustomerToken()) {
      getWishlist()
        .then((data) => {
          const ids = extractWishlistProductIds(data);
          setWishlist(ids);
        })
        .catch(() => {});
    } else {
      try {
        const savedWish = JSON.parse(localStorage.getItem('dzone_wishlist_v1') || '[]');
        if (Array.isArray(savedWish)) setWishlist(savedWish);
      } catch {
        /* ignore corrupted local storage */
      }
    }
  }, []);

  useEffect(() => {
    const HEADER_H = 76;
    const getStops = () => {
      const selectors = [
        '#top',
        '#featured',
        '#brands',
        '#about',
        '.dz-why-block',
        '.dz-light-gray-section',
        '#contact'
      ];
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      return selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          if (sel === '#top') return 0;
          if (sel === '#contact') return maxScroll;
          const top = Math.round(el.getBoundingClientRect().top + window.scrollY - HEADER_H);
          return Math.min(maxScroll, Math.max(0, top));
        })
        .filter((v) => v !== null);
    };

    const stepSection = (dir) => {
      if (scrollLockRef.current) return;
      const stops = getStops();
      if (!stops.length) return;

      const y = window.scrollY;
      let currentIdx = 0;
      let minDist = Infinity;
      stops.forEach((stopY, idx) => {
        const dist = Math.abs(stopY - y);
        if (dist < minDist) {
          minDist = dist;
          currentIdx = idx;
        }
      });

      const targetIdx = Math.max(0, Math.min(stops.length - 1, currentIdx + dir));
      if (targetIdx === currentIdx && Math.abs(stops[targetIdx] - y) < 8) return;

      scrollLockRef.current = true;
      window.scrollTo({ top: stops[targetIdx], behavior: 'smooth' });
      clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        scrollLockRef.current = false;
      }, 680);
    };

    const handleWheel = (e) => {
      if (window.innerWidth < 1024 || cartOpen || modalMode || e.ctrlKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (Math.abs(e.deltaY) < 6) return;
      e.preventDefault();
      stepSection(e.deltaY > 0 ? 1 : -1);
    };

    const handleKeyDown = (e) => {
      if (window.innerWidth < 1024 || cartOpen || modalMode) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        stepSection(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        stepSection(-1);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(scrollTimerRef.current);
    };
  }, [cartOpen, modalMode]);

  const showToast = (msg) => {
    setToastMsg(msg);
    clearTimeout(window.__dzToastTimer);
    window.__dzToastTimer = setTimeout(() => setToastMsg(''), 2800);
  };

  const toggleWishlist = async (id) => {
    const prodId = String(id);
    if (getCustomerToken()) {
      try {
        const data = await toggleWishlistItem(prodId);
        const serverIds = extractWishlistProductIds(data);
        if (serverIds.length > 0 || Array.isArray(data)) {
          setWishlist(serverIds);
          showToast(serverIds.includes(prodId) ? 'Saved to D-Zone Wishlist ♥' : 'Removed from D-Zone Wishlist.');
        } else {
          setWishlist((prev) => {
            const exists = prev.includes(prodId);
            const next = exists ? prev.filter((x) => x !== prodId) : [...prev, prodId];
            showToast(exists ? 'Removed from D-Zone Wishlist.' : 'Saved to D-Zone Wishlist ♥');
            return next;
          });
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update wishlist.');
      }
      return;
    }

    setWishlist((prev) => {
      const exists = prev.includes(prodId);
      const next = exists ? prev.filter((x) => x !== prodId) : [...prev, prodId];
      localStorage.setItem('dzone_wishlist_v1', JSON.stringify(next));
      showToast(exists ? 'Removed from D-Zone Wishlist.' : 'Saved to D-Zone Wishlist ♥');
      return next;
    });
  };

  const addToCart = async (product, opts = {}) => {
    try {
      const updated = await addCartItem({
        productId: String(product.id),
        qty: 1,
        store: 'd-zone',
        ...(opts.size ? { size: opts.size } : {}),
        ...(opts.color ? { color: opts.color } : {}),
      });
      syncServerCart(updated);
      showToast(`Added "${product.name}" to D-Zone Cart`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add to cart');
    }
  };

  const updateCartQty = async (id, delta) => {
    const line = cart.find((c) => c.id === id);
    if (!line?.itemId) return;
    try {
      const updated = await updateCartItemQty(line.itemId, line.qty + delta);
      syncServerCart(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update quantity');
    }
  };

  const removeFromCart = async (id) => {
    const line = cart.find((c) => c.id === id);
    if (!line?.itemId) return;
    try {
      const updated = await removeCartItem(line.itemId);
      syncServerCart(updated);
      showToast('Item removed from bag.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove item');
    }
  };

  const closeOverlays = () => {
    setCartOpen(false);
    setModalMode(null);
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal =
    serverSubtotal !== null
      ? serverSubtotal
      : cart.reduce((sum, line) => {
          const p = bestsellers.find((item) => item.id === line.id);
          const price = line.unitPrice ?? (p ? p.price : 0);
          return sum + price * line.qty;
        }, 0);

  const displayedProducts = showAllProducts ? bestsellers : bestsellers.slice(0, 4);
  const maxTestimonialOffset = Math.max(0, testimonials.length - 2);

  return (
    <div className="dz-page-shell">
      {/* FLOATING QUICK CART PILL */}
      <button
        type="button"
        className={`floating-cart-btn ${totalCartItems > 0 ? 'visible' : ''}`}
        onClick={() => setCartOpen(true)}
        aria-label="Open D-Zone Shopping Bag"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        <span>Cart</span>
        <b>{totalCartItems}</b>
      </button>

      {/* HEADER */}
      <header className="dz-header" id="dzHeader">
        <div className="dz-container dz-header-inner">
          <a href="#top" className="dz-logo-link" aria-label="D-ZONE Home">
            <img src="/assets/dzone-logo.png" alt="D-ZONE Logo" className="dz-logo-img" />
          </a>

          <button
            type="button"
            className="dz-mobile-toggle"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
          >
            ☰
          </button>

          <nav className={`dz-nav ${mobileMenuOpen ? 'open' : ''}`}>
            <a href="#top" className="active" onClick={() => setMobileMenuOpen(false)}>Home</a>
            <a href="#shop" onClick={(e) => { e.preventDefault(); setMobileMenuOpen(false); setShopOpen(true); }}>Shop</a>
            <a href="#brands" onClick={() => setMobileMenuOpen(false)}>Our Brands</a>
            <a href="#manufacturing" onClick={() => setMobileMenuOpen(false)}>Manufacturing</a>
            <a href="#business" onClick={() => setMobileMenuOpen(false)}>Business (B2B)</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About Us</a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                setModalMode({ type: 'enquiry', title: 'Contact Us' });
              }}
            >
              Contact
            </a>
            <a
              href="#orders"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                if (!getCustomerToken()) {
                  setAuthError('');
                  setModalMode({ type: 'auth' });
                } else {
                  setOrdersLoading(true);
                  setModalMode({ type: 'orders' });
                  getMyOrders()
                    .then((list) => setMyOrders(list))
                    .catch((err) => showToast(err.message || 'Failed to load orders'))
                    .finally(() => setOrdersLoading(false));
                }
              }}
            >
              My Orders
            </a>
            <a
              href="#account"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                setAuthError('');
                setModalMode({ type: 'auth' });
              }}
            >
              {customerUser ? customerUser.name.split(' ')[0] : 'Sign In'}
            </a>
          </nav>
        </div>
      </header>

      {/* SECTION 1: HERO */}
      <section className="dz-hero" id="top">
        <img
          src="/assets/hero-showcase.png"
          alt="D-ZONE Motorcycle Gear and Home Essentials Showcase"
          className="dz-hero-bg"
        />
        <div className="dz-hero-overlay" />

        <div className="dz-container dz-hero-content">
          <h1 className="dz-hero-title">
            EVERYDAY PRODUCTS
            <br />
            <em className="serif-italic">for a better lifestyle</em>
          </h1>
          <p className="dz-hero-subtitle">
            From automotive accessories to home essentials thoughtfully designed, manufactured and delivered for modern India.
          </p>
          <div className="dz-hero-ctas">
            <a
              href="#shop"
              className="dz-btn-primary"
              onClick={(e) => { e.preventDefault(); setShopOpen(true); }}
            >
              <span>Shop on D-Zone</span>
              <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
            </a>
            <button
              type="button"
              className="dz-btn-ghost"
              onClick={() => setModalMode({ type: 'story' })}
            >
              <span>Watch Our Story</span>
              <span className="dz-play-circle">▶</span>
            </button>
          </div>
        </div>

        {/* Trust Row Directly Over Concrete Floor */}
        <div className="dz-trust-strip">
          <div className="dz-container dz-trust-grid">
            <div className="dz-trust-item">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M2 20h20M4 20V9l5 3V9l5 3V4h6v16" />
                <path d="M8 16h2m4 0h2" />
              </svg>
              <span>In-house<br />Manufacturing</span>
            </div>
            <div className="dz-trust-item">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="9" r="6" />
                <path d="M9 14.5L7 22l5-2.5L17 22l-2-7.5" />
                <path d="M9.5 9l1.8 1.8L15 7" />
              </svg>
              <span>Quality<br />Assured</span>
            </div>
            <div className="dz-trust-item">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="1" y="5" width="14" height="11" rx="1" />
                <path d="M15 9h4l3 3v4h-7V9z" />
                <circle cx="5.5" cy="18.5" r="2" />
                <circle cx="18.5" cy="18.5" r="2" />
              </svg>
              <span>Reliable<br />Delivery</span>
            </div>
            <div className="dz-trust-item">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              <span>Made in<br />India</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: FEATURED PRODUCTS */}
      <section className="dz-section dz-white-section" id="featured">
        <div className="dz-container">
          <div className="dz-eyebrow-row">
            <span className="dz-eyebrow-text">FEATURED PRODUCTS</span>
            <span className="dz-red-line" />
          </div>

          <div className="dz-section-head">
            <h2 className="dz-section-title">
              DISCOVER OUR
              <br />
              <em className="serif-italic">bestsellers</em>
            </h2>
            <button
              type="button"
              className="dz-view-all-btn"
              onClick={() => setShowAllProducts((v) => !v)}
            >
              <span>{showAllProducts ? 'Show Top 4' : 'View All Products'}</span>
              <span className="dz-red-sq-btn">
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </span>
            </button>
          </div>

          <div className="dz-products-grid">
            {loadingBestsellers && displayedProducts.length === 0 ? (
              <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#6b7280', padding: '32px 0' }}>
                Loading bestsellers...
              </p>
            ) : displayedProducts.length === 0 ? (
              <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#6b7280', padding: '32px 0' }}>
                No bestsellers available yet.
              </p>
            ) : (
              displayedProducts.map((p) => {
              const saved = wishlist.includes(p.id);
              return (
                <article key={p.id} className="dz-product-card">
                  <div className="dz-prod-media">
                    <a href={p.storeUrl}>
                      <img src={p.image} alt={p.name} loading="lazy" />
                    </a>
                    <button
                      type="button"
                      className={`dz-wish-btn ${saved ? 'saved' : ''}`}
                      onClick={() => toggleWishlist(p.id)}
                      aria-label={`Save ${p.name} to wishlist`}
                    >
                      {saved ? '♥' : '♡'}
                    </button>
                  </div>
                  <div className="dz-prod-body">
                    <span className="dz-prod-brand">{p.brand}</span>
                    <h3 className="dz-prod-title">
                      <a href={p.storeUrl}>{p.name}</a>
                    </h3>
                    <div className="dz-prod-price-row">
                      <span className="dz-price">{money(p.price)}</span>
                      <span className="dz-old-price">{money(p.oldPrice)}</span>
                      <span className="dz-discount-pill">{p.discount}% OFF</span>
                    </div>
                    <button
                      type="button"
                      className="dz-add-cart-btn"
                      onClick={() => addToCart(p)}
                    >
                      Add to Cart
                    </button>
                  </div>
                </article>
              );
            })
            )}
          </div>
        </div>
      </section>

      {/* SECTION 3: EXPLORE OUR STORE */}
      <section className="dz-section dz-white-section" id="brands">
        <div className="dz-container">
          <div className="dz-eyebrow-row">
            <span className="dz-eyebrow-text">EXPLORE OUR STORE</span>
            <span className="dz-red-line" />
          </div>

          <div className="dz-split-head">
            <h2 className="dz-section-title">
              THREE STORES
              <br />
              <em className="serif-italic">one family</em>
            </h2>
            <p className="dz-split-desc">
              Choose the shopping experience that fits your needs, or explore everything on the D-Zone main store.
            </p>
          </div>

          <div className="dz-stores-bento">
            <a
              href="#shop"
              className="dz-store-card dz-store-large"
              onClick={(e) => { e.preventDefault(); setShopOpen(true); }}
            >
              <img src="/assets/store-all-dzone.png" alt="All Products in One Place" className="dz-store-bg" />
              <div className="dz-store-shade-left" />
              <div className="dz-store-content-top">
                <img src="/assets/dzone-card-logo.png" alt="D-ZONE" className="dz-card-logo-dzone" />
              </div>
              <div className="dz-store-content-mid">
                <h3>All Products in<br />One Place</h3>
              </div>
              <div className="dz-store-content-bottom">
                <p>Explore the complete range of products, including Dream Moto, Decore Dreams and more.</p>
                <span className="dz-white-sq-btn"><img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" /></span>
              </div>
            </a>

            <div className="dz-stores-right-col">
              <a href="/dream-moto-store" className="dz-store-card dz-store-small">
                <img src="/assets/store-dream-moto.png" alt="Dream Moto Motorcycle & Automotive Accessories" className="dz-store-bg" />
                <div className="dz-store-shade-bottom" />
                <div className="dz-store-content-top">
                  <img src="/assets/dream-moto-logo.png" alt="Dream Moto Accessories" className="dz-card-logo-child" />
                </div>
                <div className="dz-store-content-bottom">
                  <h4>Motorcycle &amp; Automotive<br />Accessories</h4>
                  <span className="dz-white-sq-btn"><img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" /></span>
                </div>
              </a>

              <a href="/dream-decore" className="dz-store-card dz-store-small">
                <img src="/assets/store-dream-decore.png" alt="Decore Dreams Home Decor & Lifestyle Products" className="dz-store-bg" />
                <div className="dz-store-shade-bottom" />
                <div className="dz-store-content-top">
                  <img src="/assets/dream-decore-logo.png" alt="Decore Dreams" className="dz-card-logo-child decore-logo-size" />
                </div>
                <div className="dz-store-content-bottom">
                  <h4>Home Decor, Organisers &amp;<br />Lifestyle Products</h4>
                  <span className="dz-white-sq-btn"><img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" /></span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 & 5: ABOUT US, MANUFACTURING & WHY D-ZONE (CONTINUOUS LINEAR GRADIENT) */}
      <section className="dz-section dz-about-why-section" id="about">
        <div className="dz-container">
          <div className="dz-about-screen">
            <div className="dz-eyebrow-row">
              <span className="dz-eyebrow-text dz-text-white">ABOUT US</span>
              <span className="dz-red-line" />
            </div>

            <div className="dz-split-head" id="manufacturing">
              <h2 className="dz-section-title dz-text-white">
                A MULTI-CATEGORY
                <br />
                <em className="serif-italic">lifestyle store</em>
              </h2>
              <p className="dz-split-desc dz-text-light">
                D-Zone is an Indian multi-category consumer products company focused on making everyday life better through thoughtful design, practical innovation and reliable quality.
              </p>
            </div>

            <div className="dz-manufacturing-card">
              <div className="dz-mfg-photo">
                <img src="/assets/manufacturing-dream-plastics.png" alt="Dream Plastics In-house Manufacturing Facility" />
              </div>
              <div className="dz-mfg-panel">
                <img src="/assets/dzone-watermark.png" alt="" className="dz-mfg-watermark" aria-hidden="true" />
                <div className="dz-mfg-body">
                  <span className="dz-mfg-eyebrow">OUR MANUFACTURING</span>
                  <h3>
                    Made with
                    <br />
                    Precision
                    <br />
                    <em className="serif-italic">Built for Quality.</em>
                  </h3>
                  <p>
                    Dream Plastics is the in-house manufacturing backbone of D-Zone, specialising in plastic product manufacturing and development. With a focus on precision, consistent quality and practical innovation, we support the creation of reliable products designed for everyday needs across our growing family of brands.
                  </p>
                </div>
                <div className="dz-mfg-footer">
                  <span>About Us</span>
                  <button
                    type="button"
                    className="dz-white-sq-btn"
                    onClick={() => setModalMode({ type: 'story' })}
                    aria-label="Read About D-Zone"
                  >
                    <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* WHY D-ZONE BLOCK INSIDE SAME GRADIENT */}
          <div className="dz-why-block">
            <div className="dz-why-eyebrow">
              <span className="dz-red-line" />
              <span>WHY D-ZONE</span>
              <span className="dz-red-line" />
            </div>
            <h2 className="dz-why-title">
              A STRONG FOUNDATION
              <br />
              FOR LASTING VALUE.
            </h2>

            <div className="dz-pillars-grid">
              <div className="dz-pillar-card">
                <div className="dz-pillar-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ED1F24" strokeWidth="1.7">
                    <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
                    <path d="M2 9h20M12 21L8 9l4-6 4 6-4 12z" />
                  </svg>
                </div>
                <h3>Thoughtful<br />Product Design</h3>
                <p>Practical, user-friendly products designed for everyday needs.</p>
              </div>

              <div className="dz-pillar-card">
                <div className="dz-pillar-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ED1F24" strokeWidth="1.7">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </div>
                <h3>Reliable<br />Manufacturing</h3>
                <p>Quality craftsmanship and durable products you can trust.</p>
              </div>

              <div className="dz-pillar-card">
                <div className="dz-pillar-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ED1F24" strokeWidth="1.7">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <h3>For Everyone<br />(D2C &amp; B2B)</h3>
                <p>Serving individuals and businesses with solutions for every need.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: CUSTOMER VOICES + PARTNER WITH US */}
      <section className="dz-section dz-light-gray-section">
        <div className="dz-container">
          <div className="dz-eyebrow-row">
            <span className="dz-eyebrow-text">CUSTOMER VOICES</span>
            <span className="dz-red-line" />
          </div>

          <div className="dz-section-head">
            <h2 className="dz-section-title">
              VOICES OF
              <br />
              <em className="serif-italic">trust</em>
            </h2>
            <div className="dz-slider-controls">
              <button
                type="button"
                className="dz-circle-nav"
                disabled={testimonialOffset === 0}
                onClick={() => setTestimonialOffset((prev) => Math.max(0, prev - 1))}
                aria-label="Previous Testimonials"
              >
                ←
              </button>
              <button
                type="button"
                className="dz-circle-nav"
                disabled={testimonialOffset >= maxTestimonialOffset}
                onClick={() => setTestimonialOffset((prev) => Math.min(maxTestimonialOffset, prev + 1))}
                aria-label="Next Testimonials"
              >
                →
              </button>
            </div>
          </div>

          <div className="dz-voices-viewport">
            <div
              className="dz-voices-track"
              style={{ transform: `translateX(calc(-${testimonialOffset} * (460px + 18px)))` }}
            >
              {testimonials.map((t, idx) => (
                <article key={t.id || t.name || idx} className="dz-voice-card">
                  <div>
                    <div className="dz-stars">{'★'.repeat(t.stars || 5)}</div>
                    <p className="dz-voice-quote">{t.quote}</p>
                  </div>
                  <div className="dz-voice-author">
                    <img src={t.avatar} alt={t.name} />
                    <span>{t.name}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="dz-partner-banner" id="business">
            <div className="dz-partner-text">
              <h2>PARTNER WITH US</h2>
              <p>For distribution, bulk orders or business collaborations, get in touch with our team.</p>
            </div>
            <button
              type="button"
              className="dz-partner-cta"
              onClick={() => setModalMode({ type: 'enquiry', title: 'Business & B2B Enquiry' })}
            >
              <span>Business Enquiry</span>
              <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 7: FOOTER */}
      <footer className="dz-footer" id="contact">
        <div className="dz-container">
          <div className="dz-footer-grid">
            <div className="dz-footer-brand">
              <img src="/assets/dzone-logo.png" alt="D-ZONE" className="dz-footer-logo" />
              <p className="dz-footer-tagline">
                Smart &amp; practical utility products for everyday life
              </p>
              <div className="dz-footer-child-badges">
                <a href="/dream-moto-store" className="dz-child-badge" title="Visit Dream Moto Store">
                  <img src="/assets/dream-moto-logo.png" alt="Dream Moto" />
                </a>
                <a href="/dream-decore" className="dz-child-badge" title="Visit Decore Dreams Store">
                  <img src="/assets/dream-decore-logo.png" alt="Decore Dreams" />
                </a>
              </div>
            </div>

            <div className="dz-footer-col">
              <h4>Quick Links</h4>
              <a href="#top">Home</a>
              <a href="#brands">Our brands</a>
              <a href="#manufacturing">Manufacturing</a>
              <a href="#about">About Us</a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  setModalMode({ type: 'enquiry', title: 'Contact Us' });
                }}
              >
                Contact Us
              </a>
            </div>

            <div className="dz-footer-col">
              <h4>For Business</h4>
              <a href="#business" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'enquiry', title: 'Business Enquiry' }); }}>Business enquiry</a>
              <a href="#business" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'enquiry', title: 'Distributors Application' }); }}>Distributors</a>
              <a href="#business" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'enquiry', title: 'Bulk Orders Quote' }); }}>Bulk orders</a>
              <a href="#business" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'enquiry', title: 'Partner With D-Zone' }); }}>Partner with us</a>
              <a href="/affiliate">Become a creator partner</a>
            </div>

            <div className="dz-footer-col">
              <h4>Support</h4>
              <a href="/dream-moto-store/#/faq">FAQs</a>
              <a href="/dream-moto-store/#/shipping">Shipping &amp; Delivery</a>
              <a href="/dream-moto-store/#/returns">Returns &amp; Refunds</a>
              <a href="#warranty" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'info', key: 'warranty' }); }}>Warranty</a>
              <a href="#care" onClick={(e) => { e.preventDefault(); setModalMode({ type: 'info', key: 'care' }); }}>Product care</a>
            </div>

            <div className="dz-footer-col dz-footer-subscribe">
              <h4>Stay Connected</h4>
              <p>Get product updates, new launches and exclusive offers.</p>
              <form
                className="dz-newsletter-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  setNewsEmail('');
                  showToast('Subscribed to D-Zone launches & offers!');
                }}
              >
                <input
                  type="email"
                  required
                  value={newsEmail}
                  onChange={(e) => setNewsEmail(e.target.value)}
                  placeholder="Enter your email address"
                />
                <button type="submit" aria-label="Subscribe">→</button>
              </form>
              <div className="dz-social-row">
                <a href="https://www.instagram.com/dream_.moto/" target="_blank" rel="noreferrer" aria-label="Instagram" className="dz-social-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" /></svg>
                </a>
                <a href="https://youtube.com/@dreammoto" target="_blank" rel="noreferrer" aria-label="YouTube" className="dz-social-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" /></svg>
                </a>
                <a href="https://facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook" className="dz-social-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                </a>
                <a href="https://linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="dz-social-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg>
                </a>
              </div>
            </div>
          </div>

          <div className="dz-footer-bottom">
            <span>© 2026 D-ZONE. All rights reserved.</span>
            <div className="dz-footer-legal">
              <a href="/dream-moto-store/#/privacy">Privacy Policy</a>
              <a href="/dream-moto-store/#/terms">Terms &amp; Conditions</a>
            </div>
          </div>
        </div>
      </footer>

      {shopOpen && (
        <DzoneShop
          onClose={() => setShopOpen(false)}
          onAdd={addToCart}
          onOpenCart={() => setCartOpen(true)}
          cartCount={totalCartItems}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          user={customerUser}
          onSignIn={() => {
            setAuthError('');
            setAuthTab('login');
            setModalMode({ type: 'auth' });
          }}
        />
      )}

      {/* OVERLAY */}
      <div
        className={`dz-overlay ${cartOpen || modalMode ? 'show' : ''}`}
        onClick={closeOverlays}
      />

      {/* CART DRAWER */}
      <aside className={`dz-drawer ${cartOpen ? 'open' : ''}`} aria-label="D-Zone Cart">
        <div className="dz-drawer-head">
          <div>
            <small>D-ZONE UNIFIED BAG</small>
            <h3>Your Cart ({totalCartItems})</h3>
          </div>
          <button type="button" className="dz-close-btn" onClick={closeOverlays}>✕</button>
        </div>

        <div className="dz-drawer-body">
          {!cart.length ? (
            <div style={{ textAlign: 'center', padding: '60px 10px', color: '#888' }}>
              Your D-Zone bag is empty.
              <br />
              Add bestsellers or explore Dream Moto &amp; Decore Dreams.
            </div>
          ) : (
            cart.map((line) => {
              const p = bestsellers.find((item) => item.id === line.id);
              const title = line.name || p?.name;
              const img = line.image || p?.image || '/assets/store-all-dzone.png';
              const brand = line.brand || p?.brand || 'D-ZONE';
              const price = line.unitPrice ?? p?.price ?? 0;
              if (!title) return null;
              return (
                <div key={line.itemId || line.id} className="dz-cart-item">
                  <img src={img} alt={title} />
                  <div>
                    <small style={{ color: '#ff5b64', fontSize: 9, fontWeight: 700 }}>{brand}</small>
                    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{title}</div>
                    <div style={{ fontSize: 12, color: '#aaa', marginTop: 2 }}>{money(price)}</div>
                    <div className="dz-qty-bar">
                      <button type="button" onClick={() => updateCartQty(line.id, -1)}>−</button>
                      <span style={{ fontSize: 12, minWidth: 18, textAlign: 'center' }}>{line.qty}</span>
                      <button type="button" onClick={() => updateCartQty(line.id, 1)}>+</button>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dz-close-btn"
                    onClick={() => removeFromCart(line.id)}
                    style={{ fontSize: 14, color: '#888' }}
                    title="Remove"
                  >
                    ✕
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="dz-drawer-foot">
          {!cart.length ? (
            <a
              href="#featured"
              className="dz-btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => { closeOverlays(); setShopOpen(false); }}
            >
              <span>Browse Bestsellers</span>
              <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
            </a>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16, marginBottom: 14 }}>
                <span>Subtotal</span>
                <span>{money(cartSubtotal)}</span>
              </div>
              {!customerUser ? (
                <>
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#aaa', textAlign: 'center' }}>
                    Only signed-in customers can check out.
                  </p>
                  <button
                    type="button"
                    className="dz-btn-primary"
                    style={{ width: '100%', justifyContent: 'center', border: 0 }}
                    onClick={() => {
                      setPendingCheckout(true);
                      setAuthTab('login');
                      setAuthError('');
                      setModalMode({ type: 'auth' });
                    }}
                  >
                    <span>Sign In to Checkout</span>
                    <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
                  </button>
                </>
              ) : (
                <>
              <button
                type="button"
                className="dz-btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginBottom: 8, border: 0 }}
                onClick={() => {
                  setCartOpen(false);
                  if (!getCustomerToken()) {
                    setPendingCheckout(true);
                    setAuthTab('login');
                    setAuthError('');
                    setModalMode({ type: 'auth' });
                    showToast('Please log in or create an account to checkout.');
                    return;
                  }
                  setCheckoutError('');
                  setCheckoutResult(null);
                  setModalMode({ type: 'checkout' });
                }}
              >
                <span>Unified D-Zone Checkout</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <a href="/dream-moto-store/#/checkout" className="dz-btn-primary" style={{ justifyContent: 'center' }}>
                  <span>Moto Checkout</span>
                  <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
                </a>
                <a href="/dream-decore/#/checkout" className="dz-btn-ghost" style={{ justifyContent: 'center' }}>
                  <span>Decore Checkout</span>
                  <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
                </a>
              </div>
                </>
              )}
            </>
          )}
        </div>
      </aside>

      {/* SHARED MODAL */}
      <div className={`dz-modal ${modalMode ? 'show' : ''}`}>
        <button type="button" className="dz-close-btn dz-modal-close" onClick={closeOverlays}>✕</button>

        {modalMode?.type === 'story' && (
          <div>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              THE D-ZONE STORY
            </small>
            <h2 style={{ margin: '6px 0 12px', fontSize: 24 }}>Everyday Products for a Better Lifestyle</h2>
            <img
              src="/assets/manufacturing-dream-plastics.png"
              alt="Dream Plastics Manufacturing"
              style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8, marginBottom: 14 }}
            />
            <p style={{ color: '#ccc', fontSize: 13, lineHeight: 1.65, margin: '0 0 14px' }}>
              Founded as a multi-category Indian consumer brand, <strong>D-Zone</strong> unites in-house precision polymer engineering at <strong>Dream Plastics</strong> with two dedicated direct-to-consumer brands: <strong>Dream Moto</strong> and <strong>Decore Dreams</strong>.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href="/dream-moto-store" className="dz-btn-primary">
                <span>Explore Dream Moto</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </a>
              <a href="/dream-decore" className="dz-btn-ghost">
                <span>Explore Decore Dreams</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </a>
            </div>
          </div>
        )}

        {modalMode?.type === 'enquiry' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE CONCIERGE &amp; B2B
            </small>
            <h2 style={{ margin: '6px 0 8px', fontSize: 24 }}>{modalMode.title}</h2>
            <p style={{ color: '#aaa', fontSize: 12.5, margin: '0 0 18px' }}>
              Reach our central team for retail distribution, Dream Plastics OEM manufacturing, bulk orders, or customer support.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                try {
                  await submitContactForm({
                    name: String(fd.get('name') || ''),
                    email: String(fd.get('email') || ''),
                    subject: String(fd.get('subject') || modalMode.title || 'Enquiry'),
                    message: String(fd.get('message') || ''),
                  });
                  closeOverlays();
                  showToast('Enquiry submitted! Our D-Zone B2B & Concierge team will contact you within 24 hours.');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Failed to submit enquiry.');
                }
              }}
            >
              <div className="dz-form-field">
                <label>DIVISION / TOPIC</label>
                <select name="subject" defaultValue="Distribution & Retail Partnership">
                  <option>Distribution &amp; Retail Partnership</option>
                  <option>Dream Plastics OEM / Bulk Manufacturing</option>
                  <option>Dream Moto Accessories</option>
                  <option>Decore Dreams Lifestyle Products</option>
                  <option>General Customer Support</option>
                </select>
              </div>
              <div className="dz-form-field">
                <label>YOUR NAME *</label>
                <input name="name" required placeholder="e.g. Rahul Sharma" />
              </div>
              <div className="dz-form-field">
                <label>WORK EMAIL *</label>
                <input name="email" type="email" required placeholder="name@company.com" />
              </div>
              <div className="dz-form-field">
                <label>MESSAGE *</label>
                <textarea name="message" rows={3} required placeholder="Share order quantity, city, or requirement details..." />
              </div>
              <button type="submit" className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                <span>Submit Request</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </button>
            </form>
          </div>
        )}

        {modalMode?.type === 'info' && (
          <div>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE SUPPORT
            </small>
            <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>
              {modalMode.key === 'warranty' ? 'D-Zone Product Warranty' : 'Product Care Guide'}
            </h2>
            <p style={{ color: '#ccc', fontSize: 13, lineHeight: 1.7, margin: '0 0 18px' }}>
              {modalMode.key === 'warranty'
                ? 'All D-Zone, Dream Moto, and Decore Dreams products manufactured via Dream Plastics carry a 12-month standard manufacturing defect warranty across India.'
                : 'Clean polymer organizers and ABS motorcycle holders with a damp microfiber cloth and mild neutral soap. Avoid abrasive solvents on ceramic glazes and helmet visors.'}
            </p>
            <button type="button" className="dz-btn-primary" onClick={closeOverlays} style={{ border: 0 }}>
              Got It
            </button>
          </div>
        )}

        {modalMode?.type === 'auth' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE ACCOUNT
            </small>
            {customerUser ? (
              <div>
                <h2 style={{ margin: '6px 0 8px', fontSize: 22 }}>Welcome, {customerUser.name}</h2>
                <p style={{ color: '#aaa', fontSize: 13, margin: '0 0 16px' }}>{customerUser.email}</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="dz-btn-primary"
                    style={{ border: 0 }}
                    onClick={() => {
                      setOrdersLoading(true);
                      setModalMode({ type: 'orders' });
                      getMyOrders()
                        .then((list) => setMyOrders(list))
                        .catch((err) => showToast(err.message || 'Failed to load orders'))
                        .finally(() => setOrdersLoading(false));
                    }}
                  >
                    <span>View My Orders</span>
                  </button>
                  <button
                    type="button"
                    className="dz-btn-ghost"
                    onClick={() => {
                      clearCustomerSession();
                      setCustomerUser(null);
                      closeOverlays();
                      showToast('Signed out.');
                    }}
                  >
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>
                  {authTab === 'login' ? 'Sign In' : 'Create Account'}
                </h2>
                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                  <button
                    type="button"
                    className={authTab === 'login' ? 'dz-btn-primary' : 'dz-btn-ghost'}
                    style={{ padding: '6px 14px', fontSize: 12, border: 0 }}
                    onClick={() => { setAuthTab('login'); setAuthError(''); }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className={authTab === 'register' ? 'dz-btn-primary' : 'dz-btn-ghost'}
                    style={{ padding: '6px 14px', fontSize: 12, border: 0 }}
                    onClick={() => { setAuthTab('register'); setAuthError(''); }}
                  >
                    Register
                  </button>
                </div>
                {authError && (
                  <div style={{ background: 'rgba(237,31,36,0.12)', border: '1px solid #ed1f24', color: '#ff8b8e', padding: '8px 10px', borderRadius: 6, fontSize: 12, marginBottom: 12 }}>
                    {authError}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthError('');
                    setAuthSubmitting(true);
                    try {
                      const session =
                        authTab === 'login'
                          ? await loginCustomer({ email: authEmail, password: authPassword })
                          : await registerCustomer({ email: authEmail, password: authPassword, name: authName });
                      setCustomerUser(session.user);
                      setAuthPassword('');
                      mergeCart(
                        cart.map((c) => ({
                          productId: String(c.id),
                          size: c.size,
                          color: c.color,
                          qty: Number(c.qty || 1),
                        }))
                      )
                        .then(syncServerCart)
                        .catch(() => {});
                      if (wishlist.length > 0) {
                        syncWishlist(wishlist.map((id) => String(id)))
                          .then((data) => {
                            const ids = extractWishlistProductIds(data);
                            if (ids.length > 0 || Array.isArray(data)) setWishlist(ids);
                          })
                          .catch(() => {});
                      } else {
                        getWishlist()
                          .then((data) => setWishlist(extractWishlistProductIds(data)))
                          .catch(() => {});
                      }
                      if (pendingCheckout) {
                        setPendingCheckout(false);
                        setCheckoutError('');
                        setCheckoutResult(null);
                        setModalMode({ type: 'checkout' });
                      } else {
                        closeOverlays();
                      }
                      showToast(`Welcome, ${session.user.name}!`);
                    } catch (err) {
                      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
                    } finally {
                      setAuthSubmitting(false);
                    }
                  }}
                >
                  {authTab === 'register' && (
                    <div className="dz-form-field">
                      <label>FULL NAME *</label>
                      <input required value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="Aarav Rider" />
                    </div>
                  )}
                  <div className="dz-form-field">
                    <label>EMAIL *</label>
                    <input type="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="rider@dzone.test" />
                  </div>
                  <div className="dz-form-field">
                    <label>PASSWORD *</label>
                    <input type="password" required value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="••••••••" />
                  </div>
                  <button type="submit" disabled={authSubmitting} className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                    <span>{authSubmitting ? 'Please wait...' : authTab === 'login' ? 'Sign In' : 'Create Account'}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {modalMode?.type === 'orders' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE UNIFIED ORDERS
            </small>
            <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>My Orders (All Stores)</h2>
            {ordersLoading ? (
              <p style={{ color: '#aaa', fontSize: 13 }}>Loading orders...</p>
            ) : myOrders.length === 0 ? (
              <p style={{ color: '#aaa', fontSize: 13 }}>No orders placed yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 340, overflowY: 'auto' }}>
                {myOrders.map((ord) => (
                  <div key={ord.id} style={{ border: '1px solid #2b2b2b', borderRadius: 8, padding: 12, background: '#141414' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                      <span>{ord.orderNumber}</span>
                      <span>{money(ord.total)}</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>
                      Store: {ord.store} • Status: {ord.orderStatus} • Payment: {ord.paymentStatus}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {modalMode?.type === 'checkout' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: '#ff4d57', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              UNIFIED MULTI-STORE CHECKOUT
            </small>
            {checkoutResult ? (
              <div>
                <h2 style={{ margin: '6px 0 8px', fontSize: 22 }}>Order Confirmed!</h2>
                <p style={{ color: '#aaa', fontSize: 12.5, margin: '0 0 12px' }}>
                  Checkout ID: <strong style={{ color: '#fff' }}>{checkoutResult.checkoutId}</strong> • Grand Total:{' '}
                  <strong style={{ color: '#fff' }}>{money(checkoutResult.grandTotal)}</strong>
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  {(checkoutResult.orders || []).map((ord) => (
                    <div key={ord.id} style={{ border: '1px solid #2b2b2b', borderRadius: 8, padding: 10, background: '#141414', fontSize: 12 }}>
                      <strong>{ord.orderNumber}</strong> ({ord.store}) — {money(ord.total)} • {ord.orderStatus} •{' '}
                      {ord.paymentMethod} {String(ord.paymentStatus || '').toLowerCase()}
                    </div>
                  ))}
                </div>
                {(checkoutResult.orders || []).some(
                  (o) => o.paymentMethod === 'ONLINE' && o.paymentStatus === 'PENDING'
                ) && (
                  <button
                    type="button"
                    className="dz-btn-primary"
                    style={{ border: 0, marginRight: 8 }}
                    disabled={paying}
                    onClick={() => payForCheckout(checkoutResult)}
                  >
                    {paying ? 'Opening payment…' : 'Pay now'}
                  </button>
                )}
                <button type="button" className="dz-btn-primary" style={{ border: 0 }} onClick={closeOverlays}>
                  Done
                </button>
              </div>
            ) : (
              <div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>Complete Order ({money(cartSubtotal)})</h2>
                {checkoutError && (
                  <div style={{ background: 'rgba(237,31,36,0.12)', border: '1px solid #ed1f24', color: '#ff8b8e', padding: '8px 10px', borderRadius: 6, fontSize: 12, marginBottom: 12 }}>
                    {checkoutError}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setCheckoutError('');
                    setCheckoutSubmitting(true);
                    const fd = new FormData(e.currentTarget);
                    const paymentMethod = String(fd.get('paymentMethod') || 'ONLINE');
                    try {
                      const result = await createOrder({
                        originStore: 'd-zone',
                        customerName: String(fd.get('customerName') || ''),
                        customerEmail: String(fd.get('customerEmail') || ''),
                        customerPhone: String(fd.get('customerPhone') || ''),
                        shippingAddress: {
                          line1: String(fd.get('line1') || ''),
                          city: String(fd.get('city') || ''),
                          state: String(fd.get('state') || ''),
                          postalCode: String(fd.get('postalCode') || ''),
                          country: 'India',
                        },
                        paymentMethod,
                        affiliate: getReferral(),
                        items: cart.map((line) => ({
                          productId: String(line.id),
                          qty: Number(line.qty || 1),
                          originStore: 'd-zone',
                        })),
                      });
                      setCheckoutResult(result);
                      setCart([]);
                      setServerSubtotal(0);
                      clearServerCart().catch(() => {});
                      showToast(`Order ${result.checkoutId} placed!`);
                      if (paymentMethod === 'ONLINE') payForCheckout(result);
                    } catch (err) {
                      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
                    } finally {
                      setCheckoutSubmitting(false);
                    }
                  }}
                >
                  <div className="dz-form-field">
                    <label>FULL NAME *</label>
                    <input name="customerName" required defaultValue={customerUser?.name || ''} placeholder="Aarav Rider" />
                  </div>
                  <div className="dz-form-field">
                    <label>EMAIL *</label>
                    <input name="customerEmail" type="email" required defaultValue={customerUser?.email || ''} placeholder="rider@dzone.test" />
                  </div>
                  <div className="dz-form-field">
                    <label>PHONE *</label>
                    <input name="customerPhone" required placeholder="+919876543210" />
                  </div>
                  <div className="dz-form-field">
                    <label>ADDRESS LINE 1 *</label>
                    <input name="line1" required placeholder="123 MG Road" />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <div className="dz-form-field">
                      <label>CITY *</label>
                      <input name="city" required placeholder="Bengaluru" />
                    </div>
                    <div className="dz-form-field">
                      <label>STATE *</label>
                      <input name="state" required placeholder="KA" />
                    </div>
                    <div className="dz-form-field">
                      <label>PINCODE *</label>
                      <input
                        name="postalCode"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="560001"
                        onChange={(e) => onPincodeChange(e.target.value)}
                      />
                    </div>
                  </div>
                  {pinCheck && (
                    <div
                      role="status"
                      style={{
                        fontSize: 12,
                        margin: '-4px 0 10px',
                        color: pinCheck.loading ? '#aaa' : pinBlocked ? '#ff8b8e' : '#7ddc9b',
                      }}
                    >
                      {pinCheck.loading
                        ? 'Checking delivery to ' + pinCheck.pincode + '…'
                        : pinBlocked
                          ? "Sorry, we don't deliver to " + pinCheck.pincode + ' yet.'
                          : pinCheck.checked
                            ? 'We deliver here' +
                              (pinCheck.etaDays ? ' in about ' + pinCheck.etaDays + ' day' + (pinCheck.etaDays === 1 ? '' : 's') : '') +
                              (codBlocked ? '. Cash on delivery is not available; please pay online.' : '.')
                            : null}
                    </div>
                  )}
                  <div className="dz-form-field">
                    <label>PAYMENT METHOD</label>
                    <select name="paymentMethod" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      <option value="ONLINE">ONLINE</option>
                      <option value="COD" disabled={codBlocked}>
                        {codBlocked ? 'COD (not available here)' : 'COD'}
                      </option>
                    </select>
                  </div>
                  <button type="submit" disabled={checkoutSubmitting || pinBlocked} className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                    <span>{checkoutSubmitting ? 'Placing Order...' : `Place Order (${money(cartSubtotal)})`}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TOAST */}
      <div className={`dz-toast ${toastMsg ? 'show' : ''}`}>{toastMsg}</div>
    </div>
  );
}
