'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { DZONE_INFO } from '../data/dzoneInfo';
import { getPublicBestsellers, getPublicProducts, loadWithCache } from '@/lib/publicApi';
import {
  clearCustomerSession,
  forgotPassword,
  getCustomerToken,
  getCustomerUser,
  loginCustomer,
  registerCustomer,
} from '@/lib/customerAuth';
import { needsOptions } from '@/lib/productOptions';
import { checkPincode, createOrder, getMyOrders, quoteShipping } from '@/lib/ordersApi';
import { lastPaymentFailure, onlinePaymentsEnabled, payCheckoutOnline } from '@/lib/paymentsApi';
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
import { validateCoupon } from '@/lib/marketingApi';
import DzoneFooter from './DzoneFooter';
import DzoneShop from './DzoneShop';
import PasswordInput from './PasswordInput';
import { HeartIcon } from './DzoneShopSections';
import DzoneAccount, { ShopWishlist } from './DzoneAccount';
import { listAddresses } from '@/lib/accountApi';
import { AwaitingPaymentNote, DzoneTrackOrder, STORE_NAMES, isAwaitingPayment, payByText, paymentText, statusLabel } from './DzoneOrders';

const money = (n) => {
  const num = Number(n || 0);
  return '₹' + (num >= 10000 ? num.toLocaleString('en-IN') : String(num));
};

/** Images and icons exported from the Figma home design. */
const HOME = '/assets/home';

const TRUST = [
  ['icon-factory', 'In-house', 'Manufacturing'],
  ['icon-award', 'Quality', 'Assured'],
  ['icon-truck', 'Reliable', 'Delivery'],
  ['icon-shield', 'Made in', 'India'],
];

const PILLARS = [
  ['icon-design', ['Thoughtful', 'Product Design'], 'Practical, user-friendly products designed for everyday needs.'],
  ['icon-manufacturing', ['Reliable', 'Manufacturing'], 'Quality craftsmanship and durable products you can trust.'],
  ['icon-everyone', ['For Everyone', '(D2C & B2B)'], 'Serving individuals and businesses with solutions for every need.'],
];

function Eyebrow({ children, light = false, bold = false }) {
  return (
    <div className={`dh-eyebrow${light ? ' dh-eyebrow-light' : ''}${bold ? ' dh-eyebrow-bold' : ''}`}>
      <span>{children}</span>
      <span className="dh-line" />
    </div>
  );
}

/** The design's star rows for 5 and 4 stars; other ratings fall back to text stars. */
function Stars({ count }) {
  if (count === 5) return <img src={`${HOME}/stars-5.svg`} width="128.009" height="24" alt="5 out of 5 stars" className="dh-stars" />;
  if (count === 4) return <img src={`${HOME}/stars-4.svg`} width="102.007" height="24" alt="4 out of 5 stars" className="dh-stars" />;
  return <span className="dh-stars dh-stars-text" aria-label={`${count} out of 5 stars`}>{'★'.repeat(count)}</span>;
}

const SHOP_PATH = '/shop';
// /shop or a product page under it (/shop/<slug>).
const isShopPath = (path) => path === SHOP_PATH || path.startsWith(`${SHOP_PATH}/`);

/**
 * The D-Zone home page; with startInShop (the /shop page) it opens with the shop showing.
 * /shop/[slug] also passes the product (and its approved reviews) loaded on the server,
 * so the product page is in the first HTML response.
 */
export default function DzoneHome({ startInShop = false, initialShopProduct = null, initialReviews = null }) {
  const [bestsellers, setBestsellers] = useState([]);
  const [loadingBestsellers, setLoadingBestsellers] = useState(true);
  const [serverSubtotal, setServerSubtotal] = useState(null);
  const [customerUser, setCustomerUser] = useState(null);
  const [authTab, setAuthTab] = useState('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authNote, setAuthNote] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutResult, setCheckoutResult] = useState(null);
  const [payMethod, setPayMethod] = useState('ONLINE');
  // Online payment is offered only once the shop has set it up.
  const [onlinePay, setOnlinePay] = useState(true);
  const onlineRef = useRef(true);
  // Courier check for the typed pincode: null until six digits are entered.
  const [pinCheck, setPinCheck] = useState(null);
  const pinSeq = useRef(0);
  // The pincode typed at checkout, once it is a valid one; drives the delivery quote.
  const [quotePin, setQuotePin] = useState('');
  const onPincodeChange = (value) => {
    const pin = value.replace(/\s/g, '');
    const seq = ++pinSeq.current;
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPinCheck(null);
      setQuotePin('');
      return;
    }
    setQuotePin(pin);
    setPinCheck({ pincode: pin, loading: true });
    checkPincode(pin)
      .then((r) => {
        if (seq !== pinSeq.current) return;
        setPinCheck(r);
        if (!r.codAvailable && onlineRef.current) setPayMethod('ONLINE');
      })
      .catch(() => {
        if (seq === pinSeq.current) setPinCheck(null);
      });
  };
  const pinBlocked = !!pinCheck && !pinCheck.loading && pinCheck.checked && !pinCheck.deliverable;
  const codBlocked = !!pinCheck && !pinCheck.loading && pinCheck.checked && !pinCheck.codAvailable;
  const noPayment = codBlocked && !onlinePay;
  const [paying, setPaying] = useState(false);
  // Why the last payment attempt for the shown checkout failed.
  const [payFailure, setPayFailure] = useState('');

  // Opens the payment gateway for an ONLINE checkout and records the outcome
  // on the confirmation shown to the shopper. Paying confirms the orders.
  const payForCheckout = async (result) => {
    setPaying(true);
    try {
      const outcome = await payCheckoutOnline(result.checkoutId, 'D-Zone');
      if (outcome === 'paid') {
        setPayFailure('');
        setCheckoutResult((prev) =>
          prev && prev.checkoutId === result.checkoutId
            ? {
                ...prev,
                orders: (prev.orders || []).map((o) =>
                  o.paymentMethod === 'ONLINE'
                    ? { ...o, paymentStatus: 'PAID', orderStatus: o.orderStatus === 'PENDING' ? 'CONFIRMED' : o.orderStatus, awaitingPayment: null }
                    : o
                ),
              }
            : prev
        );
        showToast('Payment received. Your order is confirmed!');
      } else if (outcome === 'dismissed') {
        const why = lastPaymentFailure();
        setPayFailure(why);
        const by = payByText((result.orders || [])[0]);
        showToast(`Payment not completed${why ? `: ${why}` : ''}.${by ? ` Your order is held until ${by}.` : ''} You can retry payment.`);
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
  // The shop is an overlay on this page, but it has its own address: /shop.
  const [shopOpen, setShopOpen] = useState(startInShop);
  const [shopProduct, setShopProduct] = useState(initialShopProduct);
  const openShop = (product = null) => {
    setShopProduct(product);
    setShopOpen(true);
    if (window.location.pathname !== SHOP_PATH) {
      window.history.pushState({ dzShop: true }, '', SHOP_PATH);
    }
  };
  // Back and Forward open and close the shop.
  useEffect(() => {
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onPop = () => {
      const inShop = isShopPath(window.location.pathname);
      setShopOpen(inShop);
      if (!inShop) setShopProduct(null);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.history.scrollRestoration = prev;
    };
  }, []);
  const [testimonialOffset, setTestimonialOffset] = useState(0);
  const [testimonials, setTestimonials] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [modalMode, setModalMode] = useState(null); // { type: 'story' | 'enquiry' | 'info', title?, key? }
  const [toastMsg, setToastMsg] = useState('');
  // The words stay while the message fades out; an empty box would show otherwise.
  const lastToast = useRef('');
  if (toastMsg) lastToast.current = toastMsg;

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
      return {
        id: p.id,
        brand: p.category?.name ? String(p.category.name).toUpperCase() : 'D-ZONE',
        raw: p,
        name: p.name,
        price,
        oldPrice,
        discount,
        image: p.image || '/assets/store-all-dzone.webp',
      };
    };

    // Only D-Zone's own products here; clicks open them in the D-Zone shop.
    loadWithCache(
      'home-products',
      async () => {
        const items = await getPublicBestsellers({ store: 'd-zone', limit: 8 });
        if (items.length > 0) return items;
        return (await getPublicProducts({ store: 'd-zone', limit: 8 })).data;
      },
      (items) => {
        if (!active) return;
        setBestsellers(items.map(mapProduct));
        setLoadingBestsellers(false);
      }
    )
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
              'Customer';
            return {
              id: r.id,
              stars: Math.max(1, Math.min(5, Number(r.rating) || 5)),
              quote: `"${r.comment || r.title || ''}"`,
              name: `${author} - Customer`,
              avatar: '/assets/store-all-dzone.webp',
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
      image: it.product?.image || '/assets/store-all-dzone.webp',
      brand: { 'dream-decore': 'DECORE DREAMS', 'dream-moto': 'DREAM MOTO' }[it.store || it.product?.store] || 'D-ZONE',
    }));
    setCart(mapped);
    setServerSubtotal(typeof serverCart.subtotal === 'number' ? serverCart.subtotal : null);
  };

  // The signed-in customer's D-Zone wishlist, after adding what was saved here
  // as a guest (they may have signed in on another store).
  const loadAccountWishlist = async (guestIds) => {
    try {
      if (guestIds.length) {
        await syncWishlist(guestIds.map(String));
        localStorage.removeItem('dzone_wishlist_v1');
      }
      setWishlist(extractWishlistProductIds(await getWishlist()));
    } catch {
      /* keep the current wishlist; the next visit tries again */
    }
  };

  useEffect(() => {
    setCustomerUser(getCustomerUser());
    getCart().then(syncServerCart).catch(() => {});
    let guestWish = [];
    try {
      const saved = JSON.parse(localStorage.getItem('dzone_wishlist_v1') || '[]');
      if (Array.isArray(saved)) guestWish = saved;
    } catch {
      /* ignore corrupted local storage */
    }
    if (getCustomerToken()) loadAccountWishlist(guestWish);
    else setWishlist(guestWish);
  }, []);

  // Smooth, eased page scrolling. Drawers, dialogs and the shop scroll on their own.
  const lenisRef = useRef(null);
  useEffect(() => {
    const lenis = new Lenis({ autoRaf: true, allowNestedScroll: true, respectReducedMotion: true });
    lenisRef.current = lenis;
    // End any glide still running when a section link is clicked, or it cancels the jump.
    const endGlide = (e) => {
      if (lenis.isStopped || !e.target.closest?.('a[href^="#"]')) return;
      lenis.stop();
      lenis.start();
    };
    document.addEventListener('click', endGlide, true);
    return () => {
      document.removeEventListener('click', endGlide, true);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Hold the page still while something is open on top of it.
  const pageCovered = Boolean(cartOpen || modalMode || shopOpen);
  useEffect(() => {
    if (pageCovered) lenisRef.current?.stop();
    else lenisRef.current?.start();
  }, [pageCovered]);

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

  const loadMyOrders = () => {
    setOrdersLoading(true);
    getMyOrders('d-zone')
      .then((list) => setMyOrders(list))
      .catch((err) => showToast(err.message || 'Failed to load orders'))
      .finally(() => setOrdersLoading(false));
  };

  // The account dashboard (orders, profile, addresses, wishlist); asks to sign in first.
  const openAccount = (tab = 'orders') => {
    setMobileMenuOpen(false);
    if (!getCustomerToken()) {
      setAuthError('');
      setAuthTab('login');
      setModalMode({ type: 'auth' });
      return;
    }
    // The Wishlist buttons show the saved products only, without the account around them.
    setModalMode(tab === 'wishlist' ? { type: 'wishlist' } : { type: 'account', tab });
    if (tab === 'orders' || tab === 'menu') loadMyOrders();
  };

  const signOut = () => {
    clearCustomerSession();
    setCustomerUser(null);
    setMyOrders([]);
    closeOverlays();
    showToast('Signed out.');
  };

  // At checkout, fill in the signed-in customer's default saved address.
  const [checkoutAddr, setCheckoutAddr] = useState(null);
  const checkoutOpen = modalMode?.type === 'checkout';
  useEffect(() => {
    if (!checkoutOpen || !getCustomerToken()) return;
    let active = true;
    onlinePaymentsEnabled().then((on) => {
      if (!active) return;
      onlineRef.current = on;
      setOnlinePay(on);
      if (!on) setPayMethod('COD');
    });
    listAddresses()
      .then((list) => {
        if (!active || !Array.isArray(list) || !list.length) return;
        const addr = list.find((a) => a.isDefault) || list[0];
        setCheckoutAddr(addr);
        if (addr.postalCode) onPincodeChange(addr.postalCode);
      })
      .catch(() => {});
    return () => {
      active = false;
      setCheckoutAddr(null);
    };
    // Runs each time checkout opens; onPincodeChange only reads refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutOpen]);

  const addToCart = async (product, opts = {}) => {
    // Without a choice the order could not tell which variant was wanted.
    if (!opts.size && !opts.color && needsOptions(product)) {
      setModalMode(null);
      openShop(product);
      return;
    }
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

  const buyAgain = async (ord) => {
    let added = 0;
    for (const it of ord.items || []) {
      try {
        const updated = await addCartItem({
          productId: String(it.productId),
          qty: Number(it.qty || 1),
          store: 'd-zone',
          ...(it.size ? { size: it.size } : {}),
          ...(it.color ? { color: it.color } : {}),
        });
        syncServerCart(updated);
        added += 1;
      } catch {
        // skip items that are no longer sold
      }
    }
    showToast(added ? 'Items added to your D-Zone cart.' : 'These items are no longer available.');
    if (added) {
      setModalMode(null);
      setCartOpen(true);
    }
  };

  // By cart line, not product: one product can be in the cart in several variants.
  const updateCartQty = async (itemId, delta) => {
    const line = cart.find((c) => c.itemId === itemId);
    if (!line?.itemId) return;
    try {
      const updated = await updateCartItemQty(line.itemId, line.qty + delta);
      syncServerCart(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update quantity');
    }
  };

  const removeFromCart = async (itemId) => {
    const line = cart.find((c) => c.itemId === itemId);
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
    // The checkout form's pincode box starts empty next time, so forget its quote.
    pinSeq.current++;
    setPinCheck(null);
    setQuotePin('');
  };

  // Escape closes the open window, and only that: the customer stays in their store.
  useEffect(() => {
    if (!cartOpen && !modalMode) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeOverlays();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartOpen, modalMode]);

  const totalCartItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal =
    serverSubtotal !== null
      ? serverSubtotal
      : cart.reduce((sum, line) => {
          const p = bestsellers.find((item) => item.id === line.id);
          const price = line.unitPrice ?? (p ? p.price : 0);
          return sum + price * line.qty;
        }, 0);

  // Exact delivery charge for the cart and pincode, as the order will charge it.
  const [shipQuote, setShipQuote] = useState(null); // { key, loading } | { key, fee } | { key, failed }
  const quoteSeq = useRef(0);
  // Cart lines as the order and the delivery quote send them. Size and colour
  // pick the variant, and so its price and stock.
  const orderItems = cart.map((line) => ({
    productId: String(line.id),
    qty: Number(line.qty || 1),
    originStore: 'd-zone',
    ...(line.size ? { size: line.size } : {}),
    ...(line.color ? { color: line.color } : {}),
  }));
  const quoteKey = quotePin && orderItems.length ? JSON.stringify([quotePin, payMethod, orderItems]) : '';
  useEffect(() => {
    const seq = ++quoteSeq.current;
    if (!quoteKey) {
      setShipQuote(null);
      return;
    }
    const [pincode, paymentMethod, items] = JSON.parse(quoteKey);
    setShipQuote({ key: quoteKey, loading: true });
    quoteShipping({ pincode, paymentMethod, originStore: 'd-zone', items })
      .then((r) => {
        if (seq === quoteSeq.current) setShipQuote({ key: quoteKey, fee: Number(r.shippingFee) || 0 });
      })
      .catch(() => {
        if (seq === quoteSeq.current) setShipQuote({ key: quoteKey, failed: true });
      });
  }, [quoteKey]);
  const shipFee = shipQuote && !shipQuote.loading && !shipQuote.failed ? shipQuote.fee : null;
  const shipLabel = !shipQuote
    ? 'Enter pincode'
    : shipQuote.loading
      ? 'Calculating…'
      : shipQuote.failed
        ? 'Added when you order'
        : shipFee === 0
          ? 'FREE'
          : money(shipFee);

  // Coupon checked by the backend. It holds for the subtotal it was checked
  // against, so changing the cart means applying it again.
  const [coupon, setCoupon] = useState(null); // { code, discount, subtotal }
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponChecking, setCouponChecking] = useState(false);
  const activeCoupon = coupon && coupon.subtotal === cartSubtotal ? coupon : null;
  const couponNote = couponError || (coupon && !activeCoupon ? 'Your cart changed. Please apply the coupon again.' : '');
  const clearCoupon = () => {
    setCoupon(null);
    setCouponInput('');
    setCouponError('');
  };
  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (couponChecking) return;
    setCoupon(null);
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    setCouponError('');
    setCouponChecking(true);
    try {
      const r = await validateCoupon({ code, store: 'd-zone', subtotal: cartSubtotal });
      if (r.valid === false) throw new Error('Invalid or expired coupon code.');
      setCoupon({
        code: r.code || code,
        discount: Math.min(Math.max(Number(r.discount) || 0, 0), cartSubtotal),
        subtotal: cartSubtotal,
      });
    } catch (err) {
      setCouponError(err instanceof Error && err.message ? err.message : 'Invalid or expired coupon code.');
    } finally {
      setCouponChecking(false);
    }
  };
  const checkoutTotal = cartSubtotal - (activeCoupon?.discount || 0) + (shipFee || 0);

  const displayedProducts = showAllProducts ? bestsellers : bestsellers.slice(0, 4);
  const maxTestimonialOffset = Math.max(0, testimonials.length - 2);

  return (
    <div className={`dz-page-shell ${shopOpen ? 'dzx' : ''}`}>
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
      <header className="dh-header" id="dzHeader">
        <div className="dh-wrap dh-header-inner">
          <a href="#top" className="dh-logo" aria-label="D-ZONE Home">
            <img src={`${HOME}/logo-header.svg`} width="176" height="32" alt="D-ZONE" />
          </a>

          <button
            type="button"
            className="dh-menu-toggle"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            ☰
          </button>

          <nav className={`dh-nav ${mobileMenuOpen ? 'open' : ''}`}>
            <div className="dh-nav-main">
              <a href="#top" onClick={() => setMobileMenuOpen(false)}>Home</a>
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
            </div>
            <div className="dh-nav-account">
              <a
                href="#orders"
                onClick={(e) => {
                  e.preventDefault();
                  openAccount('orders');
                }}
              >
                My Orders
              </a>
              <a
                href="#track"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  setModalMode({ type: 'track' });
                }}
              >
                Track Order
              </a>
              <a
                href="#account"
                title={customerUser ? 'My Account' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  openAccount(customerUser ? 'profile' : 'orders');
                }}
              >
                {customerUser ? customerUser.name.split(' ')[0] : 'Sign In'}
              </a>
            </div>
          </nav>
        </div>
      </header>

      {/* SECTION 1: HERO */}
      <section className="dh-hero" id="top">
        <img
          src="/assets/hero-showcase.webp"
          alt="D-ZONE Motorcycle Gear and Home Essentials Showcase"
          className="dh-hero-bg"
        />
        <div className="dh-wrap dh-hero-content">
          <h1 className="dh-hero-title">
            <span>Everyday Products</span>
            <em>for a better lifestyle</em>
          </h1>
          <p className="dh-hero-sub">
            From automotive accessories to home essentials{' '}
            <br />
            thoughtfully designed, manufactured and delivered for modern India.
          </p>
          <div className="dh-hero-ctas">
            <a
              href="#shop"
              className="dh-btn dh-btn-red"
              onClick={(e) => { e.preventDefault(); openShop(); }}
            >
              <span>Shop on D-Zone</span>
              <img src={`${HOME}/icon-arrow-white.svg`} width="24" height="24" alt="" />
            </a>
            <button
              type="button"
              className="dh-btn dh-btn-outline"
              onClick={() => setModalMode({ type: 'story' })}
            >
              <span>Watch Our Story</span>
              <img src={`${HOME}/icon-play.svg`} width="24" height="24" alt="" />
            </button>
          </div>
        </div>

        <div className="dh-wrap dh-trust">
          {TRUST.map(([icon, a, b]) => (
            <div className="dh-trust-item" key={icon}>
              <img src={`${HOME}/${icon}.svg`} width="32" height="32" alt="" />
              <span>{a}<br />{b}</span>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 2: FEATURED PRODUCTS */}
      <section className="dh-section dh-featured" id="featured">
        <div className="dh-wrap">
          <Eyebrow>FEATURED PRODUCTS</Eyebrow>
          <div className="dh-head">
            <h2 className="dh-title">
              <span>Discover our</span>
              <em>bestsellers</em>
            </h2>
            <button type="button" className="dh-viewall" onClick={() => openShop()}>
              <span>View All Products</span>
              <span className="dh-sq dh-sq-red">
                <img src={`${HOME}/icon-arrow-red.svg`} width="24" height="24" alt="" />
              </span>
            </button>
          </div>

          <div className="dh-products">
            {loadingBestsellers && displayedProducts.length === 0 ? (
              <p className="dh-products-note">Loading bestsellers...</p>
            ) : displayedProducts.length === 0 ? (
              <p className="dh-products-note">No bestsellers available yet.</p>
            ) : (
              displayedProducts.map((p) => {
                const saved = wishlist.includes(p.id);
                const needsChoice = needsOptions(p.raw);
                const soldOut = Number(p.raw.stock ?? 1) <= 0;
                return (
                  <article
                    key={p.id}
                    className="dh-card"
                    role="link"
                    tabIndex={0}
                    onClick={() => openShop(p.raw)}
                    onKeyDown={(e) => { if (e.key === 'Enter') openShop(p.raw); }}
                  >
                    <div className="dh-card-media">
                      <img src={p.image} alt={p.name} loading="lazy" />
                      <button
                        type="button"
                        className={`dh-wish ${saved ? 'on' : ''}`}
                        onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id); }}
                        aria-label={`${saved ? 'Remove' : 'Save'} ${p.name} ${saved ? 'from' : 'to'} wishlist`}
                        aria-pressed={saved}
                      >
                        <HeartIcon />
                      </button>
                    </div>
                    <div className="dh-card-body">
                      <span className="dh-card-brand">{p.brand}</span>
                      <h3 className="dh-card-name" title={p.name}>{p.name}</h3>
                      <div className="dh-card-price">
                        <span className="dh-price">{money(p.price)}</span>
                        {p.oldPrice > p.price && <s className="dh-old-price">{money(p.oldPrice)}</s>}
                        {p.discount > 0 && <span className="dh-off">{p.discount}% OFF</span>}
                      </div>
                      <button
                        type="button"
                        className="dh-card-cart"
                        disabled={soldOut}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Products with sizes or colours need a choice first.
                          if (needsChoice) openShop(p.raw);
                          else addToCart(p);
                        }}
                      >
                        {soldOut ? 'Sold Out' : needsChoice ? 'Choose Options' : 'Add to Cart'}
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
      <section className="dh-section dh-stores-section" id="brands">
        <div className="dh-wrap">
          <Eyebrow>EXPLORE OUR STORE</Eyebrow>
          <div className="dh-head dh-head-split">
            <h2 className="dh-title">
              <span>Three stores</span>
              <em>one family</em>
            </h2>
            <p className="dh-desc dh-desc-stores">
              Choose the shopping experience that fits your needs, or explore everything on the D-Zone main store.
            </p>
          </div>

          <div className="dh-stores">
            <a
              href="#shop"
              className="dh-store dh-store-all"
              onClick={(e) => { e.preventDefault(); openShop(); }}
            >
              <img src={`${HOME}/store-all.webp`} alt="" loading="lazy" className="dh-store-bg" />
              <span className="dh-store-shade" />
              <img src={`${HOME}/logo-header.svg`} width="176" height="32" alt="D-ZONE" className="dh-store-logo" />
              <h3>All Products in<br />One Place</h3>
              <p>
                Explore the complete range of products, including{' '}
                <br />
                Dream Moto, Decore Dreams and more.
              </p>
              <span className="dh-sq dh-sq-white">
                <img src={`${HOME}/icon-arrow-black.svg`} width="24" height="24" alt="" />
              </span>
            </a>

            <div className="dh-stores-col">
              <a href="/dream-moto-store" className="dh-store dh-store-small">
                <img src={`${HOME}/store-moto.webp`} alt="" loading="lazy" className="dh-store-bg" />
                <span className="dh-store-shade" />
                <img
                  src={`${HOME}/logo-dream-moto.svg`}
                  width="230"
                  height="36.2958"
                  alt="Dream Moto"
                  className="dh-store-logo dh-logo-moto"
                />
                <h4>Motorcycle &amp; Automotive Accessories</h4>
                <span className="dh-sq dh-sq-white">
                  <img src={`${HOME}/icon-arrow-black.svg`} width="24" height="24" alt="" />
                </span>
              </a>

              <a href="/dream-decore" className="dh-store dh-store-small">
                <img src={`${HOME}/store-decore.webp`} alt="" loading="lazy" className="dh-store-bg" />
                <span className="dh-store-shade" />
                <img
                  src={`${HOME}/logo-decore-dreams.svg`}
                  width="115.217"
                  height="51.4482"
                  alt="Decore Dreams"
                  className="dh-store-logo dh-logo-decore"
                />
                <h4>Home Decor, Organisers &amp; Lifestyle Products</h4>
                <span className="dh-sq dh-sq-white">
                  <img src={`${HOME}/icon-arrow-black.svg`} width="24" height="24" alt="" />
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 & 5: ABOUT US, MANUFACTURING & WHY D-ZONE (ONE GRADIENT) */}
      <section className="dh-about" id="about">
        <div className="dh-wrap">
          <Eyebrow light>ABOUT US</Eyebrow>
          <div className="dh-head dh-head-split" id="manufacturing">
            <h2 className="dh-title dh-title-light">
              <span>A multi-category</span>
              <em>lifestyle store</em>
            </h2>
            <p className="dh-desc dh-desc-about">
              D-Zone is an Indian multi-category consumer products company focused on making everyday life better through thoughtful design, practical innovation and reliable quality.
            </p>
          </div>

          <div className="dh-mfg">
            <div className="dh-mfg-photo">
              <img src={`${HOME}/manufacturing-floor.webp`} alt="Dream Plastics in-house manufacturing floor" loading="lazy" />
            </div>
            <div className="dh-mfg-panel">
              <span className="dh-mfg-eyebrow">OUR MANUFACTURING</span>
              <h3>
                Made with Precision <em>Built for Quality.</em>
              </h3>
              <p>
                Dream Plastics is the in-house manufacturing backbone of D-Zone, specialising in plastic product manufacturing and development. With a focus on precision, consistent quality and practical innovation, we support the creation of reliable products designed for everyday needs across our growing family of brands.
              </p>
              <div className="dh-mfg-foot">
                <span>About Us</span>
                <button
                  type="button"
                  className="dh-sq dh-sq-white dh-sq-flat"
                  onClick={() => setModalMode({ type: 'story' })}
                  aria-label="Read about D-Zone"
                >
                  <img src={`${HOME}/icon-arrow-dark.svg`} width="24" height="24" alt="" />
                </button>
              </div>
            </div>
            <img src={`${HOME}/watermark.svg`} width="187.938" height="120.901" alt="" className="dh-mfg-mark" aria-hidden="true" />
          </div>

          <div className="dh-why">
            <div className="dh-why-eyebrow">
              <span className="dh-line" />
              <span>WHY D-ZONE</span>
              <span className="dh-line" />
            </div>
            <h2 className="dh-why-title">
              A strong foundation
              <br />
              for lasting value.
            </h2>
            <div className="dh-pillars">
              {PILLARS.map(([icon, title, text]) => (
                <div className="dh-pillar" key={icon}>
                  <img src={`${HOME}/${icon}.svg`} width="48" height="48" alt="" />
                  <h3>{title[0]}<br />{title[1]}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: CUSTOMER VOICES + PARTNER WITH US */}
      <section className="dh-section dh-voices-section">
        <div className="dh-wrap">
          {testimonials.length > 0 && (
          <>
          <Eyebrow bold>CUSTOMER VOICES</Eyebrow>
          <div className="dh-head">
            <h2 className="dh-title">
              <span>Voices of</span>
              <em>trust</em>
            </h2>
            <div className="dh-slider-nav" hidden={maxTestimonialOffset === 0}>
              <button
                type="button"
                className="dh-nav-btn dh-nav-prev"
                disabled={testimonialOffset === 0}
                onClick={() => setTestimonialOffset((prev) => Math.max(0, prev - 1))}
                aria-label="Previous testimonials"
              >
                <img src={`${HOME}/icon-chevron.svg`} width="24" height="24" alt="" />
              </button>
              <button
                type="button"
                className="dh-nav-btn"
                disabled={testimonialOffset >= maxTestimonialOffset}
                onClick={() => setTestimonialOffset((prev) => Math.min(maxTestimonialOffset, prev + 1))}
                aria-label="Next testimonials"
              >
                <img src={`${HOME}/icon-chevron.svg`} width="24" height="24" alt="" />
              </button>
            </div>
          </div>

          <div className="dh-voices">
            <div className="dh-voices-track" style={{ '--offset': testimonialOffset }}>
              {testimonials.map((t, idx) => (
                <article key={t.id || t.name || idx} className="dh-voice">
                  <Stars count={t.stars || 5} />
                  <p className="dh-voice-quote">{t.quote}</p>
                  <img src={`${HOME}/divider-voice.svg`} width="436" height="1" alt="" className="dh-voice-rule" />
                  <div className="dh-voice-author">
                    <img src={t.avatar} alt="" />
                    <span>{t.name}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
          </>
          )}

          <div className="dh-partner" id="business">
            <div className="dh-partner-bg">
              <img src={`${HOME}/partner-banner.webp`} alt="" loading="lazy" />
            </div>
            <div className="dh-partner-text">
              <h2>Partner with US</h2>
              <p>For distribution, bulk orders or business collaborations, get in touch with our team.</p>
            </div>
            <button
              type="button"
              className="dh-btn dh-btn-red dh-partner-cta"
              onClick={() => setModalMode({ type: 'enquiry', title: 'Business & B2B Enquiry' })}
            >
              <span>Business Enquiry</span>
              <img src={`${HOME}/icon-arrow-white.svg`} width="24" height="24" alt="" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 7: FOOTER */}
      <DzoneFooter
        id="contact"
        openModal={setModalMode}
        onSubscribed={() => showToast("Subscribed to D-Zone launches & offers!")}
      />

      {shopOpen && (
        <DzoneShop
          initialProduct={shopProduct}
          initialReviews={initialReviews}
          covered={Boolean(cartOpen || modalMode)}
          openModal={setModalMode}
          onSubscribed={() => showToast("Subscribed to D-Zone launches & offers!")}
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
          onOpenAccount={(tab) => openAccount(tab || 'orders')}
          onSignOut={signOut}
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
            <small>D-ZONE BAG</small>
            <h3>Your Cart ({totalCartItems})</h3>
          </div>
          <button type="button" className="dz-close-btn" onClick={closeOverlays}>✕</button>
        </div>

        <div className="dz-drawer-body">
          {!cart.length ? (
            <div style={{ textAlign: 'center', padding: '60px 10px', color: 'var(--ov-muted, #888)' }}>
              Your D-Zone bag is empty.
              <br />
              Add bestsellers or explore the shop.
            </div>
          ) : (
            cart.map((line) => {
              const p = bestsellers.find((item) => item.id === line.id);
              const title = line.name || p?.name;
              const img = line.image || p?.image || '/assets/store-all-dzone.webp';
              const brand = line.brand || p?.brand || 'D-ZONE';
              const price = line.unitPrice ?? p?.price ?? 0;
              if (!title) return null;
              return (
                <div key={line.itemId || line.id} className="dz-cart-item">
                  <img src={img} alt={title} />
                  <div>
                    <small style={{ color: 'var(--ov-accent, #ff5b64)', fontSize: 9, fontWeight: 700 }}>{brand}</small>
                    <div className="dz-cart-name" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{title}</div>
                    {(line.size || line.color) && (
                      <div style={{ fontSize: 12, color: 'var(--ov-soft, #ccc)', marginTop: 2 }}>
                        {[line.size, line.color].filter(Boolean).join(' / ')}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--ov-muted, #aaa)', marginTop: 2 }}>{money(price)}</div>
                    <div className="dz-qty-bar">
                      <button type="button" onClick={() => updateCartQty(line.itemId, -1)}>−</button>
                      <span style={{ fontSize: 12, minWidth: 18, textAlign: 'center' }}>{line.qty}</span>
                      <button type="button" onClick={() => updateCartQty(line.itemId, 1)}>+</button>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dz-close-btn"
                    onClick={() => removeFromCart(line.itemId)}
                    style={{ fontSize: 14, color: 'var(--ov-muted, #888)' }}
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
              onClick={(e) => {
                e.preventDefault();
                closeOverlays();
                if (shopOpen) return; // already among this store's products
                setTimeout(() => document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' }), 60);
              }}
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
                  <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--ov-muted, #aaa)', textAlign: 'center' }}>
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
                <span>Checkout</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </button>
                </>
              )}
            </>
          )}
        </div>
      </aside>

      {/* SHARED MODAL */}
      <div className={`dz-modal ${modalMode ? 'show' : ''} ${modalMode?.type === 'account' ? 'dz-modal-wide' : ''} ${modalMode?.type === 'wishlist' ? 'dzx-wish-modal' : ''}`}>
        <button type="button" className="dz-close-btn dz-modal-close" onClick={closeOverlays}>✕</button>

        {modalMode?.type === 'story' && (
          <div>
            <small style={{ color: 'var(--ov-accent, #ff4d57)', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              THE D-ZONE STORY
            </small>
            <h2 style={{ margin: '6px 0 12px', fontSize: 24 }}>Everyday Products for a Better Lifestyle</h2>
            <img
              src="/assets/manufacturing-dream-plastics.webp"
              loading="lazy"
              alt="Dream Plastics Manufacturing"
              style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8, marginBottom: 14 }}
            />
            <p style={{ color: 'var(--ov-soft, #ccc)', fontSize: 13, lineHeight: 1.65, margin: '0 0 14px' }}>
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
            <small style={{ color: 'var(--ov-accent, #ff4d57)', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE CONCIERGE &amp; B2B
            </small>
            <h2 style={{ margin: '6px 0 8px', fontSize: 24 }}>{modalMode.title}</h2>
            <p style={{ color: 'var(--ov-muted, #aaa)', fontSize: 12.5, margin: '0 0 18px' }}>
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
                <label htmlFor="dzFDivisionTopic">DIVISION / TOPIC</label>
                <select id="dzFDivisionTopic" name="subject" defaultValue="Distribution & Retail Partnership">
                  <option>Distribution &amp; Retail Partnership</option>
                  <option>Dream Plastics OEM / Bulk Manufacturing</option>
                  <option>Dream Moto Accessories</option>
                  <option>Decore Dreams Lifestyle Products</option>
                  <option>General Customer Support</option>
                </select>
              </div>
              <div className="dz-form-field">
                <label htmlFor="dzFYourName">YOUR NAME *</label>
                <input id="dzFYourName" name="name" required placeholder="e.g. Rahul Sharma" />
              </div>
              <div className="dz-form-field">
                <label htmlFor="dzFWorkEmail">WORK EMAIL *</label>
                <input id="dzFWorkEmail" name="email" type="email" required placeholder="name@company.com" />
              </div>
              <div className="dz-form-field">
                <label htmlFor="dzFMessage">MESSAGE *</label>
                <textarea id="dzFMessage" name="message" rows={3} required placeholder="Share order quantity, city, or requirement details..." />
              </div>
              <button type="submit" className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                <span>Submit Request</span>
                <img src="/assets/icon-arrow.png" alt="" className="dz-arrow-icon" />
              </button>
            </form>
          </div>
        )}

        {modalMode?.type === 'info' && DZONE_INFO[modalMode.key] && (
          <div>
            <small style={{ color: 'var(--ov-accent, #ff4d57)', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE SUPPORT
            </small>
            <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>
              {DZONE_INFO[modalMode.key].title}
            </h2>
            {DZONE_INFO[modalMode.key].blocks.map(([heading, text]) => (
              <div key={text} style={{ margin: '0 0 18px' }}>
                {heading && <h3 style={{ margin: '0 0 4px', fontSize: 14 }}>{heading}</h3>}
                <p style={{ color: 'var(--ov-soft, #ccc)', fontSize: 13, lineHeight: 1.7, margin: 0 }}>{text}</p>
              </div>
            ))}
            <button type="button" className="dz-btn-primary" onClick={closeOverlays} style={{ border: 0 }}>
              Got It
            </button>
          </div>
        )}

        {modalMode?.type === 'auth' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: 'var(--ov-accent, #ff4d57)', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE ACCOUNT
            </small>
            {customerUser ? (
              <div>
                <h2 style={{ margin: '6px 0 8px', fontSize: 22 }}>Welcome, {customerUser.name}</h2>
                <p style={{ color: 'var(--ov-muted, #aaa)', fontSize: 13, margin: '0 0 16px' }}>{customerUser.email}</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="dz-btn-primary" style={{ border: 0 }} onClick={() => openAccount('orders')}>
                    <span>My Account</span>
                  </button>
                  <button type="button" className="dz-btn-ghost" onClick={signOut}>
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>
                  {{ login: 'Sign In', register: 'Create Account', forgot: 'Reset Password' }[authTab]}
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
                {authNote && <p role="status" style={{ color: 'var(--ov-ok, #7ddc9b)', fontSize: 13, margin: '0 0 12px' }}>{authNote}</p>}
                {authError && (
                  <div role="alert" style={{ background: 'rgba(237,31,36,0.12)', border: '1px solid #ed1f24', color: 'var(--ov-bad, #ff8b8e)', padding: '8px 10px', borderRadius: 6, fontSize: 12, marginBottom: 12 }}>
                    {authError}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAuthError('');
                    setAuthNote('');
                    setAuthSubmitting(true);
                    try {
                      if (authTab === 'forgot') {
                        await forgotPassword(authEmail);
                        setAuthNote('If this email has an account, a reset link is on its way. Check your inbox.');
                        return;
                      }
                      const session =
                        authTab === 'login'
                          ? await loginCustomer({ email: authEmail, password: authPassword })
                          : await registerCustomer({ email: authEmail, password: authPassword, name: authName, phone: authPhone });
                      setCustomerUser(session.user);
                      setAuthPassword('');
                      mergeCart(
                        cart
                          .filter((c) => !c.itemId)
                          .map((c) => ({
                            productId: String(c.id),
                            size: c.size,
                            color: c.color,
                            qty: Number(c.qty || 1),
                            store: 'd-zone',
                          }))
                      )
                        .then(syncServerCart)
                        .catch(() => {});
                      loadAccountWishlist(wishlist);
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
                      <label htmlFor="dzFFullName">FULL NAME *</label>
                      <input id="dzFFullName" required value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="Your full name" />
                    </div>
                  )}
                  <div className="dz-form-field">
                    <label htmlFor="dzFEmail">EMAIL *</label>
                    <input id="dzFEmail" type="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" />
                  </div>
                  {authTab === 'register' && (
                    <div className="dz-form-field">
                      <label htmlFor="dzAuthPhone">MOBILE NUMBER</label>
                      <input
                        id="dzAuthPhone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={20}
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                      />
                    </div>
                  )}
                  {authTab !== 'forgot' && (
                    <div className="dz-form-field">
                      <label htmlFor="dzAuthPassword">PASSWORD *</label>
                      <PasswordInput
                        id="dzAuthPassword"
                        required
                        minLength={authTab === 'register' ? 8 : undefined}
                        autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder={authTab === 'register' ? 'At least 8 characters' : '••••••••'}
                      />
                    </div>
                  )}
                  <button type="submit" disabled={authSubmitting} className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                    <span>
                      {authSubmitting
                        ? 'Please wait...'
                        : { login: 'Sign In', register: 'Create Account', forgot: 'Send reset link' }[authTab]}
                    </span>
                  </button>
                  {authTab !== 'register' && (
                    <button
                      type="button"
                      className="dzo-link"
                      style={{ background: 'none', border: 0, padding: '12px 0 0', cursor: 'pointer' }}
                      onClick={() => {
                        setAuthTab(authTab === 'login' ? 'forgot' : 'login');
                        setAuthError('');
                        setAuthNote('');
                      }}
                    >
                      {authTab === 'login' ? 'Forgot password?' : 'Back to sign in'}
                    </button>
                  )}
                </form>
              </div>
            )}
          </div>
        )}

        {modalMode?.type === 'account' && customerUser && (
          <DzoneAccount
            tab={modalMode.tab || 'orders'}
            onTabChange={(tab) => {
              // The shop has its own wishlist window.
              if (tab === 'wishlist' && shopOpen) openAccount(tab);
              else {
                setModalMode({ type: 'account', tab });
                if (tab === 'orders') loadMyOrders();
              }
            }}
            onHelp={shopOpen ? setModalMode : undefined}
            user={customerUser}
            onUserChange={setCustomerUser}
            onSignOut={signOut}
            notify={showToast}
            orders={myOrders}
            ordersLoading={ordersLoading}
            onOrdersChanged={loadMyOrders}
            onBuyAgain={buyAgain}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={addToCart}
          />
        )}

        {modalMode?.type === 'wishlist' && customerUser && (
          <ShopWishlist
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            onAddToCart={addToCart}
            onOpen={(p) => {
              setModalMode(null);
              openShop(p);
            }}
            onClose={closeOverlays}
          />
        )}

        {modalMode?.type === 'track' && <DzoneTrackOrder initialNumber={modalMode.orderNumber || ''} />}

        {modalMode?.type === 'checkout' && (
          <div style={{ paddingTop: 6 }}>
            <small style={{ color: 'var(--ov-accent, #ff4d57)', fontSize: 10, fontWeight: 800, letterSpacing: '1.5px' }}>
              D-ZONE CHECKOUT
            </small>
            {checkoutResult ? (
              <div>
                <h2 style={{ margin: '6px 0 8px', fontSize: 22 }}>
                  {(checkoutResult.orders || []).some(isAwaitingPayment) ? 'Complete your payment' : 'Order Confirmed!'}
                </h2>
                <p style={{ color: 'var(--ov-muted, #aaa)', fontSize: 12.5, margin: '0 0 12px' }}>
                  Total:{' '}
                  <strong style={{ color: 'var(--ov-ink, #fff)' }}>{money(checkoutResult.grandTotal)}</strong>
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  {(checkoutResult.orders || []).map((ord) => (
                    <div key={ord.id} style={{ border: '1px solid var(--ov-line, #2b2b2b)', borderRadius: 8, padding: 10, background: 'var(--ov-card, #141414)', fontSize: 12 }}>
                      <strong>{ord.orderNumber}</strong> ({STORE_NAMES[ord.store] || ord.store}) — {money(ord.total)} •{' '}
                      {String(statusLabel(ord) || '').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())} • {paymentText(ord)}
                      <button
                        type="button"
                        className="dzo-btn"
                        style={{ marginLeft: 8 }}
                        onClick={() => setModalMode({ type: 'track', orderNumber: ord.orderNumber })}
                      >
                        Track
                      </button>
                    </div>
                  ))}
                </div>
                {(checkoutResult.orders || []).some(isAwaitingPayment) && (
                  <>
                    <div style={{ marginBottom: 12, fontSize: 12.5 }}>
                      <AwaitingPaymentNote order={(checkoutResult.orders || []).find(isAwaitingPayment)} failure={payFailure} />
                    </div>
                    <button
                      type="button"
                      className="dz-btn-primary"
                      style={{ border: 0, marginRight: 8 }}
                      disabled={paying}
                      onClick={() => payForCheckout(checkoutResult)}
                    >
                      {paying ? 'Opening payment…' : 'Retry payment'}
                    </button>
                  </>
                )}
                <button type="button" className="dz-btn-primary" style={{ border: 0 }} onClick={closeOverlays}>
                  Done
                </button>
              </div>
            ) : (
              <div>
                <h2 style={{ margin: '6px 0 12px', fontSize: 22 }}>Complete Order</h2>
                {checkoutError && (
                  <div style={{ background: 'rgba(237,31,36,0.12)', border: '1px solid #ed1f24', color: 'var(--ov-bad, #ff8b8e)', padding: '8px 10px', borderRadius: 6, fontSize: 12, marginBottom: 12 }}>
                    {checkoutError}
                  </div>
                )}
                <form
                  key={checkoutAddr?.id || 'blank'}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (couponInput.trim() && !activeCoupon) {
                      setCouponError('Press Apply to use this coupon, or clear the box to order without it.');
                      setCheckoutError('');
                      return;
                    }
                    setCheckoutError('');
                    const fd = new FormData(e.currentTarget);
                    if (!/^[1-9]\d{5}$/.test(String(fd.get('postalCode') || '').replace(/\s/g, ''))) {
                      setCheckoutError('Please enter a valid 6-digit pincode.');
                      return;
                    }
                    setCheckoutSubmitting(true);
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
                        couponCode: activeCoupon?.code,
                        affiliate: getReferral(),
                        // What the lines add up to on screen, if the server priced them all.
                        expectedSubtotal: cart.every((l) => Number.isFinite(l.unitPrice))
                          ? Number(cart.reduce((sum, l) => sum + l.unitPrice * l.qty, 0).toFixed(2))
                          : undefined,
                        items: orderItems,
                      });
                      setCheckoutResult(result);
                      setPayFailure('');
                      clearCoupon();
                      setCart([]);
                      setServerSubtotal(0);
                      clearServerCart().catch(() => {});
                      showToast(`Order ${result.orders?.[0]?.orderNumber || ''} placed!`);
                      if (paymentMethod === 'ONLINE') payForCheckout(result);
                    } catch (err) {
                      if (err?.code === 'PRICE_CHANGED') {
                        // The coupon was checked for the old total, so it has to be applied again.
                        await getCart().then(syncServerCart).catch(() => {});
                      }
                      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
                    } finally {
                      setCheckoutSubmitting(false);
                    }
                  }}
                >
                  <div className="dz-form-field">
                    <label htmlFor="dzFFullName2">FULL NAME *</label>
                    <input id="dzFFullName2" name="customerName" required defaultValue={checkoutAddr?.name || customerUser?.name || ''} placeholder="Your full name" />
                  </div>
                  <div className="dz-form-field">
                    <label htmlFor="dzFEmail2">EMAIL *</label>
                    <input id="dzFEmail2" name="customerEmail" type="email" required defaultValue={customerUser?.email || ''} placeholder="you@example.com" />
                  </div>
                  <div className="dz-form-field">
                    <label htmlFor="dzFPhone">PHONE *</label>
                    <input id="dzFPhone" name="customerPhone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required defaultValue={checkoutAddr?.phone || customerUser?.phone || ''} placeholder="10-digit mobile number" />
                  </div>
                  <div className="dz-form-field">
                    <label htmlFor="dzFAddressLine">ADDRESS LINE 1 *</label>
                    <input id="dzFAddressLine"
                      name="line1"
                      required
                      defaultValue={checkoutAddr ? [checkoutAddr.line1, checkoutAddr.line2].filter(Boolean).join(', ') : ''}
                      placeholder="123 MG Road"
                    />
                  </div>
                  <div className="dz-form-row3">
                    <div className="dz-form-field">
                      <label htmlFor="dzFCity">CITY *</label>
                      <input id="dzFCity" name="city" required defaultValue={checkoutAddr?.city || ''} placeholder="Bengaluru" />
                    </div>
                    <div className="dz-form-field">
                      <label htmlFor="dzFState">STATE *</label>
                      <input id="dzFState" name="state" required defaultValue={checkoutAddr?.state || ''} placeholder="KA" />
                    </div>
                    <div className="dz-form-field">
                      <label htmlFor="dzFPincode">PINCODE *</label>
                      <input id="dzFPincode"
                        name="postalCode"
                        required
                        defaultValue={checkoutAddr?.postalCode || ''}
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
                        color: pinCheck.loading ? 'var(--ov-muted, #aaa)' : pinBlocked || noPayment ? 'var(--ov-bad, #ff8b8e)' : 'var(--ov-ok, #7ddc9b)',
                      }}
                    >
                      {pinCheck.loading
                        ? 'Checking delivery to ' + pinCheck.pincode + '…'
                        : pinBlocked
                          ? "Sorry, we don't deliver to " + pinCheck.pincode + ' yet.'
                          : pinCheck.checked
                            ? 'We deliver here' +
                              (pinCheck.etaDays ? ' in about ' + pinCheck.etaDays + ' day' + (pinCheck.etaDays === 1 ? '' : 's') : '') +
                              (noPayment
                                ? ', but cash on delivery is not available there and online payment is not open yet.'
                                : codBlocked
                                  ? '. Cash on delivery is not available; please pay online.'
                                  : '.')
                            : null}
                    </div>
                  )}
                  <div className="dz-form-field">
                    <label htmlFor="dzPayMethod">PAYMENT METHOD</label>
                    <select id="dzPayMethod" name="paymentMethod" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      {onlinePay && <option value="ONLINE">Pay online (UPI, cards, net banking)</option>}
                      <option value="COD" disabled={codBlocked}>
                        {codBlocked ? 'Cash on delivery (not available here)' : 'Cash on delivery'}
                      </option>
                    </select>
                  </div>
                  <div className="dz-form-field">
                    <label htmlFor="dzCoupon">COUPON CODE</label>
                    {activeCoupon ? (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 13 }}>
                        <span role="status" style={{ color: 'var(--ov-ok, #7ddc9b)' }}>
                          <strong>{activeCoupon.code}</strong> applied
                        </span>
                        <button type="button" className="dzo-btn" disabled={checkoutSubmitting} onClick={clearCoupon}>
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          id="dzCoupon"
                          value={couponInput}
                          maxLength={40}
                          autoComplete="off"
                          placeholder="Enter code"
                          style={{ flex: 1, minWidth: 0, textTransform: 'uppercase' }}
                          disabled={couponChecking}
                          onChange={(e) => {
                            setCouponInput(e.target.value);
                            setCouponError('');
                          }}
                          onKeyDown={(e) => {
                            // Enter applies the coupon instead of placing the order.
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            applyCoupon();
                          }}
                        />
                        <button type="button" className="dzo-btn" disabled={couponChecking} onClick={applyCoupon}>
                          {couponChecking ? 'Checking…' : 'Apply'}
                        </button>
                      </div>
                    )}
                    {!activeCoupon && couponNote && (
                      <div role="alert" style={{ fontSize: 12, color: 'var(--ov-bad, #ff8b8e)' }}>{couponNote}</div>
                    )}
                  </div>
                  <div style={{ borderTop: '1px solid var(--ov-line, #2a2a2a)', margin: '4px 0 14px', paddingTop: 10, fontSize: 13, display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Subtotal</span>
                      <span>{money(cartSubtotal)}</span>
                    </div>
                    {activeCoupon && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--ov-ok, #7ddc9b)' }}>
                        <span>Discount ({activeCoupon.code})</span>
                        <span>−{money(activeCoupon.discount)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Delivery</span>
                      <span style={{ color: shipFee === 0 ? 'var(--ov-ok, #7ddc9b)' : undefined }}>{shipLabel}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 15 }}>
                      <span>Total</span>
                      <span>{money(checkoutTotal)}</span>
                    </div>
                  </div>
                  <button type="submit" disabled={checkoutSubmitting || pinBlocked || noPayment || couponChecking} className="dz-btn-primary" style={{ width: '100%', justifyContent: 'center', border: 0 }}>
                    <span>{checkoutSubmitting ? 'Placing Order...' : `Place Order (${money(checkoutTotal)})`}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TOAST */}
      <div className={`dz-toast ${toastMsg ? 'show' : ''}`}>{toastMsg || lastToast.current}</div>
    </div>
  );
}
