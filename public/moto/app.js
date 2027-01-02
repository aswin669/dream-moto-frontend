// Dream Moto Complete Storefront & Admin Dashboard Controller
// Fully reactive, hash-routed single page application

(function () {
  'use strict';

  // Each load replaces the last one in this tab: stop its page-wide listeners
  // and timer first, or every click would be handled twice.
  if (window.__stopChildStore) window.__stopChildStore();
  const lifetime = new AbortController();
  window.__stopChildStore = () => lifetime.abort();

  const DB = window.DB;

  // Catalog (categories + products) hydration state for the public storefront
  let catalogStatus = 'loading'; // 'loading' | 'ready' | 'error'
  const CATALOG_MAX_ATTEMPTS = 2;
  const CATALOG_RETRY_DELAY_MS = 1500;

  // Helper selector shortcuts
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const escHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  const API_BASE_URL = 'https://dzone-backend-sg.onrender.com';
  const STORE_SLUG = 'dream-moto';
  const ADMIN_TOKEN_KEY = 'dzone_admin_token';
  const ADMIN_USER_KEY = 'dzone_admin_user';
  const ADMIN_REFRESH_KEY = 'dzone_admin_refresh';
  const ADMIN_SESSION_EVENT = 'dzone:admin-session-change';
  const CUSTOMER_TOKEN_KEY = 'dzone_customer_token';
  const CUSTOMER_USER_KEY = 'dzone_customer_user';
  const CUSTOMER_REFRESH_KEY = 'dzone_customer_refresh';
  const GUEST_CART_ID_KEY = 'dzone_guest_cart_id';

  function getGuestCartId() {
    let id = localStorage.getItem(GUEST_CART_ID_KEY);
    if (!id) {
      id = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? `guest-${crypto.randomUUID()}`
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_CART_ID_KEY, id);
    }
    return id;
  }

  // Requests with the customer's sign-in. The sign-in lasts a day; when it has
  // run out it is renewed once and the request sent again.
  async function authFetch(path, options, extraHeaders) {
    const send = () => {
      const token = getCustomerToken();
      const headers = Object.assign({}, options.headers || {}, extraHeaders ? extraHeaders(token) : {});
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
      return fetch(`${API_BASE_URL}${path}`, Object.assign({}, options, { headers }));
    };
    const res = await send();
    if (res.status !== 401 || !getCustomerToken()) return res;
    try {
      await refreshCustomerSession();
    } catch (err) {
      if (!err.signedOut) return res; // the server could not be reached: stay signed in
    }
    return send();
  }

  let refreshInFlight = null;
  function refreshCustomerSession() {
    if (!refreshInFlight) {
      const before = localStorage.getItem(CUSTOMER_REFRESH_KEY);
      // A refresh token works once: one tab at a time, the others use its result.
      const run = () => {
        const now = localStorage.getItem(CUSTOMER_REFRESH_KEY);
        return getCustomerToken() && now !== before ? undefined : exchangeRefreshToken(now);
      };
      refreshInFlight = Promise.resolve(navigator.locks ? navigator.locks.request('doRefreshCustomerSession', run) : run())
        .finally(() => { refreshInFlight = null; });
    }
    return refreshInFlight;
  }

  async function exchangeRefreshToken(refreshToken) {
    if (refreshToken) {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.data && json.data.accessToken) {
        localStorage.setItem(CUSTOMER_TOKEN_KEY, json.data.accessToken);
        localStorage.setItem(CUSTOMER_REFRESH_KEY, json.data.refreshToken || refreshToken);
        return;
      }
      if (res.status >= 500 || res.status === 429) throw new Error('Could not renew the sign-in.');
    }
    clearCustomerSession();
    State.user = GUEST_USER;
    const err = new Error('Please sign in again.');
    err.signedOut = true;
    throw err;
  }

  async function cartApiFetch(path, options = {}, includeGuestHeader = true) {
    // Every store has its own cart.
    const res = await authFetch(`${path}?store=${encodeURIComponent(STORE_SLUG)}`, options,
      token => (includeGuestHeader || !token ? { 'x-cart-id': getGuestCartId() } : {}));
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.status !== 'success') {
      const err = new Error((json && (json.message || json.error)) || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = json && json.code;
      err.details = json && json.details;
      throw err;
    }
    return json.data;
  }

  // Whether a cart line is this store's: where it was added or, for older
  // lines without that, where the product is sold.
  function isOwnCartItem(it) {
    if (it.originStore) return it.originStore === STORE_SLUG;
    const p = it.product || {};
    return (p.stores || [p.store || STORE_SLUG]).includes(STORE_SLUG);
  }

  function syncServerCart(serverCart) {
    if (!serverCart || !Array.isArray(serverCart.items)) return;
    State.cart = serverCart.items.filter(isOwnCartItem).map(it => {
      if (it.product && !DB.getProduct(it.productId)) {
        DB.data.products.push(it.product);
      }
      return {
        itemId: it.id,
        id: it.productId,
        size: it.size || '',
        color: it.color || '',
        qty: Number(it.qty || 1),
        unitPrice: it.unitPrice
      };
    });
    persistState();
    if (State.currentRoute === 'cart') renderCartPage();
  }

  // What the cart lines add up to on screen. Left out when a line has no price
  // from the server yet, so the order isn't refused over our own guess.
  function shownSubtotal() {
    if (!State.cart.every(line => Number.isFinite(line.unitPrice))) return undefined;
    return Number(State.cart.reduce((sum, line) => sum + line.unitPrice * line.qty, 0).toFixed(2));
  }

  // Current prices for the cart and its coupon, e.g. after a sale ended.
  async function refreshCartPrices() {
    syncServerCart(await cartApiFetch('/api/cart'));
    await refreshCoupon();
    showCheckoutTotals();
  }

  // The discount was worked out for one cart total. Once the total changes the
  // server has to check the coupon again (percentage, minimum order).
  function couponOutdated() {
    const subtotal = shownSubtotal();
    return !!(State.appliedCoupon && subtotal && State.appliedCoupon.subtotal !== subtotal);
  }

  // The coupon box is on the cart page and at checkout.
  const COUPON_BOXES = [
    { input: '#cartCouponInput', button: '#applyCartCouponBtn', message: '#couponMessage' },
    { input: '#chkCouponInput', button: '#applyChkCouponBtn', message: '#chkCouponMessage' }
  ];

  let couponSeq = 0;
  let couponTimer = 0;
  async function refreshCoupon() {
    clearTimeout(couponTimer);
    couponTimer = 0;
    if (!couponOutdated()) return;
    const seq = ++couponSeq;
    const code = State.appliedCoupon.code;
    const subtotal = shownSubtotal();
    let next;
    try {
      next = await publicApiFetch('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, store: STORE_SLUG, subtotal })
      });
    } catch (err) {
      if (err.status !== 400 && err.status !== 404) return; // busy or offline: checked again at checkout
      toast(`Coupon ${code} removed: ${err.message}`);
    }
    if (seq !== couponSeq || !State.appliedCoupon) return;
    State.appliedCoupon = next ? { ...next, subtotal } : null;
    persistState();
    showCheckoutTotals();
  }

  function clearCouponInputs() {
    COUPON_BOXES.forEach(box => { if ($(box.input)) $(box.input).value = ''; });
  }

  async function applyCoupon(box) {
    const msg = $(box.message);
    const fail = text => {
      msg.textContent = text;
      msg.style.color = '#ef4444';
    };
    const code = ($(box.input).value || '').trim().toUpperCase();
    if (!code) return fail('Please enter a valid coupon code.');

    const subtotal = shownSubtotal() ?? State.cart.reduce((sum, line) => {
      const p = DB.getProduct(line.id);
      return sum + (line.unitPrice ?? (p ? p.price : 0)) * line.qty;
    }, 0);
    const button = $(box.button);
    button.disabled = true;
    try {
      const result = await publicApiFetch('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, store: STORE_SLUG, subtotal })
      });
      couponSeq++;
      State.appliedCoupon = { ...result, subtotal };
      persistState();
      clearCouponInputs();
      showCheckoutTotals();
    } catch (err) {
      fail(err.message || 'Invalid or expired promo code.');
    } finally {
      button.disabled = false;
    }
  }

  function removeCoupon() {
    couponSeq++;
    State.appliedCoupon = null;
    persistState();
    clearCouponInputs();
    showCheckoutTotals();
  }

  // Set while the saved wishlist has guest changes the account does not have yet.
  const GUEST_WISH_KEY = 'dm-wish-guest';

  // The signed-in customer's wishlist for this store, after adding what was
  // saved here as a guest (they may have signed in on another store).
  async function loadAccountWishlist(justSignedIn = false) {
    if (State.wishlist.length && (justSignedIn || localStorage.getItem(GUEST_WISH_KEY))) {
      await customerApiFetch('/api/wishlist/sync', {
        method: 'POST',
        body: JSON.stringify({ productIds: State.wishlist.map(String), store: STORE_SLUG })
      }, true);
    }
    localStorage.removeItem(GUEST_WISH_KEY);
    return customerApiFetch(`/api/wishlist?store=${encodeURIComponent(STORE_SLUG)}`, {}, true);
  }

  function getCustomerToken() {
    return localStorage.getItem(CUSTOMER_TOKEN_KEY);
  }

  function setCustomerSession(data) {
    localStorage.setItem(CUSTOMER_TOKEN_KEY, data.accessToken);
    localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user || null));
    if (data.refreshToken) localStorage.setItem(CUSTOMER_REFRESH_KEY, data.refreshToken);
    else localStorage.removeItem(CUSTOMER_REFRESH_KEY);
    State.user = data.user || State.user;
  }

  function clearCustomerSession() {
    const refreshToken = localStorage.getItem(CUSTOMER_REFRESH_KEY);
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_USER_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_KEY);
    if (refreshToken) {
      fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      }).catch(() => {});
    }
  }

  async function customerApiFetch(path, options = {}, requireAuth = false) {
    const token = getCustomerToken();
    if (requireAuth && !token) {
      const err = new Error('Please sign in to continue.');
      err.status = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }
    const res = await authFetch(path, options);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.status !== 'success') {
      const err = new Error((json && (json.message || json.error)) || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = json && json.code;
      err.details = json && json.details;
      throw err;
    }
    return json.data;
  }

  function getAdminToken() {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  }

  function isAdminTokenActive() {
    const token = getAdminToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof payload.exp === 'number') {
        return payload.exp * 1000 > Date.now();
      }
    } catch {
      /* non-JWT or malformed */
    }
    return true;
  }

  function syncAdminIndicators() {
    const isAdmin = isAdminTokenActive();
    $$('.badge-admin').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
      const prev = el.previousElementSibling;
      if (prev && prev.tagName === 'I' && el.closest('.announcement')) {
        prev.style.display = isAdmin ? '' : 'none';
      }
    });
  }

  async function publicApiFetch(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${API_BASE_URL}${path}`, Object.assign({}, options, { headers }));
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || json.status !== 'success') {
      const err = new Error((json && (json.message || json.error)) || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = json && json.code;
      err.details = json && json.details;
      throw err;
    }
    return json.data;
  }

  function extractWishlistIds(data) {
    if (!data) return [];
    const list = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : (Array.isArray(data.productIds) ? data.productIds : []));
    return list.map(item => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        if (item.product && !DB.getProduct(item.product.id)) {
          DB.data.products.push(item.product);
        }
        return item.productId || (item.product && item.product.id) || item.id || '';
      }
      return '';
    }).filter(Boolean);
  }

  function rerenderCurrentView() {
    try {
      const hash = window.location.hash || '#/';
      if (!hash.startsWith('#/admin')) handleRoute();
    } catch (err) {
      console.error('[storefront] render failed', err);
    }
  }

  function catalogStateHTML() {
    if (catalogStatus === 'ready') return '';
    if (catalogStatus === 'loading') {
      return '<div style="grid-column:1 / -1; text-align:center; padding:32px 0; color:#888;">Loading products...</div>';
    }
    return '<div style="grid-column:1 / -1; text-align:center; padding:32px 0; color:#888;">Couldn\'t load products.<br><button type="button" class="btn btn-red" data-retry-catalog style="margin-top:14px;">Retry</button></div>';
  }

  function retryCatalogLoad() {
    if (catalogStatus === 'loading') return;
    catalogStatus = 'loading';
    rerenderCurrentView();
    hydratePublicStorefront();
  }

  // The store's public data as last loaded, shown at once on the next visit
  // while a fresh copy loads. Checkout always uses the server's own prices.
  const CATALOG_CACHE_KEY = 'dm-catalog-cache';
  const CATALOG_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

  function applyPublicData(data) {
    if (Array.isArray(data.cats)) DB.data.categories = data.cats;
    if (Array.isArray(data.prods)) DB.data.products = data.prods.slice(); // cart sync may add to this list
    if (Array.isArray(data.flashSales)) DB.data.flashSales = data.flashSales;
    if (Array.isArray(data.deals)) {
      DB.data.deals = data.deals;
    }
    if (Array.isArray(data.banners)) DB.data.banners = data.banners;
    if (data.settings && typeof data.settings === 'object') {
      DB.data.settings = data.settings;
    }
    applySettings();
  }

  async function hydratePublicStorefront() {
    const q = `?store=${encodeURIComponent(STORE_SLUG)}`;
    const shown = {}; // what is on screen, as JSON per part
    const publicData = {};
    // Applies newly loaded parts; true when any of them differs from what is shown.
    const apply = parts => {
      let changed = false;
      for (const key of Object.keys(parts)) {
        if (parts[key] === null || parts[key] === undefined) continue;
        publicData[key] = parts[key];
        const json = JSON.stringify(parts[key]);
        if (shown[key] !== json) changed = true;
        shown[key] = json;
      }
      applyPublicData(parts);
      return changed;
    };

    const cached = readJSON(CATALOG_CACHE_KEY, null);
    if (cached && cached.data && Date.now() - cached.at < CATALOG_CACHE_MAX_AGE_MS &&
        Array.isArray(cached.data.cats) && Array.isArray(cached.data.prods)) {
      apply(cached.data);
      catalogStatus = 'ready';
      updateHeaderCounts();
      rerenderCurrentView();
    }

    // Everything is requested at once; none of these needs the catalog first.
    const secondary = Promise.all([
      cartApiFetch('/api/cart').catch(() => null),
      getCustomerToken() ? loadAccountWishlist().catch(() => null) : Promise.resolve(null),
      publicApiFetch(`/api/marketing/flash-sales${q}`).catch(() => null),
      publicApiFetch(`/api/marketing/deals${q}`).catch(() => null),
      publicApiFetch(`/api/settings${q}`).catch(() => null),
      publicApiFetch(`/api/marketing/banners${q}`).catch(() => null)
    ]);

    let attempt = 0;
    for (;;) {
      attempt += 1;
      try {
        const [cats, prods] = await Promise.all([
          publicApiFetch(`/api/categories${q}`),
          publicApiFetch(`/api/products${q}&limit=50`)
        ]);
        const changed = apply({ cats, prods });
        const wasReady = catalogStatus === 'ready';
        catalogStatus = 'ready';
        updateHeaderCounts();
        if (changed || !wasReady) rerenderCurrentView();
        break;
      } catch (err) {
        console.error(`[storefront] catalog load failed (attempt ${attempt}/${CATALOG_MAX_ATTEMPTS})`, err);
        const haveCatalog = catalogStatus === 'ready'; // the saved copy stays up
        if (attempt >= CATALOG_MAX_ATTEMPTS) {
          if (!haveCatalog) {
            catalogStatus = 'error';
            rerenderCurrentView();
          }
          break;
        }
        if (!haveCatalog) {
          catalogStatus = 'loading';
          rerenderCurrentView();
        }
        await new Promise(resolve => setTimeout(resolve, CATALOG_RETRY_DELAY_MS));
      }
    }

    try {
      const [serverCart, serverWish, flashSales, deals, settings, banners] = await secondary;
      const before = JSON.stringify([State.cart, State.wishlist]);
      let changed = apply({ flashSales, deals, settings, banners });
      if (serverCart) syncServerCart(serverCart);
      if (serverWish) {
        State.wishlist = extractWishlistIds(serverWish);
        persistState();
      }
      if (JSON.stringify([State.cart, State.wishlist]) !== before) changed = true;
      updateHeaderCounts();
      if (changed) rerenderCurrentView();
    } catch (err) {
      console.error('[storefront] secondary data load failed', err);
    }

    if (publicData.cats && publicData.prods) writeJSON(CATALOG_CACHE_KEY, { at: Date.now(), data: publicData });
  }

  // Saved values can be missing, "undefined" or broken; fall back instead of crashing.
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || raw === '' || raw === 'undefined') return fallback;
      const v = JSON.parse(raw);
      return v === undefined ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value === undefined ? null : value));
    } catch (_) {}
  }

  const GUEST_USER = { id: 0, name: 'Guest', email: '', phone: '' };

  // Application State
  const State = {
    cart: readJSON('dm-cart', []),
    wishlist: readJSON('dm-wish', []),
    appliedCoupon: readJSON('dm-coupon', null),
    user: (getCustomerToken() && readJSON(CUSTOMER_USER_KEY, null)) || GUEST_USER,
    adminUser: readJSON(ADMIN_USER_KEY, null),
    currentRoute: '',
    selectedDetailSize: null,
    selectedDetailColor: null,
    detailQty: 1,
    homeTab: 'top', // home product row: 'top' (picks) or 'new' (arrivals)
    shopCategory: 'All',
    shopSearch: '',
    shopSort: 'featured',
    shopMinPrice: 0,
    shopMaxPrice: Infinity,
    shopMinRating: 0,
    shopInStockOnly: false,
    activeChartRange: 'daily',
    authTab: 'login'
  };

  // Toast notification helper
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // Persistence
  function persistState() {
    writeJSON('dm-cart', State.cart);
    writeJSON('dm-wish', State.wishlist);
    writeJSON('dm-coupon', State.appliedCoupon);
    updateHeaderCounts();
  }

  const HEART_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.3 4.9 13.4C3.3 11.8 2.5 10.4 2.5 8.7a4.7 4.7 0 0 1 8.3-3l1.2 1.3 1.2-1.3a4.7 4.7 0 0 1 8.3 3c0 1.7-.8 3.1-2.4 4.7Z"/></svg>';

  // Fill the hearts of saved products, on every card and the product page.
  function paintHearts() {
    $$('.wish-toggle').forEach(btn => {
      const id = btn.getAttribute('data-wish-toggle') || (State.currentDetailProduct && State.currentDetailProduct.id);
      const saved = State.wishlist.some(w => String(w) === String(id));
      btn.classList.toggle('saved', saved);
      btn.setAttribute('aria-pressed', String(saved));
    });
  }

  function updateHeaderCounts() {
    paintHearts();
    // Count what the cart and wishlist pages show: they skip products that are
    // no longer in the store.
    const cartTotalCount = State.cart.reduce((sum, item) => sum + (DB.getProduct(item.id) ? Number(item.qty || 0) : 0), 0);
    const wishTotalCount = State.wishlist.filter(id => DB.getProduct(id)).length;
    const setBadge = (el, count) => {
      el.textContent = count > 99 ? '99+' : count;
      el.hidden = count === 0;
    };
    const cartCountEl = $('#cartCount');
    const drawerCartCountEl = $('#drawerCartCount');
    const wishCountEl = $('#wishCount');

    if (cartCountEl) setBadge(cartCountEl, cartTotalCount);
    if (drawerCartCountEl) drawerCartCountEl.textContent = `(${cartTotalCount})`;
    if (wishCountEl) setBadge(wishCountEl, wishTotalCount);
    if ($('#tabCartCount')) setBadge($('#tabCartCount'), cartTotalCount);
    if ($('#tabWishCount')) setBadge($('#tabWishCount'), wishTotalCount);
    updateAlertsDot();
  }

  // The bell's list: sales, deals and price drops that are on now.
  const ALERTS_SEEN_KEY = 'dm-alerts-seen';
  const isRunning = x => x && x.isActive !== false && (!x.endTime || new Date(x.endTime).getTime() > Date.now());
  function currentAlerts() {
    if (catalogStatus !== 'ready') return [];
    const list = (DB.data.flashSales || []).filter(isRunning).map(s => ({
      id: `sale-${s.id}`,
      title: s.name || 'Flash sale',
      text: `Up to ${s.discountPercent}% off while the sale lasts`
    }));
    const deals = (DB.data.deals || []).filter(d => isRunning(d) && (d.product || DB.getProduct(d.productId)));
    if (deals.length) list.push({
      id: `deals-${deals.map(d => d.id).join(',')}`,
      title: 'Limited-time deals',
      text: `${deals.length} product${deals.length === 1 ? '' : 's'} at a special price`
    });
    const lower = DB.getProducts().filter(p => (p.discount ?? 0) > 0);
    if (lower.length) list.push({
      id: `offers-${lower.map(p => p.id).sort().join(',')}`,
      title: "Today's best deals",
      text: `${lower.length} product${lower.length === 1 ? '' : 's'} at a lower price`
    });
    return list;
  }
  function updateAlertsDot() {
    const dot = $('#alertsDot');
    if (!dot) return;
    const seen = readJSON(ALERTS_SEEN_KEY, []);
    const unseen = currentAlerts().filter(a => !(Array.isArray(seen) && seen.includes(a.id))).length;
    dot.hidden = !unseen;
    $('#alertsBtn').setAttribute('aria-label', unseen ? `Notifications, ${unseen} new` : 'Notifications');
  }
  function showAlerts(open) {
    const box = $('#alertsList');
    if (!box || (!open && box.hidden)) return;
    if (open) {
      const list = currentAlerts();
      box.innerHTML = `<strong>Notifications</strong>${list.length ? '' : '<p>Nothing new right now.</p>'}${list.map(a => `
        <button type="button" data-select-cat="All"><b>${escHTML(a.title)}</b><small>${escHTML(a.text)}</small></button>`).join('')}
        <a href="#/track"><b>Track your order</b><small>See where your parcel is</small></a>`;
      if (list.length) writeJSON(ALERTS_SEEN_KEY, list.map(a => a.id));
      updateAlertsDot();
    }
    box.hidden = !open;
    $('#alertsBtn').setAttribute('aria-expanded', String(open));
  }
  function showMenu(open) {
    $('#mainNav')?.classList.toggle('open', open);
    $('#mobileMenu')?.setAttribute('aria-expanded', String(open));
  }

  // Drawers and Modal Controls
  function openOverlay() {
    $('#overlay').classList.add('show');
  }
  function closeAllModalsAndDrawers() {
    $('#overlay').classList.remove('show');
    $$('.drawer').forEach(d => d.classList.remove('open'));
    $$('.modal').forEach(m => m.classList.remove('show'));
  }

  function openDrawer(selector) {
    openOverlay();
    const el = $(selector);
    if (el) el.classList.add('open');
  }

  function openModal(selector) {
    openOverlay();
    const el = $(selector);
    if (el) el.classList.add('show');
  }

  // =========================================================================
  // ROUTING & VIEW CONTROLLER
  // =========================================================================
  function navigateTo(hash) {
    window.location.hash = hash;
  }

  function handleRoute() {
    const rawHash = window.location.hash.slice(1).trim();
    const path = rawHash.startsWith('/') ? rawHash.slice(1) : rawHash;
    State.currentRoute = path;
    showMenu(false);
    showAlerts(false);

    // Direct Auth routes
    if (path === 'login') {
      openAuthModal('login');
      return;
    }
    if (path === 'register') {
      openAuthModal('register');
      return;
    }
    if (path === 'forgot-password') {
      openAuthModal('forgot');
      return;
    }

    // Check if route is an Admin route
    if (path.startsWith('admin')) {
      window.location.replace('/admin');
      return;
    }

    // Otherwise Public Storefront mode
    switchToStoreMode();
    trackVisitorEvent(path);

    const parts = path.split('/');
    const mainView = parts[0] || '';
    const param = parts[1] || '';

    // Hide all views first
    $$('.page-view').forEach(v => v.classList.remove('active'));

    // Highlight main nav
    $$('.main-nav a').forEach(a => {
      const targetRoute = a.getAttribute('data-route') || '';
      a.classList.toggle('active', targetRoute === mainView);
    });
    const tab = { '': 'home', shop: 'categories', product: 'categories', checkout: 'cart' }[mainView] ?? mainView;
    $$('#tabBar [data-go]').forEach(b => {
      const on = b.getAttribute('data-go') === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (!mainView || mainView === 'home') {
      $('#viewHome').classList.add('active');
      renderHomePage();
    } else if (mainView === 'shop') {
      $('#viewShop').classList.add('active');
      renderShopPage();
    } else if (mainView === 'categories') {
      $('#viewCategories').classList.add('active');
      renderCategoriesPage();
    } else if (mainView === 'product') {
      $('#viewProductDetail').classList.add('active');
      renderProductDetailPage(param);
    } else if (mainView === 'wishlist') {
      $('#viewWishlist').classList.add('active');
      renderWishlistPage();
    } else if (mainView === 'cart') {
      $('#viewCart').classList.add('active');
      renderCartPage();
    } else if (mainView === 'checkout') {
      $('#viewCheckout').classList.add('active');
      renderCheckoutPage();
    } else if (mainView === 'order-confirmation') {
      $('#viewOrderConfirmation').classList.add('active');
      renderOrderConfirmationPage(param);
    } else if (mainView === 'track') {
      $('#viewTrackOrder').classList.add('active');
      renderTrackOrderPage(param);
    } else if (mainView === 'account') {
      $('#viewAccount').classList.add('active');
      renderAccountPage();
    } else if (mainView === 'about') {
      $('#viewAbout').classList.add('active');
    } else if (mainView === 'contact') {
      $('#viewContact').classList.add('active');
    } else if (mainView === 'faq') {
      $('#viewFAQ').classList.add('active');
    } else if (mainView === 'privacy') {
      $('#viewPrivacy').classList.add('active');
    } else if (mainView === 'terms') {
      $('#viewTerms').classList.add('active');
    } else if (mainView === 'returns') {
      $('#viewReturns').classList.add('active');
    } else if (mainView === 'shipping') {
      $('#viewShipping').classList.add('active');
    } else {
      $('#viewHome').classList.add('active');
      renderHomePage();
    }
  }

  function switchToStoreMode() {
    $('#storeRoot').style.display = 'block';
    syncAdminIndicators();
  }

  // =========================================================================
  // PUBLIC STOREFRONT RENDERING
  // =========================================================================

  // Contact details and delivery terms come from the store's settings (admin).
  function applySettings() {
    const settings = DB.getSettings();
    $$('[data-setting]').forEach(el => {
      const value = settings[el.dataset.setting];
      el.textContent = value || '';
      (el.closest('[data-setting-card]') || el).hidden = !value;
    });
    const freeFrom = Number(settings.freeShippingThreshold) || 0;
    $$('[data-free-ship]').forEach(el => {
      el.textContent = freeFrom > 0 ? el.dataset.freeShip.replace('{amount}', money(freeFrom)) : el.dataset.noFreeShip || '';
      el.hidden = !el.textContent;
    });
    const fee = Number(settings.standardShippingFee) || 0;
    $$('[data-ship-fee]').forEach(el => {
      el.textContent = fee > 0
        ? `${money(fee)}${freeFrom > 0 ? ` for orders below ${money(freeFrom)}` : ' per order'}.`
        : 'Based on your pincode, and shown at checkout before you pay.';
    });
    const tax = Number(settings.taxPercentage) || 0;
    $$('[data-tax]').forEach(el => { el.textContent = tax > 0 ? `Tax (${tax}% GST)` : 'Tax'; });
  }

  // Category tiles on the home page: the store's own categories.
  function renderHomeCategories() {
    const row = $('#homeCategories');
    if (!row) return;
    const cats = DB.getCategories();
    (row.closest('section')).hidden = catalogStatus === 'ready' && !cats.length;
    const icon = name => {
      const known = ['helmet', 'jacket', 'boot', 'glove'].find(w => name.toLowerCase().includes(w));
      return known ? `${known}s` : 'accessories';
    };
    row.style.setProperty('--cats', Math.min(cats.length + 1, 6)); // with "All"
    const all = '<button class="category" data-category="All"><span class="dm-cat-icon"><img src="/moto/assets/cat-all.svg" width="48" height="47" alt=""></span><b>All</b></button>';
    row.innerHTML = (cats.length ? all : '') + cats.map(c => `
      <button class="category" data-category="${escHTML(c.id)}"><span class="dm-cat-icon"><img src="/moto/assets/cat-${icon(c.name)}.svg" width="48" height="47" alt=""></span><b>${escHTML(c.name)}</b></button>`).join('');
  }

  function categoryName(id) {
    const c = DB.getCategories().find(x => x.id === id);
    return c ? c.name : 'this category';
  }

  // Where a banner's button goes. Links to this store's own page with a
  // category open that category here instead of reloading the page.
  function bannerLink(banner) {
    const url = banner.ctaUrl || '';
    const wanted = (/[?&]category=([^&#]+)/.exec(url) || [])[1];
    if (wanted) {
      const word = decodeURIComponent(wanted).toLowerCase().replace(/s$/, '');
      const c = DB.getCategories().find(x => x.id === wanted || `${x.slug} ${x.name}`.toLowerCase().includes(word));
      if (c) return `href="#/shop" data-select-cat="${escHTML(c.id)}"`;
    }
    return `href="${escHTML(!url || url.startsWith('/dream-moto-store') ? '#/shop' : url)}"`;
  }

  function showRating(rating, count) {
    const n = Number(count) || 0;
    const value = n ? Math.max(0, Math.min(5, Number(rating) || 0)) : 0;
    const stars = '★'.repeat(Math.round(value)) + '☆'.repeat(5 - Math.round(value));
    const reviews = `${n} review${n === 1 ? '' : 's'}`;
    $('#detailStars').textContent = stars;
    $('#detailRatingText').textContent = n ? `${value.toFixed(1)} (${reviews})` : 'No reviews yet';
    $('#detailBigScore').textContent = n ? value.toFixed(1) : '–';
    $('#detailBigStars').textContent = stars;
    $('#detailTotalReviewsText').textContent = n ? `Based on ${reviews}` : 'No reviews yet';
  }

  // Average and star breakdown worked out from the product's reviews.
  function showReviewSummary(reviews) {
    const ratings = reviews.map(r => Math.round(Number(r.rating) || 0));
    const n = ratings.length;
    showRating(n ? ratings.reduce((a, b) => a + b, 0) / n : 0, n);
    $$('.score-breakdown .score-row').forEach((row, i) => {
      const pct = n ? Math.round((ratings.filter(r => r === 5 - i).length / n) * 100) : 0;
      row.querySelector('.score-fill').style.width = `${pct}%`;
      row.lastElementChild.textContent = `${pct}%`;
    });
  }

  // "Pack of 2, Black" for a cart line; older carts hold filler words to skip.
  function lineOptions(line) {
    return [line.size, line.color]
      .filter(v => v && !['Standard', 'Default', 'One Size'].includes(v))
      .map(escHTML)
      .join(', ');
  }

  // Fills empty checkout fields from the signed-in customer's account.
  async function prefillCheckout() {
    if (!getCustomerToken()) return;
    const fill = (sel, value) => {
      const el = $(sel);
      if (el && !el.value && value) el.value = value;
    };
    try {
      const addrs = await customerApiFetch('/api/account/addresses', {}, true);
      DB.data.addresses = Array.isArray(addrs) ? addrs : [];
    } catch {
      /* the customer can type the address */
    }
    // One address as a whole: never mix a saved one with what was typed.
    const typed = ['#chkAddress', '#chkCity', '#chkState', '#chkPincode'].some(sel => $(sel) && $(sel).value);
    const a = typed ? null : DB.data.addresses.find(x => x.isDefault);
    if (a) {
      fill('#chkName', a.name);
      fill('#chkPhone', a.phone);
      fill('#chkAddress', [a.line1, a.line2].filter(Boolean).join(', '));
      fill('#chkCity', a.city);
      fill('#chkState', a.state);
      fill('#chkPincode', a.postalCode || a.pincode);
      checkCheckoutPincode();
      refreshShippingQuote();
    }
    fill('#chkName', State.user.name);
    fill('#chkEmail', State.user.email);
    fill('#chkPhone', State.user.phone);
  }

  function showAccountName() {
    const name = (State.user && State.user.name) || 'Guest';
    $('#accGreetName').textContent = name;
    $('#accGreetEmail').textContent = (State.user && State.user.email) || '';
    $('#accInitials').textContent = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  }

  // 1. Home Page Rendering
  function renderHomePage() {
    renderHeroBanners();
    renderHomeCategories();
    renderHomeFeatured();
    renderHomeFlashSale();
    renderHomeTestimonials();
  }


  // Hero: the designed slide first, then any banners set in the admin.
  function renderHeroBanners() {
    const slides = $('#dmHeroSlides');
    if (!slides) return;
    $$('.dm-hero-slide[data-banner]', slides).forEach(s => s.remove());
    const banners = (DB.data.banners || []).filter(b => b && b.desktopImage);
    banners.forEach(b => {
      slides.insertAdjacentHTML('beforeend', `
        <div class="dm-hero-slide" data-banner="${escHTML(b.id)}" style="background-image:url('${escHTML(b.desktopImage)}')">
          <div class="dm-hero-glow"></div>
          <div class="dm-wrap dm-hero-content">
            <h1>${escHTML(b.title)}</h1>
            ${b.subtitle ? `<p class="dm-hero-sub">${escHTML(b.subtitle)}</p>` : ''}
            <a class="dm-btn-red" ${bannerLink(b)}>${escHTML(b.ctaText || 'Shop now')} <img src="/moto/assets/icon-arrow-white.svg" width="24" height="24" alt=""></a>
          </div>
        </div>`);
    });
    const all = $$('.dm-hero-slide', slides);
    State.heroSlide = Math.min(State.heroSlide || 0, all.length - 1);
    all.forEach((s, i) => s.classList.toggle('active', i === State.heroSlide));
    const hero = slides.closest('.dm-hero');
    if (hero) hero.classList.toggle('dm-single', all.length < 2);
  }

  function stepHero(dir) {
    const all = $$('#dmHeroSlides .dm-hero-slide');
    if (all.length < 2) return;
    State.heroSlide = ((State.heroSlide || 0) + dir + all.length) % all.length;
    all.forEach((s, i) => s.classList.toggle('active', i === State.heroSlide));
  }

  // "Our beloved products" card (Figma), wired with the same data attributes as the shop cards.
  function createBelovedCardHTML(p) {
    const old = p.oldPrice ?? p.old;
    const isSaved = State.wishlist.includes(p.id);
    return `
      <article class="dm-card">
        <div class="dm-card-img" data-view-product="${p.id}">
          <img src="${p.image}" alt="${escHTML(p.name)}" loading="lazy">
          <button class="wish-toggle ${isSaved ? 'saved' : ''}" data-wish-toggle="${p.id}" aria-pressed="${isSaved}" aria-label="Toggle wishlist for ${escHTML(p.name)}">
            ${HEART_SVG}
          </button>
        </div>
        <div class="dm-card-body">
          <span class="dm-card-cat">${escHTML(getProductCatName(p))}</span>
          <h3 data-view-product="${p.id}" title="${escHTML(p.name)}">${escHTML(p.name)}</h3>
          <div class="dm-card-price">
            <span class="dm-price">${money(p.price)}</span>
            ${old && old > p.price ? `<s class="dm-old">${money(old)}</s>` : ''}
            ${(p.discount ?? 0) > 0 ? `<span class="dm-off">${p.discount}% OFF</span>` : ''}
          </div>
          ${cardButtonHTML(p, 'dm-card-cart')}
        </div>
      </article>
    `;
  }

  function renderHomeFeatured() {
    const grid = $('#featuredProductGrid');
    if (!grid) return;
    const pendingHTML = catalogStateHTML();
    if (pendingHTML) {
      grid.innerHTML = pendingHTML;
      return;
    }
    // Products marked in the admin. Unmarked stores show the whole list as picks and no arrivals tab.
    const every = DB.getProducts();
    const arrivals = every.filter(p => p.isNewArrival);
    if (!arrivals.length) State.homeTab = 'top';
    const picks = every.filter(p => p.isFeatured || p.isBestseller);
    $$('[data-home-tab]').forEach(b => {
      const key = b.getAttribute('data-home-tab');
      b.setAttribute('aria-pressed', String(key === State.homeTab));
      if (key === 'new') b.hidden = !arrivals.length;
    });
    const list = (State.homeTab === 'new' ? arrivals : picks.length ? picks : every).slice(0, 8);
    grid.innerHTML = list.length
      ? list.map(p => createBelovedCardHTML(p)).join('')
      : '<p class="dm-empty">New gear is on its way. Check back soon.</p>';
    grid.onscroll = updateBelovedNav;
    // Start with the third card centred, as in the design, when there are enough cards.
    requestAnimationFrame(() => {
      const cards = grid.querySelectorAll('.dm-card');
      const target = cards[Math.min(2, cards.length - 1)];
      if (target && cards.length > 3 && window.innerWidth > 1050) {
        grid.scrollLeft = target.offsetLeft - (grid.clientWidth - target.offsetWidth) / 2;
      }
      updateBelovedNav();
    });
  }

  function stepBeloved(dir) {
    const grid = $('#featuredProductGrid');
    const card = grid && grid.querySelector('.dm-card');
    if (!card) return;
    grid.scrollBy({ left: dir * (card.offsetWidth + 16), behavior: 'smooth' });
  }

  function updateBelovedNav() {
    const grid = $('#featuredProductGrid');
    if (!grid) return;
    const max = grid.scrollWidth - grid.clientWidth - 2;
    const prev = $('[data-beloved-step="-1"]');
    const next = $('[data-beloved-step="1"]');
    if (prev) prev.disabled = grid.scrollLeft <= 2;
    if (next) next.disabled = grid.scrollLeft >= max;
  }

  function renderHomeFlashSale() {
    const container = $('#homeFlashSaleBanner');
    if (!container) return;
    const running = x => x && x.isActive !== false && (!x.endTime || new Date(x.endTime).getTime() > Date.now());
    const sale = DB.data.flashSales.find(running);
    const deals = DB.data.deals.filter(d => running(d) && (d.product || DB.getProduct(d.productId)));
    container.dataset.ends = sale && sale.endTime ? new Date(sale.endTime).getTime() : '';

    if (!sale && !deals.length) {
      container.innerHTML = '';
      return;
    }

    let flashHtml = '';
    if (sale) {
      const endMs = sale.endTime ? new Date(sale.endTime).getTime() : 0;
      const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const secs = String(diffSec % 60).padStart(2, '0');
      flashHtml = `
      <div style="background:linear-gradient(135deg, #240c0f, #121212); border:1px solid #451216; padding:30px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px;">
        <div>
          <span style="background:var(--red); color:#fff; font-size:10px; font-weight:800; padding:4px 8px; letter-spacing:1.5px;">⚡ LIMITED TIME FLASH DROP</span>
          <h3 style="font:800 36px var(--display); margin:10px 0 6px;">${sale.name || 'Flash sale'}</h3>
          <p style="color:#aaa; font-size:13px; margin:0;">Save up to <strong style="color:#fff;">${sale.discountPercent}% OFF</strong> on selected products.</p>
        </div>
        <div style="display:flex; align-items:center; gap:20px;">
          <div style="display:${sale.endTime ? 'flex' : 'none'}; gap:10px; font-family:var(--display); text-align:center;">
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerHours">${hrs}</b><br><small style="font-size:9px; color:#888;">HOURS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerMins">${mins}</b><br><small style="font-size:9px; color:#888;">MINS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:var(--red);" id="timerSecs">${secs}</b><br><small style="font-size:9px; color:#888;">SECS</small></div>
          </div>
          <a href="#/shop" class="btn btn-red">Grab deal <i class="dm-arrow" aria-hidden="true"></i></a>
        </div>
      </div>
      `;
    }

    let dealsHtml = '';
    if (deals.length) {
      dealsHtml = `
        <div style="margin-top:20px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <span style="font-size:11px; font-weight:800; letter-spacing:1.5px; color:var(--red);">⚡ LIMITED-TIME PRODUCT DEALS</span>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:14px;">
            ${deals.slice(0, 4).map(d => {
              const p = d.product || DB.getProduct(d.productId);
              const title = escHTML(p.name);
              const img = p && Array.isArray(p.images) && p.images[0] ? p.images[0] : (p?.image || '');
              // The product's own price already has every running offer applied.
              const live = DB.getProduct(d.productId);
              const price = live ? Math.min(live.price, d.dealPrice) : d.dealPrice;
              const pct = d.originalPrice > price ? Math.round((1 - price / d.originalPrice) * 100) : 0;
              return `
                <a href="#/product/${d.productId}" style="background:#141414; border:1px solid #2a2a2a; padding:14px; display:flex; flex-direction:column; gap:8px; text-decoration:none; color:inherit;">
                  ${img ? `<img src="${img}" alt="${title}" style="width:100%; height:130px; object-fit:cover;">` : ''}
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="background:var(--red); color:#fff; font-size:9px; font-weight:800; padding:2px 6px;">${pct > 0 ? `${pct}% OFF` : 'HOT DEAL'}</span>
                    ${d.endTime ? `<small style="color:#888; font-size:10px;">Ends ${new Date(d.endTime).toLocaleDateString('en-IN')}</small>` : ''}
                  </div>
                  <b style="font-size:13px; color:#fff;">${title}</b>
                  <div style="display:flex; align-items:baseline; gap:8px;">
                    <b style="font-size:16px; color:#4ade80;">${money(price)}</b>
                    ${pct > 0 ? `<span style="font-size:12px; color:#777; text-decoration:line-through;">${money(d.originalPrice)}</span>` : ''}
                  </div>
                </a>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    container.innerHTML = flashHtml + dealsHtml;
  }

  async function renderHomeTestimonials() {
    const container = $('#homeTestimonials');
    if (!container) return;
    let list = [];
    try {
      const data = await publicApiFetch(`/api/reviews/featured?store=${encodeURIComponent(STORE_SLUG)}&limit=6`);
      const items = Array.isArray(data) ? data : (Array.isArray(data?.reviews) ? data.reviews : []);
      if (items.length) {
        list = items.map(r => ({
          rating: Math.max(1, Math.min(5, Number(r.rating) || 5)),
          text: r.comment || r.title || '',
          author: r.authorName || r.user?.name || r.customer?.name || r.customerName || 'Customer',
          role: r.product?.name || '',
          city: r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '',
          avatar: ''
        }));
      }
    } catch {
      /* the section stays hidden */
    }
    list = list.filter(t => t.text);
    container.closest('section').hidden = !list.length;
    container.innerHTML = list.map(t => {
      const rating = t.rating || 5;
      const initials = (t.author || 'R').slice(0, 1).toUpperCase();
      return `
      <div style="background:#141414; border:1px solid #282828; padding:24px; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="stars" style="margin-bottom:12px;">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
          <p style="color:#ccc; font-size:13px; line-height:1.7; font-style:italic; margin:0 0 20px;">"${escHTML(t.text)}"</p>
        </div>
        <div style="display:flex; align-items:center; gap:12px; border-top:1px solid #222; padding-top:14px;">
          ${t.avatar
            ? `<img src="${t.avatar}" style="width:42px; height:42px; border-radius:50%; object-fit:cover;" alt="${t.author}">`
            : `<div style="width:42px; height:42px; border-radius:50%; background:#e53935; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800;">${initials}</div>`}
          <div>
            <b style="font-size:13px; display:block;">${escHTML(t.author)}</b>
            <span style="font-size:11px; color:#888;">${escHTML([t.role, t.city].filter(Boolean).join(' • '))}</span>
          </div>
        </div>
      </div>
    `;
    }).join('');
  }

  const getProductCatId = p => (p && (p.categoryId || (p.category && p.category.id) || p.category)) || '';
  const getProductCatName = p => (p && ((p.category && p.category.name) || (typeof p.category === 'string' ? p.category : ''))) || 'Catalog';

  // 2. Shop Page Rendering
  function renderShopPage() {
    renderShopCategoryFilterList();
    applyShopFiltersAndRender();
  }

  function renderShopCategoryFilterList() {
    const container = $('#shopCategoryFilterList');
    if (!container) return;
    const cats = DB.getCategories();
    container.innerHTML = `
      <label>
        <input type="radio" name="shopCategory" value="All" ${State.shopCategory === 'All' ? 'checked' : ''}>
        All Categories (${DB.getProducts().length})
      </label>
      ${cats.map(c => `
        <label>
          <input type="radio" name="shopCategory" value="${c.id}" ${State.shopCategory === c.id ? 'checked' : ''}>
          ${c.name} (${c.productCount ?? DB.getProducts().filter(p => getProductCatId(p) === c.id).length})
        </label>
      `).join('')}
    `;

    // Listen to changes
    $$('input[name="shopCategory"]', container).forEach(radio => {
      radio.onchange = () => {
        State.shopCategory = radio.value;
        applyShopFiltersAndRender();
      };
    });
  }

  function applyShopFiltersAndRender() {
    const grid = $('#shopProductGrid');
    const summary = $('#shopResultsSummary');
    const chips = $('#activeFilterChips');
    if (!grid) return;

    const pendingHTML = catalogStateHTML();
    if (pendingHTML) {
      grid.innerHTML = pendingHTML;
      if (summary) summary.textContent = '';
      if (chips) chips.innerHTML = '';
      return;
    }

    let list = DB.getProducts().filter(p => {
      // Category filter
      if (State.shopCategory !== 'All' && getProductCatId(p) !== State.shopCategory) return false;
      // Search filter
      if (State.shopSearch) {
        const q = State.shopSearch.toLowerCase();
        const text = `${p.name} ${getProductCatName(p)} ${p.description || ''} ${p.sku || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      // Price range
      if (p.price < State.shopMinPrice || p.price > State.shopMaxPrice) return false;
      // Rating filter
      if (State.shopMinRating > 0 && p.rating < State.shopMinRating) return false;
      // Stock filter
      if (State.shopInStockOnly && p.stock <= 0) return false;

      return true;
    });

    // Sort list
    if (State.shopSort === 'low') list.sort((a, b) => a.price - b.price);
    else if (State.shopSort === 'high') list.sort((a, b) => b.price - a.price);
    else if (State.shopSort === 'rating') list.sort((a, b) => b.rating - a.rating);
    else if (State.shopSort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));

    // Summary text
    if (summary) {
      summary.textContent = `Showing ${list.length} product${list.length === 1 ? '' : 's'}${State.shopCategory !== 'All' ? ` in ${escHTML(categoryName(State.shopCategory))}` : ''}${State.shopSearch ? ` for "${State.shopSearch}"` : ''}`;
    }

    // Active chips
    if (chips) {
      const activeChips = [];
      if (State.shopCategory !== 'All') {
        activeChips.push(`<span class="filter-pill">Category: ${escHTML(categoryName(State.shopCategory))} <button data-clear-cat>✕</button></span>`);
      }
      if (State.shopSearch) {
        activeChips.push(`<span class="filter-pill">Search: "${State.shopSearch}" <button data-clear-search>✕</button></span>`);
      }
      if (State.shopMinPrice > 0 || State.shopMaxPrice < Infinity) {
        activeChips.push(`<span class="filter-pill">Price: ${State.shopMaxPrice === Infinity ? `from ₹${State.shopMinPrice}` : `₹${State.shopMinPrice} - ₹${State.shopMaxPrice}`} <button data-clear-price>✕</button></span>`);
      }
      if (State.shopMinRating > 0) {
        activeChips.push(`<span class="filter-pill">Rating: ${State.shopMinRating}★+ <button data-clear-rating>✕</button></span>`);
      }
      if (State.shopInStockOnly) {
        activeChips.push(`<span class="filter-pill">In Stock Only <button data-clear-instock>✕</button></span>`);
      }
      chips.innerHTML = activeChips.join('');
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1;" class="empty-state">
          <h3>No riding gear matches your criteria</h3>
          <p>Try resetting your price filters, selecting another category, or clearing your search.</p>
          <button class="btn btn-red" id="resetEmptyFiltersBtn" style="margin-top:14px;">Reset all filters <i class="dm-arrow" aria-hidden="true"></i></button>
        </div>
      `;
    } else {
      grid.innerHTML = list.map(p => createProductCardHTML(p)).join('');
    }
  }

  // 3. Categories Page Rendering
  function renderCategoriesPage() {
    const grid = $('#categoriesGrid');
    if (!grid) return;
    const pendingHTML = catalogStateHTML();
    if (pendingHTML) {
      grid.innerHTML = pendingHTML;
      return;
    }
    const cats = DB.getCategories();

    grid.innerHTML = cats.map(c => {
      const prods = DB.getProducts().filter(p => getProductCatId(p) === c.id);
      const count = c.productCount ?? prods.length;
      return `
        <div style="background:#141414; border:1px solid #282828; overflow:hidden; display:flex; flex-direction:column; justify-content:space-between; transition:0.2s;" class="product-card">
          <div style="height:200px; position:relative; overflow:hidden;">
            ${c.image ? `<img src="${c.image}" style="width:100%; height:100%; object-fit:cover;" alt="${c.name}">` : ''}
            <span style="position:absolute; top:12px; left:12px; background:#090909dd; border:1px solid #444; padding:4px 8px; font-size:10px; font-weight:800;">${count} PRODUCTS</span>
          </div>
          <div style="padding:22px;">
            <div style="font-size:28px; margin-bottom:8px;">${c.icon || ''}</div>
            <h3 style="font:800 28px var(--display); margin:0 0 8px;">${c.name}</h3>
            <p style="color:#aaa; font-size:12px; line-height:1.6; margin:0 0 20px;">${c.description || ''}</p>
            <a href="#/shop" class="btn btn-red" style="width:100%;" data-select-cat="${c.id}">Explore ${c.name} <i class="dm-arrow" aria-hidden="true"></i></a>
          </div>
        </div>
      `;
    }).join('');
  }

  // 4. Product Details Page Rendering
  async function renderProductDetailPage(id) {
    let product = DB.getProduct(id) || DB.getProducts().find(p => p.slug === id);
    if (!product && id) {
      try {
        product = await publicApiFetch(`/api/products/${encodeURIComponent(id)}?store=${encodeURIComponent(STORE_SLUG)}`);
        if (product && !DB.getProducts().some(p => p.id === product.id)) {
          DB.data.products.push(product);
        }
      } catch (err) {
        if ((State.currentRoute || '').startsWith('product')) {
          toast(err.status === 404 ? 'This product is no longer available.' : 'This product could not be loaded. Please try again.');
          navigateTo('#/shop');
        }
        return;
      }
    }
    if (!product) return;

    const categoryName = (product.category && product.category.name) || product.category || 'Catalog';

    // Reset local selection
    // Fresh data re-renders the open page; that must not undo the shopper's choice.
    const keepSelection = !!State.currentDetailProduct && State.currentDetailProduct.id === product.id &&
      !!findDetailVariant(product, State.selectedDetailSize, State.selectedDetailColor);
    State.currentDetailProduct = product;
    const detailOpts = detailOptions(product);
    if (!keepSelection) {
      const firstVariant = defaultDetailVariant(product, detailOpts);
      State.selectedDetailSize = (firstVariant && firstVariant.size) || detailOpts.sizes[0] || 'One Size';
      State.selectedDetailColor = (firstVariant && firstVariant.color) || detailOpts.colors[0] || 'Default';
    }
    State.detailQty = 1;

    // Breadcrumbs
    $('#detailBreadcrumbs').innerHTML = `
      <a href="#/">Home</a> <span>/</span> <a href="#/shop">Shop</a> <span>/</span> <a href="#/shop" data-select-cat="${product.categoryId || categoryName}">${categoryName}</a> <span>/</span> <span style="color:#fff;">${product.name}</span>
    `;

    // Gallery
    $('#detailMainImg').src = product.image;
    $('#detailMainImg').alt = product.name;
    $('#detailTag').textContent = product.tag || '';
    $('#detailTag').hidden = !product.tag;

    const thumbs = $('#detailThumbnails');
    const gallery = Array.from(
      new Set([product.image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter(Boolean))
    ).slice(0, 4);
    thumbs.innerHTML = gallery.map((img, i) => `
      <button class="thumb-btn ${i === 0 ? 'active' : ''}" data-thumb-src="${img}">
        <img src="${img}" alt="Thumbnail ${i}">
      </button>
    `).join('');

    // Meta & Title
    $('#detailCategory').textContent = String(categoryName).toUpperCase();
    $('#detailSku').textContent = product.sku ? `SKU: ${product.sku}` : '';
    $('#detailName').textContent = product.name;
    showRating(product.rating, product.ratingCount);

    // Stock Badge
    updateDetailStockBadge(product);

    $('#detailDesc').textContent = product.description || '';
    updateDetailStockBadge(product);

    // Size and color chips
    renderDetailChips(product);

    // Quantity
    $('#detailQtyVal').textContent = '1';

    // Wishlist state on detail
    const wishBtn = $('#detailWishBtn');
    const isSaved = State.wishlist.includes(product.id);
    wishBtn.innerHTML = HEART_SVG;
    wishBtn.classList.toggle('saved', isSaved);

    // Specs Table
    const specsTable = $('#detailSpecsTable');
    const specs = Object.entries(product.specs || {});
    specsTable.parentElement.hidden = !specs.length;
    specsTable.innerHTML = specs.map(([k, v]) => `
        <tr><td>${escHTML(k)}</td><td>${escHTML(v)}</td></tr>
      `).join('');

    // Reviews List
    renderProductReviews(product.id);

    // Related Products
    const relatedGrid = $('#detailRelatedGrid');
    const related = DB.getProducts().filter(p => p.id !== product.id && getProductCatId(p) === getProductCatId(product)).slice(0, 4);
    relatedGrid.innerHTML = related.map(p => createProductCardHTML(p)).join('');
  }

  async function renderProductReviews(productId) {
    const listEl = $('#detailReviewsList');
    if (!listEl) return;

    let reviews = [];
    try {
      const data = await publicApiFetch(`/api/products/${encodeURIComponent(productId)}/reviews`);
      reviews = Array.isArray(data) ? data : (Array.isArray(data?.reviews) ? data.reviews : []);
    } catch {
      listEl.innerHTML = '<p style="color:#888;">Reviews could not be loaded. Please try again later.</p>';
      return;
    }
    // Another product may have been opened meanwhile.
    if (State.currentDetailProduct && State.currentDetailProduct.id !== productId) return;
    showReviewSummary(reviews);

    if (!reviews.length) {
      listEl.innerHTML = `
        <div style="background:#141414; border:1px solid #282828; padding:30px; text-align:center; color:#888;">
          <p>No customer reviews yet for this product.</p>
          <small>Be the first to review this gear after your test ride!</small>
        </div>
      `;
      return;
    }

    listEl.innerHTML = reviews.map(r => {
      const reviewer = r.authorName || r.user?.name || r.customer?.name || r.customerName || r.author || 'Customer';
      const dateStr = r.date || (r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
      const rating = Math.max(1, Math.min(5, Number(r.rating) || 5));
      return `
      <div class="review-card">
        <div class="review-card-head">
          <div>
            <span class="reviewer-name">${escHTML(reviewer)}</span>
          </div>
          <span class="review-date">${dateStr}</span>
        </div>
        <div class="stars" style="font-size:12px; margin-bottom:6px;">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
        <h4 class="review-title">${escHTML(r.title)}</h4>
        <p class="review-desc">${escHTML(r.comment)}</p>
      </div>
    `;
    }).join('');
  }

  // 5. Wishlist Page Rendering
  function renderWishlistPage() {
    const grid = $('#fullWishlistGrid');
    if (!grid) return;
    const items = State.wishlist.map(id => DB.getProduct(id)).filter(Boolean);

    if (!items.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1;" class="empty-state">
          <h3>Your wishlist is empty</h3>
          <p>Tap the heart icon on any helmet, jacket or accessory to keep it handy for your next ride.</p>
          <a href="#/shop" class="btn btn-red" style="margin-top:14px;">Explore gear <i class="dm-arrow" aria-hidden="true"></i></a>
        </div>
      `;
      return;
    }

    grid.innerHTML = items.map(p => createProductCardHTML(p)).join('');
  }

  // 6. Cart Page & Drawers Rendering
  function renderCartPage() {
    const container = $('#fullCartLines');
    if (!container) return;

    if (!State.cart.length) {
      container.innerHTML = `
        <div class="empty-state" style="background:#141414; border:1px solid var(--line); padding:60px 20px;">
          <h3>Your cart is empty</h3>
          <p>Add helmets, jackets and riding essentials to get started.</p>
          <a href="#/shop" class="btn btn-red" style="margin-top:15px;">Shop collection <i class="dm-arrow" aria-hidden="true"></i></a>
        </div>
      `;
      updateCartSummaryDisplays(0, 0, 0, 0);
      return;
    }

    container.innerHTML = State.cart.map(line => {
      const p = DB.getProduct(line.id);
      if (!p) return '';
      return `
        <div class="cart-line" style="background:#141414; border:1px solid var(--line); padding:20px; margin-bottom:12px;">
          <img src="${p.image}" alt="${p.name}">
          <div>
            <span style="font-size:10px; color:#888; text-transform:uppercase;">${escHTML(getProductCatName(p))}</span>
            <h4 style="font-size:14px; margin:4px 0;">${p.name}</h4>
            <p style="font-size:13px; font-weight:800; margin:4px 0 12px;">${money(line.unitPrice ?? p.price)} <span style="font-size:11px; color:#777; font-weight:normal;">${lineOptions(line)}</span></p>
            <div class="qty">
              <button data-cart-delta="-1" data-cart-id="${line.id}" data-cart-size="${line.size}">−</button>
              <span>${line.qty}</span>
              <button data-cart-delta="1" data-cart-id="${line.id}" data-cart-size="${line.size}">+</button>
            </div>
          </div>
          <button class="remove-line" data-cart-remove="${line.id}" data-cart-size="${line.size}" title="Remove item">✕</button>
        </div>
      `;
    }).join('');

    calculateAndUpdateCart();
  }

  function calculateAndUpdateCart() {
    const subtotal = State.cart.reduce((sum, line) => {
      const p = DB.getProduct(line.id);
      return sum + (p ? (line.unitPrice ?? p.price) * line.qty : 0);
    }, 0);

    const settings = DB.getSettings();
    let discount = 0;
    if (State.appliedCoupon) {
      const c = State.appliedCoupon;
      if (typeof c.discount === 'number') {
        discount = Math.min(c.discount, subtotal);
      } else if (String(c.type || '').toUpperCase() === 'PERCENTAGE') {
        discount = Math.min((subtotal * c.value) / 100, c.maxDiscount || Infinity);
      } else {
        discount = Math.min(c.value || 0, subtotal);
      }
    }

    // A free-shipping amount of 0 means delivery is never free.
    const freeFrom = Number(settings.freeShippingThreshold) || 0;
    // A fixed delivery fee of 0 means the courier's price, known only once a pincode is entered (null).
    const fixedFee = Number(settings.standardShippingFee) || 0;
    const shipping = subtotal === 0 || (freeFrom > 0 && subtotal >= freeFrom) ? 0 : (fixedFee > 0 ? fixedFee : null);
    const grandTotal = Math.max(0, subtotal - discount + (shipping || 0));

    updateCartSummaryDisplays(subtotal, discount, shipping, grandTotal);
    showCouponStatus(discount);
    if (couponOutdated() && !couponTimer) couponTimer = setTimeout(refreshCoupon, 400);
    return { subtotal, discount, shipping, grandTotal };
  }

  // "CODE applied  Remove" under the coupon box, on every visit to the cart.
  function showCouponStatus(discount) {
    COUPON_BOXES.forEach(box => {
      const msg = $(box.message);
      if (!msg) return;
      if (!State.appliedCoupon) {
        if (msg.querySelector('button')) msg.textContent = '';
        return;
      }
      msg.style.color = '#4ade80';
      msg.innerHTML = `Coupon ${escHTML(State.appliedCoupon.code)} applied! (-${money(discount)}) <button type="button" style="background:none; border:0; padding:0 0 0 6px; color:inherit; font:inherit; text-decoration:underline; cursor:pointer;">Remove</button>`;
      msg.querySelector('button').onclick = removeCoupon;
    });
  }

  function updateCartSummaryDisplays(subtotal, discount, shipping, grandTotal) {
    if ($('#cartSubtotal')) $('#cartSubtotal').textContent = money(subtotal);
    if ($('#cartDiscount')) $('#cartDiscount').textContent = `- ${money(discount)}`;
    if ($('#cartShipping')) $('#cartShipping').textContent = shipping == null ? 'At checkout' : shipping === 0 ? 'FREE' : money(shipping);
    if ($('#cartGrandTotal')) $('#cartGrandTotal').textContent = money(grandTotal);

    // Also update drawers
    renderDrawerCart(subtotal, grandTotal);
  }

  function renderDrawerCart(subtotal, grandTotal) {
    const itemsEl = $('#cartItems');
    const footEl = $('#cartFoot');
    if (!itemsEl || !footEl) return;

    if (!State.cart.length) {
      itemsEl.innerHTML = `<div class="empty-state">Your cart is waiting for its first ride.<br>Explore the collection and find your gear.</div>`;
      footEl.innerHTML = '';
      return;
    }

    itemsEl.innerHTML = State.cart.map(line => {
      const p = DB.getProduct(line.id);
      if (!p) return '';
      return `
        <div class="cart-line">
          <img src="${p.image}" alt="${p.name}">
          <div>
            <h4 style="font-size:12px; margin:4px 0 6px;">${p.name}</h4>
            <p style="font-size:12px; margin:0 0 10px;">${money(line.unitPrice ?? p.price)} <small style="color:#888;">${lineOptions(line)}</small></p>
            <div class="qty">
              <button data-cart-delta="-1" data-cart-id="${line.id}" data-cart-size="${line.size}">−</button>
              <span>${line.qty}</span>
              <button data-cart-delta="1" data-cart-id="${line.id}" data-cart-size="${line.size}">+</button>
            </div>
          </div>
          <button class="remove-line" data-cart-remove="${line.id}" data-cart-size="${line.size}">✕</button>
        </div>
      `;
    }).join('');

    footEl.innerHTML = `
      <div class="subtotal"><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <a href="#/checkout" class="btn btn-red" style="width:100%;" onclick="document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('open')); document.getElementById('overlay').classList.remove('show');">Proceed to checkout <i class="dm-arrow" aria-hidden="true"></i></a>
      <a href="#/cart" class="btn btn-secondary" style="width:100%; margin-top:8px;" onclick="document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('open')); document.getElementById('overlay').classList.remove('show');">View full cart</a>
    `;
  }

  // 7. Checkout Page Rendering
  function renderCheckoutPage() {
    if (!State.cart.length) {
      navigateTo('#/cart');
      toast('Your cart is empty.');
      return;
    }

    if (!getCustomerToken()) {
      State.pendingCheckoutRedirect = true;
      navigateTo('#/cart');
      toast('Please log in or create an account to checkout.');
      openAuthModal('login');
      return;
    }

    const { subtotal, discount, shipping, grandTotal } = calculateAndUpdateCart();

    const summaryItems = $('#checkoutSummaryItems');
    if (summaryItems) {
      summaryItems.innerHTML = State.cart.map(line => {
        const p = DB.getProduct(line.id);
        if (!p) return '';
        return `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; font-size:12px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <img src="${p.image}" style="width:40px; height:40px; object-fit:cover; border:1px solid #333;" alt="">
              <div>
                <b>${p.name}</b><br>
                <small style="color:#888;">Qty: ${line.qty}${lineOptions(line) ? ` • ${lineOptions(line)}` : ''}</small>
              </div>
            </div>
            <b>${money((line.unitPrice ?? p.price) * line.qty)}</b>
          </div>
        `;
      }).join('');
    }

    if ($('#chkSubtotal')) $('#chkSubtotal').textContent = money(subtotal);
    if ($('#chkDiscount')) $('#chkDiscount').textContent = `- ${money(discount)}`;
    showCheckoutTotals();

    // Pre-populate default address if available
    prefillCheckout();
    loadPaymentOptions();
    checkCheckoutPincode();
    refreshShippingQuote();
  }

  // 8. Order Confirmation Page Rendering (Real API + recent checkout)
  // Online payments (Razorpay). The backend decides whether they are enabled.
  // --- Influencer referrals (?ref=CODE) -----------------------------------
  // Same storage keys as the D-Zone storefront (src/lib/affiliateRef.ts), so a
  // referral opened on any storefront counts at every checkout on this site.
  const REF_KEY = 'dz_ref';
  const VISITOR_KEY = 'dz_vid';

  function referralVisitorId() {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  }

  async function captureReferral() {
    try {
      let code = new URLSearchParams(window.location.search).get('ref');
      if (!code) {
        const hashQuery = window.location.hash.split('?')[1];
        if (hashQuery) code = new URLSearchParams(hashQuery).get('ref');
      }
      code = code ? code.trim() : '';
      if (!code || code.length > 40) return;
      const url = new URL(window.location.href);
      if (url.searchParams.has('ref')) {
        url.searchParams.delete('ref');
        window.history.replaceState(window.history.state, '', url.toString());
      }
      const res = await fetch(API_BASE_URL + '/api/affiliate/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          store: STORE_SLUG,
          visitorId: referralVisitorId(),
          landingPath: window.location.pathname + window.location.hash.split('?')[0],
          referrer: document.referrer || null
        })
      });
      if (res.status !== 200) return;
      const json = await res.json();
      if (!json || !json.data) return;
      localStorage.setItem(REF_KEY, JSON.stringify({
        code: json.data.code,
        clickId: json.data.clickId,
        expiresAt: Date.now() + json.data.cookieDays * 86400000
      }));
    } catch (e) {
      // tracking must never break the storefront
    }
  }

  function currentReferral() {
    try {
      const raw = localStorage.getItem(REF_KEY);
      if (!raw) return null;
      const ref = JSON.parse(raw);
      if (!ref || !ref.code || !ref.clickId || ref.expiresAt < Date.now()) {
        localStorage.removeItem(REF_KEY);
        return null;
      }
      return { code: ref.code, clickId: ref.clickId };
    } catch (e) {
      return null;
    }
  }

  // --- Delivery check for the checkout pincode -----------------------------
  let pinCheckSeq = 0;
  let pinCheckState = null; // { pincode, deliverable, codAvailable, etaDays, checked } or null

  function codOption() {
    return Array.from(document.querySelectorAll('.payment-method-option'))
      .find(o => /cash on delivery/i.test(o.textContent || ''));
  }

  // Online payment is offered only once the shop has set it up.
  let onlinePayments = true;
  function loadPaymentOptions() {
    publicApiFetch('/api/payments/config')
      .then(cfg => {
        onlinePayments = !!(cfg && cfg.razorpay && cfg.razorpay.enabled);
        const cod = codOption();
        const online = $$('.payment-method-option').find(o => o !== cod);
        if (online) online.style.display = onlinePayments ? '' : 'none';
        const payNote = $('#chkPayNote');
        if (payNote) payNote.textContent = onlinePayments ? 'Secure checkout. Pay online or with cash on delivery.' : 'Secure checkout. Pay with cash on delivery.';
        if (!onlinePayments && cod) {
          online && online.classList.remove('selected');
          cod.classList.add('selected');
        }
        applyPincodeResult();
      })
      .catch(() => {});
  }

  function applyPincodeResult() {
    const input = document.getElementById('chkPincode');
    if (!input) return;
    let hint = document.getElementById('chkPincodeHint');
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'chkPincodeHint';
      hint.setAttribute('role', 'status');
      hint.style.cssText = 'font-size:12px; margin-top:6px;';
      input.insertAdjacentElement('afterend', hint);
    }
    const r = pinCheckState;
    const noCod = !!(r && !r.loading && r.checked && !r.codAvailable);
    const blocked = !!(r && !r.loading && r.checked && !r.deliverable) || (noCod && !onlinePayments);
    if (!r) {
      hint.textContent = '';
    } else if (r.loading) {
      hint.textContent = 'Checking delivery to ' + r.pincode + '…';
      hint.style.color = '#888';
    } else if (blocked && r.deliverable) {
      hint.textContent = 'Cash on delivery is not available at ' + r.pincode + ', and online payment is not open yet.';
      hint.style.color = '#ef4444';
    } else if (blocked) {
      hint.textContent = "Sorry, we don't deliver to " + r.pincode + ' yet.';
      hint.style.color = '#ef4444';
    } else if (r.checked) {
      // The delivery time is shown with the shipping method, for the courier actually charged.
      hint.textContent = 'We deliver here' +
        (noCod ? '. Cash on delivery is not available here; please pay online.' : '.');
      hint.style.color = '#4ade80';
    } else {
      hint.textContent = '';
    }

    const eta = document.getElementById('chkShipEta');
    if (eta) {
      eta.textContent = r && !r.loading && r.checked && r.deliverable && r.etaDays
        ? 'Tracked courier delivery. Arrives in about ' + r.etaDays + ' day' + (r.etaDays === 1 ? '' : 's') + ' to ' + r.pincode + '.'
        : 'Tracked courier delivery across India. Enter your pincode to see the delivery time.';
    }

    const options = Array.from(document.querySelectorAll('.payment-method-option'));
    const cod = codOption();
    if (cod) {
      cod.classList.toggle('disabled', noCod);
      cod.style.opacity = noCod ? '0.45' : '';
      cod.style.pointerEvents = noCod ? 'none' : '';
      cod.setAttribute('aria-disabled', noCod ? 'true' : 'false');
      if (noCod && onlinePayments && cod.classList.contains('selected')) {
        const other = options.find(o => o !== cod);
        options.forEach(o => o.classList.toggle('selected', o === other));
      }
    }
    const submit = document.querySelector('#fullCheckoutForm button[type="submit"]');
    if (submit) submit.disabled = blocked;
    // COD may have just been switched off, and its price differs: re-quote.
    refreshShippingQuote();
  }

  function checkCheckoutPincode() {
    const input = document.getElementById('chkPincode');
    if (!input) return;
    const pin = input.value.replace(/\s/g, '');
    const seq = ++pinCheckSeq;
    if (!/^[1-9]\d{5}$/.test(pin)) {
      pinCheckState = null;
      applyPincodeResult();
      return;
    }
    if (pinCheckState && pinCheckState.pincode === pin && !pinCheckState.loading) {
      applyPincodeResult();
      return;
    }
    pinCheckState = { pincode: pin, loading: true };
    applyPincodeResult();
    publicApiFetch('/api/shipping/serviceability?pincode=' + encodeURIComponent(pin))
      .then(r => { if (seq === pinCheckSeq) { pinCheckState = r; applyPincodeResult(); } })
      .catch(() => { if (seq === pinCheckSeq) { pinCheckState = null; applyPincodeResult(); } });
  }

  // --- Exact delivery charge for this cart and pincode ----------------------
  // The server charges the courier's price for the parcel (free above the
  // store's free-shipping amount); this asks it for that exact amount.
  let quoteSeq = 0;
  let shippingQuote = null; // { key, loading } | { key, fee, etaDays } | { key, failed }

  function quoteItems() {
    return State.cart.map(line => ({
      productId: String(line.id),
      size: line.size || undefined,
      color: line.color || undefined,
      qty: Number(line.qty || 1),
      originStore: STORE_SLUG
    }));
  }

  function checkoutPincode() {
    const input = document.getElementById('chkPincode');
    return input ? input.value.replace(/\s/g, '') : '';
  }

  function showCheckoutTotals() {
    const { subtotal, discount, shipping } = calculateAndUpdateCart();
    const q = shippingQuote;
    let fee = null;
    let label;
    if (q && !q.loading && !q.failed) {
      fee = q.fee;
      label = fee === 0 ? 'FREE' : money(fee);
    } else if (q && q.loading) {
      label = 'Calculating…';
    } else if (shipping === 0 || (q && q.failed)) {
      // Free order, or the quote could not be fetched: the store's flat fee.
      fee = shipping;
      label = shipping == null ? 'At checkout' : shipping === 0 ? 'FREE' : money(shipping);
    } else {
      label = 'Enter pincode';
    }
    if ($('#chkSubtotal')) $('#chkSubtotal').textContent = money(subtotal);
    if ($('#chkDiscount')) $('#chkDiscount').textContent = `- ${money(discount)}`;
    if ($('#chkStandardFee')) $('#chkStandardFee').textContent = label;
    if ($('#chkShipping')) $('#chkShipping').textContent = label;
    if ($('#chkTotal')) $('#chkTotal').textContent = money(Math.max(0, subtotal - discount + (fee || 0)));

    const eta = document.getElementById('chkShipEta');
    if (eta && q && !q.loading && !q.failed && q.etaDays) {
      eta.textContent = 'Tracked courier delivery. Arrives in about ' + q.etaDays + ' day' + (q.etaDays === 1 ? '' : 's') + ' to ' + checkoutPincode() + '.';
    }
  }

  function refreshShippingQuote() {
    const pin = checkoutPincode();
    if (!/^[1-9]\d{5}$/.test(pin) || !State.cart.length) {
      quoteSeq++;
      shippingQuote = null;
      showCheckoutTotals();
      return;
    }
    const payment = selectedPaymentMethod();
    const items = quoteItems();
    const key = [pin, payment, JSON.stringify(items)].join('|');
    if (shippingQuote && shippingQuote.key === key) {
      showCheckoutTotals();
      return;
    }
    const seq = ++quoteSeq;
    shippingQuote = { key, loading: true };
    showCheckoutTotals();
    publicApiFetch('/api/shipping/quote', {
      method: 'POST',
      body: JSON.stringify({ pincode: pin, paymentMethod: payment, originStore: STORE_SLUG, items })
    })
      .then(r => {
        if (seq !== quoteSeq) return;
        shippingQuote = { key, fee: Number(r.shippingFee) || 0, etaDays: r.etaDays || null };
        showCheckoutTotals();
      })
      .catch(() => {
        if (seq !== quoteSeq) return;
        shippingQuote = { key, failed: true };
        showCheckoutTotals();
      });
  }

  function selectedPaymentMethod() {
    const sel = document.querySelector('.payment-method-option.selected');
    return sel && /cash on delivery/i.test(sel.textContent || '') ? 'COD' : 'ONLINE';
  }

  function loadRazorpay() {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) return resolve(window.Razorpay);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('The payment window failed to load.')));
      script.onerror = () => reject(new Error('The payment window failed to load.'));
      document.head.appendChild(script);
    });
  }

  // Resolves true once the payment is verified by the backend; false when
  // online payments are not set up or the customer closed the window.
  async function payOnline(checkoutId) {
    let session;
    try {
      session = await publicApiFetch('/api/payments/razorpay/order', {
        method: 'POST',
        body: JSON.stringify({ checkoutId })
      });
    } catch (err) {
      if (err && err.status === 503) return false;
      throw err;
    }
    const Razorpay = await loadRazorpay();
    return new Promise((resolve, reject) => {
      const rzp = new Razorpay({
        key: session.keyId,
        order_id: session.gatewayOrderId,
        amount: session.amount,
        currency: session.currency,
        name: STORE_SLUG === 'dream-moto' ? 'Dream Moto' : 'Decore Dreams',
        description: `Order ${session.orders.map(o => o.orderNumber).join(', ')}`,
        prefill: session.prefill,
        handler: async response => {
          try {
            await publicApiFetch('/api/payments/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify(response)
            });
            resolve(true);
          } catch (err) {
            reject(err);
          }
        },
        modal: { ondismiss: () => resolve(false) }
      });
      lastPaymentError = '';
      rzp.on('payment.failed', resp => {
        lastPaymentError = (resp && resp.error && (resp.error.description || resp.error.reason)) || 'Payment failed';
      });
      rzp.open();
    });
  }

  function markCheckoutPaid(checkoutId) {
    if (State.lastCheckout && Array.isArray(State.lastCheckout.orders)) {
      State.lastCheckout.orders.forEach(o => {
        if (o.checkoutId === checkoutId && o.paymentMethod === 'ONLINE') {
          o.paymentStatus = 'PAID';
          if (o.orderStatus === 'PENDING') o.orderStatus = 'CONFIRMED';
          o.awaitingPayment = null;
        }
      });
    }
  }

  // --- Orders awaiting online payment ----------------------------------------
  // ONLINE orders are confirmed only once paid. Until then they wait (PENDING)
  // with a pay-by time; a failed or abandoned payment can be retried.
  let lastPaymentError = '';

  function isAwaitingPayment(o) {
    return !!o && o.paymentMethod === 'ONLINE' && o.paymentStatus === 'PENDING' &&
      String(o.orderStatus || '').toUpperCase() !== 'CANCELLED';
  }

  function isPaymentExpired(o) {
    return !!o && String(o.orderStatus || '').toUpperCase() === 'CANCELLED' &&
      /payment not received/i.test(o.cancelReason || '');
  }

  function orderStatusLabel(o) {
    const s = String((o && o.orderStatus) || 'CONFIRMED').toUpperCase();
    if (s === 'PENDING' && o && o.paymentMethod === 'ONLINE') return 'AWAITING PAYMENT';
    return s;
  }

  function payByText(o) {
    const t = o && o.awaitingPayment && o.awaitingPayment.payBy;
    const d = t ? new Date(t) : null;
    if (!d || isNaN(d.getTime())) return '';
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? time : time + ' on ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // The "complete your payment" note shown with an unpaid order.
  function awaitingPaymentNote(o) {
    const by = payByText(o);
    const err = o && o.awaitingPayment && o.awaitingPayment.lastError;
    return (err ? '<div style="color:#ff8b8e; margin-bottom:6px;">Last payment failed: ' + trackEsc(err) + '</div>' : '') +
      '<div>Payment pending. ' + (by ? 'Your items are held until <b>' + trackEsc(by) + '</b>; ' : 'Your items are held for a short time; ') +
      'after that the order is cancelled. It is confirmed as soon as payment is received.</div>';
  }

  // Opens the payment window again for an unpaid order. Resolves true when paid.
  async function retryOrderPayment(order) {
    if (!order || !order.checkoutId) {
      toast('Sign in with the account that placed this order to pay for it.');
      return false;
    }
    try {
      const paid = await payOnline(order.checkoutId);
      if (paid) {
        markCheckoutPaid(order.checkoutId);
        toast('Payment received. Your order is confirmed!');
        return true;
      }
      toast(paymentNotCompletedText(order));
      return false;
    } catch (err) {
      toast(err.message || 'Payment could not be completed.');
      return false;
    }
  }

  function paymentNotCompletedText(order) {
    const by = payByText(order);
    return 'Payment not completed' + (lastPaymentError ? ': ' + lastPaymentError : '') + '. ' +
      (by ? 'Your order is held until ' + by + '. ' : '') + 'You can retry payment from your order.';
  }

  // Puts an expired order's items back in the cart.
  async function buyAgain(order) {
    let added = 0;
    for (const item of order.items || []) {
      try {
        await addToCart(item.productId, item.size || undefined, item.color || undefined, Number(item.qty || 1), false);
        added += 1;
      } catch {
        // skip items that are no longer sold
      }
    }
    toast(added ? 'Items added to your cart.' : 'These items are no longer available.');
    if (added) navigateTo('#/cart');
  }

  async function renderOrderConfirmationPage(orderId) {
    let order = (State.lastCheckout && Array.isArray(State.lastCheckout.orders) && State.lastCheckout.orders.find(o => o.id === orderId || o.orderNumber === orderId));
    if (!order && orderId && getCustomerToken()) {
      try {
        order = await customerApiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {}, true);
      } catch {
        order = null;
      }
    }
    if (!order) {
      navigateTo(`#/track/${encodeURIComponent(orderId || '')}`); // looks the order up, or says it was not found
      return;
    }

    const orderNum = order.orderNumber || order.id;
    const customerName = order.customerName || (order.customer && order.customer.name) || '';
    const customerPhone = order.customerPhone || (order.customer && order.customer.phone) || '';
    const addrObj = order.shippingAddress;
    const addrText = addrObj
      ? `${addrObj.line1 || ''}, ${addrObj.city || ''}, ${addrObj.state || ''} - ${addrObj.postalCode || ''}`
      : (order.customer && order.customer.address) || '';

    if ($('#confirmOrderId')) $('#confirmOrderId').textContent = `ORDER #${orderNum}`;
    if ($('#confirmName')) $('#confirmName').textContent = customerName;
    if ($('#confirmAddress')) $('#confirmAddress').textContent = addrText;
    if ($('#confirmPhone')) $('#confirmPhone').textContent = customerPhone ? `Phone: ${customerPhone}` : '';
    if ($('#confirmTotal')) $('#confirmTotal').textContent = money(order.total);

    const list = $('#confirmItemsList');
    if (list) {
      list.innerHTML = (order.items || []).map(item => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid #222; font-size:12px;">
          <span>${item.name || item.productId} ${item.size ? `(${item.size})` : ''} × ${item.qty}</span>
          <b>${money((item.price || 0) * item.qty)}</b>
        </div>
      `).join('');
    }

    if ($('#confirmTrackBtn')) {
      $('#confirmTrackBtn').href = `#/track/${order.id}`;
    }

    // Header and payment line follow the order's real state.
    const head = { icon: $('#confirmIcon'), eyebrow: $('#confirmEyebrow'), title: $('#confirmTitle'), lead: $('#confirmLead') };
    Object.values(head).forEach(el => { if (el && el.dataset.text === undefined) el.dataset.text = el.textContent; });
    const setHead = (icon, eyebrow, title, lead) => {
      if (head.icon) head.icon.textContent = icon || head.icon.dataset.text;
      if (head.eyebrow) head.eyebrow.textContent = eyebrow;
      if (head.title) head.title.textContent = title || head.title.dataset.text;
      if (head.lead) head.lead.textContent = lead || head.lead.dataset.text;
    };
    if (isAwaitingPayment(order)) {
      setHead('!', 'AWAITING PAYMENT', 'Complete your payment', 'Your order is confirmed as soon as payment is received.');
    } else if (isPaymentExpired(order)) {
      setHead('✕', 'PAYMENT NOT RECEIVED', 'This order was cancelled', "We didn't receive payment in time, so the items were released. You can buy them again.");
    } else if (String(order.orderStatus || '').toUpperCase() === 'CANCELLED') {
      setHead('✕', 'ORDER CANCELLED', 'This order was cancelled', order.cancelReason || 'This order was cancelled.');
    } else {
      setHead('', order.paymentMethod === 'COD' ? 'ORDER CONFIRMED • PAY ON DELIVERY' : 'PAYMENT SUCCESSFUL • ORDER CONFIRMED', '', '');
    }
    if ($('#confirmPaymentMode')) {
      $('#confirmPaymentMode').textContent = order.paymentMethod === 'COD'
        ? 'Payment: Cash on delivery'
        : 'Payment: Online • ' + (order.paymentStatus === 'PAID' ? 'Paid' : isAwaitingPayment(order) ? 'Awaiting payment' : String(order.paymentStatus || '').toLowerCase());
    }

    let payBox = $('#confirmPaymentBox');
    if (!payBox && list && list.parentNode) {
      payBox = document.createElement('div');
      payBox.id = 'confirmPaymentBox';
      payBox.style.cssText = 'margin:16px 0; padding:12px; border:1px solid #444; border-radius:8px; font-size:12px;';
      list.parentNode.insertBefore(payBox, list.nextSibling);
    }
    if (payBox) {
      const pending = isAwaitingPayment(order) && order.checkoutId;
      const expired = isPaymentExpired(order);
      payBox.style.display = pending || expired ? '' : 'none';
      if (pending) {
        payBox.innerHTML = '<div style="margin-bottom:10px;">' + awaitingPaymentNote(order) + '</div>' +
          '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-red" id="confirmPayNowBtn">Retry payment</button>' +
          (getCustomerToken() ? '<button type="button" class="btn btn-outline" id="confirmCancelBtn" style="border-color:#ef4444; color:#ff8b8e;">Cancel order</button>' : '') +
          '</div>';
        $('#confirmPayNowBtn').onclick = async () => {
          const btn = $('#confirmPayNowBtn');
          btn.disabled = true;
          const paid = await retryOrderPayment(order);
          if (paid) {
            order.paymentStatus = 'PAID';
            order.orderStatus = 'CONFIRMED';
            order.awaitingPayment = null;
            renderOrderConfirmationPage(order.id);
            return;
          }
          // Show the new failure reason and deadline.
          if (getCustomerToken()) {
            try {
              const fresh = await customerApiFetch(`/api/orders/${encodeURIComponent(order.id)}`, {}, true);
              Object.assign(order, fresh);
            } catch {
              // keep what we have
            }
          }
          if (lastPaymentError) order.awaitingPayment = Object.assign({}, order.awaitingPayment, { lastError: lastPaymentError });
          renderOrderConfirmationPage(order.id);
        };
        if ($('#confirmCancelBtn')) {
          $('#confirmCancelBtn').onclick = () => askCancelOrder(order, cancelled => {
            Object.assign(order, cancelled);
            renderOrderConfirmationPage(order.id);
          });
        }
      } else if (expired) {
        payBox.innerHTML = '<div style="margin-bottom:10px;">Payment was not received in time, so this order was cancelled.</div>' +
          '<button type="button" class="btn btn-red" id="confirmBuyAgainBtn">Buy again</button>';
        $('#confirmBuyAgainBtn').onclick = () => buyAgain(order);
      }
    }
  }

  function trackEsc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function stageTime(value) {
    if (!value) return '-';
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    }
    return value;
  }

  // Courier, AWB and stages as recorded by the shop (from Shiprocket); without
  // a booking yet, stages are worked out from the order status.
  function trackingFor(order, statusText) {
    const stages = Array.isArray(order.trackingStages) && order.trackingStages.length
      ? order.trackingStages
      : (order.tracking && Array.isArray(order.tracking.stages) ? order.tracking.stages : null);
    const shipped = statusText === 'SHIPPED' || statusText === 'DELIVERED';
    const fallbackStages = [
      { name: 'Order Placed', time: order.createdAt || 'Placed', done: true, desc: statusText === 'PENDING' ? 'Order placed. Awaiting payment.' : 'Order confirmed.' },
      { name: 'Packed', time: (statusText === 'PROCESSING' || shipped) ? 'Done' : 'Pending', done: statusText === 'PROCESSING' || shipped, desc: 'Being packed.' },
      { name: 'In Transit', time: (shipped) ? 'Done' : 'Pending', done: shipped, desc: 'On the way.' },
      { name: 'Out for Delivery', time: (statusText === 'DELIVERED') ? 'Done' : 'Pending', done: statusText === 'DELIVERED', desc: 'With the delivery agent.' },
      { name: 'Delivered', time: (statusText === 'DELIVERED') ? 'Done' : 'Pending', done: statusText === 'DELIVERED', desc: 'Delivered.' }
    ];
    const list = stages || fallbackStages;
    const lastDone = list.reduce((n, st, i) => (st.done ? i + 1 : n), 1);
    const current = statusText === 'DELIVERED'
      ? list.length
      : Number(order.currentStage) || Math.min(list.length, lastDone + 1);
    return {
      courier: order.courier || (order.tracking && order.tracking.courier) || null,
      awb: order.awb || (order.tracking && order.tracking.awb) || null,
      trackingUrl: /^https:\/\//.test(order.trackingUrl || '') ? order.trackingUrl : null,
      currentStage: statusText === 'CANCELLED' ? 0 : current,
      stages: list
    };
  }

  // 9. Order Tracking Page Rendering (Real API)
  async function renderTrackOrderPage(orderId) {
    const card = $('#trackingDetailsCard');
    if (!card) return;

    const targetId = (orderId || '').trim();
    const cachedOrder = targetId
      ? ((State.lastCheckout && Array.isArray(State.lastCheckout.orders) && State.lastCheckout.orders.find(o => o.id === targetId || o.orderNumber === targetId)))
      : null;
    let order = null;

    if (targetId) {
      const lookup = (cachedOrder && cachedOrder.orderNumber) || targetId;
      card.innerHTML = '<div style="padding:24px; color:#aaa;">Loading order details...</div>';
      try {
        order = await publicApiFetch(`/api/orders/track/${encodeURIComponent(lookup)}`);
      } catch {
        order = null;
      }
      if (!order && getCustomerToken()) {
        try {
          order = await customerApiFetch(`/api/orders/${encodeURIComponent(targetId)}`, {}, true);
        } catch {
          order = null;
        }
      }
    }

    if (!order) order = cachedOrder;

    if (!order && !targetId) {
      card.innerHTML = '<div class="empty-state"><p>Your order number is on your order confirmation page and under My Orders.</p></div>';
      return;
    }

    if (!order) {
      card.innerHTML = `
        <div class="empty-state">
          <h3>No order found matching "${trackEsc(targetId)}"</h3>
          <p>Enter a valid Order Number to view live order tracking.</p>
        </div>
      `;
      return;
    }

    // The public view has no amount, address or checkout id: the owner's own view does.
    if (order.total == null && getCustomerToken()) {
      try {
        order = await customerApiFetch(`/api/orders/${encodeURIComponent(order.id)}`, {}, true);
      } catch {
        // not this customer's order: show only its status
      }
    }

    const orderNum = order.orderNumber || order.id;
    const statusText = (order.orderStatus || 'CONFIRMED').toUpperCase();
    const statusLabel = orderStatusLabel(order);
    const addrObj = order.shippingAddress;
    const addrText = addrObj
      ? `${addrObj.line1 || ''}, ${addrObj.city || ''}, ${addrObj.state || ''} - ${addrObj.postalCode || ''}`
      : (order.customer && order.customer.address) || '';

    if ($('#trackInput')) $('#trackInput').value = orderNum;

    const tracking = trackingFor(order, statusText);

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:20px; flex-wrap:wrap; gap:14px;">
        <div>
          <span class="status-pill status-${statusText.toLowerCase()}">${statusLabel}</span>
          <h3 style="font:800 28px var(--display); margin:8px 0 4px;">Order #${orderNum}</h3>
          <span style="font-size:12px; color:#aaa;">Carrier: <strong>${trackEsc(tracking.courier || (statusText === 'CANCELLED' ? '—' : 'Assigned when your order ships'))}</strong>${tracking.awb ? ` • AWB: <strong>${trackEsc(tracking.awb)}</strong>` : ''} • Payment: <strong style="color:var(--red);">${trackEsc(order.paymentMethod === 'COD' ? 'Cash on delivery' : order.paymentStatus === 'PENDING' ? 'Awaiting payment' : (order.paymentStatus || 'PENDING'))}</strong></span>
          ${tracking.trackingUrl ? `<div style="margin-top:8px;"><a href="${trackEsc(tracking.trackingUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px; color:var(--red); font-weight:700;">Track with the courier ↗</a></div>` : ''}
        </div>
        <div style="text-align:right;">
          <b style="font-size:18px; color:#fff; display:block;">${order.total == null ? '' : money(order.total)}</b>
          <span style="font-size:11px; color:#888;">${order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : (order.orderDate || '')}</span>
        </div>
      </div>

      <div class="timeline-stages">
        ${tracking.stages.map((stage, idx) => {
          const isDone = stage.done || idx + 1 < tracking.currentStage;
          const isCurrent = idx + 1 === tracking.currentStage;
          let stageClass = '';
          if (isDone) stageClass = 'done';
          else if (isCurrent) stageClass = 'current';

          return `
            <div class="timeline-stage ${stageClass}">
              <div class="stage-dot">${isDone ? '✓' : idx + 1}</div>
              <div class="stage-info">
                <h4>${trackEsc(stage.name)}</h4>
                <p>${trackEsc(stage.desc || '')}</p>
                <div class="stage-time">${trackEsc(stageTime(stage.time))}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${addrText ? `<div style="margin-top:35px; padding-top:20px; border-top:1px solid #242424; font-size:12px; color:#aaa;"><strong>Delivery Address:</strong> ${trackEsc(addrText)}</div>` : ''}
      ${isAwaitingPayment(order) ? `
        <div style="margin-top:20px; padding:14px; border:1px solid #444; border-radius:8px; font-size:12px; color:#ddd;">
          <div style="margin-bottom:10px;">${awaitingPaymentNote(order)}</div>
          ${order.checkoutId
            ? '<button type="button" class="btn btn-red" id="trackRetryPayBtn" style="padding:10px 16px; font-size:11px;">Retry payment</button>'
            : '<span style="color:#aaa;">Sign in with the account that placed this order to pay for it.</span>'}
        </div>` : ''}
      ${isPaymentExpired(order) && order.items && order.items.length && order.items[0].productId ? `
        <div style="margin-top:20px; padding:14px; border:1px solid #444; border-radius:8px; font-size:12px; color:#ddd;">
          <div style="margin-bottom:10px;">Payment was not received in time, so this order was cancelled.</div>
          <button type="button" class="btn btn-red" id="trackBuyAgainBtn" style="padding:10px 16px; font-size:11px;">Buy again</button>
        </div>` : ''}
    `;
    if ($('#trackRetryPayBtn')) {
      $('#trackRetryPayBtn').onclick = async () => {
        $('#trackRetryPayBtn').disabled = true;
        await retryOrderPayment(order);
        renderTrackOrderPage(order.orderNumber || order.id);
      };
    }
    if ($('#trackBuyAgainBtn')) $('#trackBuyAgainBtn').onclick = () => buyAgain(order);
  }

  // 10. Customer Account Page Rendering
  async function renderAccountPage(tab = 'orders') {
    const content = $('#accountTabContent');
    if (!content) return;
    showAccountName();

    if (tab === 'orders') {
      if (!getCustomerToken()) {
        content.innerHTML = `
          <h2>My orders & shipments</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:20px;">Sign in to view your ${STORE_SLUG === 'dream-moto' ? 'Dream Moto' : 'Decore Dreams'} orders and live shipment status.</p>
          <button class="btn btn-red" id="accSignInPromptBtn">Sign in to view orders <i class="dm-arrow" aria-hidden="true"></i></button>
        `;
        const btn = $('#accSignInPromptBtn');
        if (btn) btn.onclick = () => openAuthModal();
        return;
      }

      content.innerHTML = `
        <h2>My orders & shipments</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Loading your orders...</p>
      `;

      try {
        const orders = await customerApiFetch(`/api/orders/my?store=${encodeURIComponent(STORE_SLUG)}`, {}, true);
        content.innerHTML = `
          <h2>My orders & shipments</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Track live shipments and review your ${STORE_SLUG === 'dream-moto' ? 'Dream Moto' : 'Decore Dreams'} order history.</p>
          ${!orders.length ? '<p style="color:#888; font-size:13px;">No orders found for this store yet.</p>' : `
            <div style="display:flex; flex-direction:column; gap:16px;">
              ${orders.map(o => `
                <div style="background:#191919; border:1px solid #333; padding:22px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #292929; padding-bottom:14px; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
                    <div>
                      <b style="font-size:16px; color:#fff;">ORDER #${o.orderNumber || o.id}</b>
                      <span style="font-size:11px; color:#888; margin-left:10px;">${o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:12px;">
                      <span class="status-pill status-${(o.orderStatus || 'confirmed').toLowerCase()}">${orderStatusLabel(o)}</span>
                      <b style="font-size:15px;">${money(o.total)}</b>
                    </div>
                  </div>
                  <div style="display:flex; flex-direction:column; gap:8px;">
                    ${(o.items || []).map(item => `
                      <div style="display:flex; justify-content:space-between; font-size:12px; color:#ccc;">
                        <span>• ${item.name || item.productId} ${item.size ? `(${item.size})` : ''} × ${item.qty}</span>
                        <span>${money((item.price || 0) * item.qty)}</span>
                      </div>
                    `).join('')}
                  </div>
                  ${isAwaitingPayment(o) ? `<div style="margin-top:14px; font-size:12px; color:#ddd;">${awaitingPaymentNote(o)}</div>` : ''}
                  ${isPaymentExpired(o) ? '<div style="margin-top:14px; font-size:12px; color:#aaa;">Payment was not received in time, so this order was cancelled.</div>' : ''}
                  ${o.returnRequest ? `<div style="margin-top:14px; font-size:12px; color:#ddd;">${RETURN_TEXT[o.returnRequest.status] || ''}${o.returnRequest.adminNote ? ` ${escHTML(o.returnRequest.adminNote)}` : ''}</div>` : ''}
                  <div style="display:flex; gap:10px; margin-top:18px; border-top:1px solid #262626; padding-top:14px; flex-wrap:wrap;">
                    ${isAwaitingPayment(o) ? `<button class="btn btn-red retry-pay-btn" data-order-id="${o.id}" style="padding:8px 14px; font-size:10px;">Retry payment</button>` : ''}
                    ${isPaymentExpired(o) ? `<button class="btn btn-red buy-again-btn" data-order-id="${o.id}" style="padding:8px 14px; font-size:10px;">Buy again</button>` : ''}
                    <a href="#/track/${o.orderNumber || o.id}" class="btn btn-secondary" style="padding:8px 14px; font-size:10px;">Track live <i class="dm-arrow" aria-hidden="true"></i></a>
                    ${['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(o.orderStatus)
                      ? `<button class="btn btn-secondary invoice-btn" data-order-id="${o.id}" style="padding:8px 14px; font-size:10px;">Invoice ↓</button>`
                      : ''}
                    ${o.returnBy ? `<button class="btn btn-outline return-order-btn" data-order-id="${o.id}" title="Until ${new Date(o.returnBy).toLocaleDateString('en-IN')}" style="padding:8px 14px; font-size:10px;">Return</button>` : ''}
                    ${['PENDING', 'CONFIRMED', 'PROCESSING'].includes((o.orderStatus || 'CONFIRMED').toUpperCase())
                      ? `<button class="btn btn-outline cancel-my-order-btn" data-order-id="${o.id}" style="padding:8px 14px; font-size:10px; border-color:#ef4444; color:#ff8b8e;">Cancel order</button>`
                      : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        `;
        content.querySelectorAll('.retry-pay-btn').forEach(btn => {
          btn.onclick = async () => {
            const o = orders.find(x => x.id === btn.getAttribute('data-order-id'));
            btn.disabled = true;
            await retryOrderPayment(o);
            renderAccountPage('orders');
          };
        });
        content.querySelectorAll('.buy-again-btn').forEach(btn => {
          btn.onclick = () => buyAgain(orders.find(x => x.id === btn.getAttribute('data-order-id')));
        });
        content.querySelectorAll('.cancel-my-order-btn').forEach(btn => {
          btn.onclick = () => askCancelOrder(orders.find(x => x.id === btn.getAttribute('data-order-id')), () => renderAccountPage('orders'));
        });
        content.querySelectorAll('.return-order-btn').forEach(btn => {
          btn.onclick = () => askReturnOrder(orders.find(x => x.id === btn.getAttribute('data-order-id')), () => renderAccountPage('orders'));
        });
        content.querySelectorAll('.invoice-btn').forEach(btn => {
          btn.onclick = async () => {
            btn.disabled = true;
            await downloadInvoice(orders.find(x => x.id === btn.getAttribute('data-order-id'))).catch(err => toast(err.message));
            btn.disabled = false;
          };
        });
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          clearCustomerSession();
          renderAccountPage('orders');
          return;
        }
        content.innerHTML = `<p style="color:#ff8b8e;">Failed to load orders: ${err.message}</p>`;
      }
    } else if (tab === 'profile') {
      if (getCustomerToken()) {
        try {
          const me = await customerApiFetch('/api/account/me', {}, true);
          if (me) {
            State.user = Object.assign({}, State.user, me);
            writeJSON(CUSTOMER_USER_KEY, State.user);
          }
        } catch {
          /* fallback to cached user */
        }
      }
      const user = State.user || {};
      content.innerHTML = `
        <h2>Personal profile</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Manage your profile and contact preferences.</p>
        <form id="profileForm" style="display:flex; flex-direction:column; gap:16px; max-width:540px;">
          <div class="form-group">
            <label>FULL NAME</label>
            <input id="profName" value="${escHTML(user.name || '')}" required>
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS</label>
            <input id="profEmail" type="email" value="${escHTML(user.email || '')}" readonly style="opacity:0.7;">
            ${user.emailVerified === false ? '<p style="font-size:12px; color:#fbbf24; margin:8px 0 0;">Your email is not verified yet. <button type="button" id="verifyEmailBtn" style="background:none; border:0; padding:0; color:inherit; text-decoration:underline; cursor:pointer; font:inherit;">Send me the link</button></p>' : ''}
            ${user.emailVerified ? '<p style="font-size:12px; color:#4ade80; margin:8px 0 0;">✓ Verified</p>' : ''}
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER</label>
            <input id="profPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${escHTML(user.phone || '')}" required>
          </div>
          <button class="btn btn-red" type="submit" style="width:fit-content; margin-top:10px;">Update profile <i class="dm-arrow" aria-hidden="true"></i></button>
        </form>
        ${getCustomerToken() ? `
        <h3 style="font:800 22px var(--display); margin:36px 0 14px; border-top:1px solid #282828; padding-top:26px;">Change password</h3>
        <form id="passwordForm" style="display:flex; flex-direction:column; gap:16px; max-width:540px;">
          <div class="form-group">
            <label for="pwCurrent">CURRENT PASSWORD</label>
            <div class="password-box"><input id="pwCurrent" type="password" autocomplete="current-password" required>${PASSWORD_EYE}</div>
          </div>
          <div class="form-group">
            <label for="pwNew">NEW PASSWORD</label>
            <div class="password-box"><input id="pwNew" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters">${PASSWORD_EYE}</div>
          </div>
          <div class="form-group">
            <label for="pwRepeat">REPEAT NEW PASSWORD</label>
            <div class="password-box"><input id="pwRepeat" type="password" autocomplete="new-password" minlength="8" required>${PASSWORD_EYE}</div>
          </div>
          <div id="pwMessage" role="alert" style="font-size:12px; color:#ff8b8e;"></div>
          <button class="btn btn-red" type="submit" style="width:fit-content;">Change password <i class="dm-arrow" aria-hidden="true"></i></button>
        </form>` : ''}
      `;

      if ($('#verifyEmailBtn')) {
        $('#verifyEmailBtn').onclick = async () => {
          $('#verifyEmailBtn').disabled = true;
          try {
            toast((await customerApiFetch('/api/auth/verify-email/send', { method: 'POST' }, true)).message);
          } catch (err) {
            toast(err.message);
            $('#verifyEmailBtn').disabled = false;
          }
        };
      }

      if ($('#passwordForm')) {
        $('#passwordForm').onsubmit = async e => {
          e.preventDefault();
          const message = $('#pwMessage');
          message.textContent = '';
          if ($('#pwNew').value !== $('#pwRepeat').value) {
            message.textContent = 'The new passwords are not the same.';
            return;
          }
          try {
            const tokens = await customerApiFetch('/api/auth/change-password', {
              method: 'POST',
              body: JSON.stringify({ currentPassword: $('#pwCurrent').value, newPassword: $('#pwNew').value })
            }, true);
            setCustomerSession(Object.assign({ user: State.user }, tokens));
            $('#passwordForm').reset();
            toast('Password changed. Other devices have been signed out.');
          } catch (err) {
            message.textContent = err.message || 'Your password could not be changed.';
          }
        };
      }

      $('#profileForm').onsubmit = async e => {
        e.preventDefault();
        if (!getCustomerToken()) {
          openAuthModal();
          return;
        }
        try {
          const updated = await customerApiFetch('/api/account/me', {
            method: 'PATCH',
            body: JSON.stringify({
              name: $('#profName').value.trim(),
              phone: $('#profPhone').value.trim()
            })
          }, true);
          State.user = Object.assign({}, State.user, updated);
          writeJSON(CUSTOMER_USER_KEY, State.user);
          persistState();
          toast('Profile updated successfully!');
          showAccountName();
        } catch (err) {
          toast(err.message || 'Failed to update profile.');
        }
      };
    } else if (tab === 'addresses') {
      if (!getCustomerToken()) {
        content.innerHTML = `
          <h2>Saved addresses</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:20px;">Sign in to manage your saved delivery addresses.</p>
          <button class="btn btn-red" id="addrSignInPromptBtn">Sign in to continue <i class="dm-arrow" aria-hidden="true"></i></button>
        `;
        const btn = $('#addrSignInPromptBtn');
        if (btn) btn.onclick = () => openAuthModal();
        return;
      }

      try {
        const addrs = await customerApiFetch('/api/account/addresses', {}, true);
        DB.data.addresses = Array.isArray(addrs) ? addrs : [];
      } catch (err) {
        toast(err.message || 'Failed to load addresses.');
      }
      const addrs = DB.data.addresses || [];
      content.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <h2>Saved addresses</h2>
            <p style="color:#aaa; font-size:13px; margin:0 0 15px;">Default addresses are automatically filled during checkout.</p>
          </div>
          <button class="btn btn-red" id="addNewAddressBtn" style="padding:10px 16px; font-size:10px;">+ Add address</button>
        </div>
        <div class="address-grid">
          ${addrs.length === 0 ? '<p style="color:#888; font-size:13px;">No saved addresses yet.</p>' : addrs.map(a => `
            <div class="address-card ${a.isDefault ? 'default' : ''}">
              <div>
                <span class="address-tag">${(a.type || 'Home').toUpperCase()}${a.isDefault ? ' (DEFAULT)' : ''}</span>
                <h4 style="margin:4px 0 6px; font-size:14px;">${a.name}</h4>
                <p style="font-size:12px; color:#aaa; line-height:1.6; margin:0;">
                  ${a.line1}${a.line2 ? `, ${a.line2}` : ''}<br>
                  ${a.city}, ${a.state} - ${a.postalCode || a.pincode || ''}<br>
                  Phone: ${a.phone}
                </p>
              </div>
              <div style="display:flex; gap:8px; margin-top:16px; border-top:1px solid #282828; padding-top:12px;">
                ${!a.isDefault ? `<button class="table-btn" data-default-addr="${a.id}">Set Default</button>` : ''}
                <button class="table-btn danger" data-del-addr="${a.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      $('#addNewAddressBtn').onclick = () => openAddressModal();
    } else if (tab === 'accountWishlist') {
      const items = State.wishlist.map(id => DB.getProduct(id)).filter(Boolean);
      content.innerHTML = `
        <h2>My saved gear</h2>
        <div class="product-grid" style="margin-top:20px;">
          ${items.length ? items.map(p => createProductCardHTML(p)).join('') : '<p style="color:#888;">No saved items in wishlist.</p>'}
        </div>
      `;
    }
  }

  // Address Modal
  function openAddressModal(addrId = null) {
    const isEdit = !!addrId;
    const addr = isEdit ? DB.data.addresses.find(a => a.id === addrId) : {
      name: State.user.id ? State.user.name || '' : '',
      phone: State.user.phone || '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: '',
      type: 'Home',
      isDefault: false
    };

    $('#addressFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'Edit' : 'Add new'} <em>delivery address</em></h2>
      <form id="addressForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-grid-2">
          <div class="form-group">
            <label>RECIPIENT NAME *</label>
            <input id="addrName" required value="${addr.name}">
          </div>
          <div class="form-group">
            <label>PHONE NUMBER *</label>
            <input id="addrPhone" required value="${addr.phone}">
          </div>
        </div>
        <div class="form-group">
          <label>FLAT / HOUSE NO, BUILDING *</label>
          <input id="addrLine1" required value="${addr.line1}">
        </div>
        <div class="form-group">
          <label>STREET / LOCALITY / AREA *</label>
          <input id="addrLine2" required value="${addr.line2}">
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>CITY *</label>
            <input id="addrCity" required value="${addr.city}">
          </div>
          <div class="form-group">
            <label>STATE *</label>
            <input id="addrState" required value="${addr.state}">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>PINCODE *</label>
            <input id="addrPin" required value="${addr.pincode}">
          </div>
          <div class="form-group">
            <label>ADDRESS TYPE</label>
            <select id="addrType">
              <option value="Home" ${addr.type === 'Home' ? 'selected' : ''}>Home (7am - 9pm)</option>
              <option value="Work" ${addr.type === 'Work' ? 'selected' : ''}>Work / Office (9am - 6pm)</option>
            </select>
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:8px; margin-top:6px; cursor:pointer; font-size:12px;">
          <input type="checkbox" id="addrDefault" ${addr.isDefault ? 'checked' : ''}> Make this my default delivery address
        </label>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">Save address <i class="dm-arrow" aria-hidden="true"></i></button>
          <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        </div>
      </form>
    `;

    $('#addressForm').onsubmit = async e => {
      e.preventDefault();
      if (!getCustomerToken()) {
        openAuthModal();
        return;
      }
      const payload = {
        name: $('#addrName').value.trim(),
        phone: $('#addrPhone').value.trim(),
        line1: $('#addrLine1').value.trim(),
        line2: $('#addrLine2').value.trim(),
        city: $('#addrCity').value.trim(),
        state: $('#addrState').value.trim(),
        postalCode: $('#addrPin').value.trim(),
        country: 'India',
        type: $('#addrType').value,
        isDefault: $('#addrDefault').checked
      };

      try {
        if (isEdit) {
          await customerApiFetch(`/api/account/addresses/${encodeURIComponent(addr.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          }, true);
        } else {
          await customerApiFetch('/api/account/addresses', {
            method: 'POST',
            body: JSON.stringify(payload)
          }, true);
        }
        closeAllModalsAndDrawers();
        toast(isEdit ? 'Address updated.' : 'Address saved.');
        renderAccountPage('addresses');
      } catch (err) {
        toast(err.message || 'Failed to save address.');
      }
    };

    openModal('#modalAddressForm');
  }

  // Auth Modal (Login / Register / Forgot Password)
  function openAuthModal(tab = 'login') {
    State.authTab = tab;
    renderAuthModalContent();
    openModal('#modalAuth');
  }

  // The eye inside every password box. Clicks are handled in setupEventListeners.
  const PASSWORD_EYE = `<button type="button" data-toggle-password aria-label="Show password"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg></button>`;

  function renderAuthModalContent() {
    const content = $('#authModalContent');
    if (!content) return;

    content.innerHTML = `
      <div class="auth-tabs-bar">
        <button class="auth-tab ${State.authTab === 'login' ? 'active' : ''}" data-auth-tab="login">Login</button>
        <button class="auth-tab ${State.authTab === 'register' ? 'active' : ''}" data-auth-tab="register">Register</button>
        <button class="auth-tab ${State.authTab === 'forgot' ? 'active' : ''}" data-auth-tab="forgot">Forgot password</button>
      </div>

      ${State.authTab === 'login' ? `
        <div id="authFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
        <form id="authLoginForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="loginEmail" type="email" required placeholder="you@example.com">
          </div>
          <div class="form-group">
            <label>PASSWORD *</label>
            <div class="password-box"><input id="loginPassword" type="password" required placeholder="••••••••">${PASSWORD_EYE}</div>
          </div>
          <button class="btn btn-red" type="submit" id="authLoginSubmitBtn" style="margin-top:6px;">Log in to your account <i class="dm-arrow" aria-hidden="true"></i></button>
        </form>
      ` : State.authTab === 'register' ? `
        <div id="authFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
        <form id="authRegisterForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>FULL NAME *</label>
            <input id="regName" required placeholder="Your full name">
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="regEmail" type="email" required placeholder="you@example.com">
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER</label>
            <input id="regPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="10-digit mobile number">
          </div>
          <div class="form-group">
            <label>CREATE PASSWORD *</label>
            <div class="password-box"><input id="regPass" type="password" required minlength="8" autocomplete="new-password" placeholder="At least 8 characters">${PASSWORD_EYE}</div>
          </div>
          <button class="btn btn-red" type="submit" id="authRegisterSubmitBtn" style="margin-top:6px;">Create account <i class="dm-arrow" aria-hidden="true"></i></button>
        </form>
      ` : `
        <div id="authFormError" role="alert" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
        <form id="authForgotForm" style="display:flex; flex-direction:column; gap:12px;">
          <p style="font-size:12px; color:#aaa; margin:0 0 10px;">Enter the email of your account and we will send you a link to choose a new password.</p>
          <div class="form-group">
            <label>REGISTERED EMAIL *</label>
            <input id="forgotEmail" type="email" required placeholder="you@example.com">
          </div>
          <button class="btn btn-red" type="submit" style="margin-top:6px;">Send reset link <i class="dm-arrow" aria-hidden="true"></i></button>
        </form>
      `}
    `;

    // Listeners inside modal
    $$('.auth-tab', content).forEach(tabBtn => {
      tabBtn.onclick = () => {
        State.authTab = tabBtn.getAttribute('data-auth-tab');
        renderAuthModalContent();
      };
    });

    if ($('#authLoginForm')) {
      $('#authLoginForm').onsubmit = async e => {
        e.preventDefault();
        const errBox = $('#authFormError');
        const btn = $('#authLoginSubmitBtn');
        if (errBox) errBox.style.display = 'none';
        if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }
        try {
          const data = await customerApiFetch('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
              email: $('#loginEmail').value.trim(),
              password: $('#loginPassword').value
            })
          });
          setCustomerSession(data);
          await cartApiFetch('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({
              // The server already has the guest cart; send only lines that never reached it.
              items: State.cart.filter(c => !c.itemId).map(c => ({
                productId: String(c.id),
                size: c.size || undefined,
                color: c.color || undefined,
                qty: Number(c.qty || 1),
                store: STORE_SLUG
              }))
            })
          }, true).then(syncServerCart).catch(() => {});
          await loadAccountWishlist(true)
            .then(w => { State.wishlist = extractWishlistIds(w); persistState(); })
            .catch(() => {});
          closeAllModalsAndDrawers();
          toast(`Welcome back, ${data.user?.name || data.user?.email}!`);
          if (State.pendingCheckoutRedirect) {
            State.pendingCheckoutRedirect = false;
            navigateTo('#/checkout');
          } else {
            navigateTo('#/account');
          }
        } catch (err) {
          if (errBox) {
            errBox.textContent = err.message || 'Login failed.';
            errBox.style.display = 'block';
          }
        } finally {
          if (btn) { btn.disabled = false; btn.innerHTML = `Log in to your account ${ARROW}`; }
        }
      };
    }

    if ($('#authRegisterForm')) {
      $('#authRegisterForm').onsubmit = async e => {
        e.preventDefault();
        const errBox = $('#authFormError');
        const btn = $('#authRegisterSubmitBtn');
        if (errBox) errBox.style.display = 'none';
        if (btn) { btn.disabled = true; btn.textContent = 'Creating account...'; }
        try {
          const data = await customerApiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              name: $('#regName').value.trim(),
              email: $('#regEmail').value.trim(),
              password: $('#regPass').value,
              phone: $('#regPhone').value.trim() || undefined
            })
          });
          setCustomerSession(data);
          await cartApiFetch('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({
              // The server already has the guest cart; send only lines that never reached it.
              items: State.cart.filter(c => !c.itemId).map(c => ({
                productId: String(c.id),
                size: c.size || undefined,
                color: c.color || undefined,
                qty: Number(c.qty || 1),
                store: STORE_SLUG
              }))
            })
          }, true).then(syncServerCart).catch(() => {});
          await loadAccountWishlist(true)
            .then(w => { State.wishlist = extractWishlistIds(w); persistState(); })
            .catch(() => {});
          closeAllModalsAndDrawers();
          toast(`Account created! Welcome, ${data.user?.name || data.user?.email}.`);
          if (State.pendingCheckoutRedirect) {
            State.pendingCheckoutRedirect = false;
            navigateTo('#/checkout');
          } else {
            navigateTo('#/account');
          }
        } catch (err) {
          if (errBox) {
            errBox.textContent = err.message || 'Registration failed.';
            errBox.style.display = 'block';
          }
        } finally {
          if (btn) { btn.disabled = false; btn.innerHTML = `Create account ${ARROW}`; }
        }
      };
    }

    if ($('#authForgotForm')) {
      $('#authForgotForm').onsubmit = async e => {
        e.preventDefault();
        try {
          await publicApiFetch('/api/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email: $('#forgotEmail').value.trim() })
          });
          closeAllModalsAndDrawers();
          toast('If this email has an account, a reset link is on its way. Check your inbox.');
        } catch (err) {
          const errBox = $('#authFormError');
          errBox.textContent = err.message || 'The reset link could not be sent. Please try again.';
          errBox.style.display = 'block';
        }
      };
    }
  }

  function trackVisitorEvent(routePath) {
    try {
      let visitorId = localStorage.getItem('dzone_visitor_id');
      if (!visitorId) {
        visitorId = 'vis_' + Math.random().toString(36).slice(2, 12);
        localStorage.setItem('dzone_visitor_id', visitorId);
      }
      let sessionId = sessionStorage.getItem('dzone_session_id');
      if (!sessionId) {
        sessionId = 'sess_' + Math.random().toString(36).slice(2, 12);
        sessionStorage.setItem('dzone_session_id', sessionId);
      }
      const ua = navigator.userAgent || '';
      const deviceType = /Mobi|Android/i.test(ua) ? 'Mobile' : (/Tablet|iPad/i.test(ua) ? 'Tablet' : 'Desktop');
      publicApiFetch('/api/analytics/track', {
        method: 'POST',
        body: JSON.stringify({
          store: STORE_SLUG,
          sessionId,
          visitorId,
          path: '/' + (routePath || ''),
          title: document.title,
          referrer: document.referrer || undefined,
          deviceType
        })
      }).catch(() => {});
    } catch {
      /* ignore tracking errors */
    }
  }

  // =========================================================================
  // HELPER HTML FACTORIES
  // =========================================================================
  // The arrow at the end of a main button (drawn in styles.css).
  const ARROW = '<i class="dm-arrow" aria-hidden="true"></i>';
  const isSoldOut = p => Number(p.stock) <= 0;

  // The button under a product card.
  function cardButtonHTML(p, cls) {
    if (isSoldOut(p)) return `<button class="${cls}" disabled>Sold out</button>`;
    return (p.sizes && p.sizes.length) || (p.colors && p.colors.length)
      ? `<button class="${cls}" data-view-product="${p.id}">Choose options</button>`
      : `<button class="${cls}" data-quick-add="${p.id}">Add to cart</button>`;
  }

  function createProductCardHTML(p) {
    const isSaved = State.wishlist.includes(p.id);
    return `
      <article class="product-card">
        <div class="product-image" data-view-product="${p.id}">
          <img src="${p.image}" alt="${p.name}" loading="lazy">
          ${p.tag ? `<span class="product-tag">${escHTML(p.tag)}</span>` : ''}
          <button class="wish-toggle ${isSaved ? 'saved' : ''}" data-wish-toggle="${p.id}" aria-pressed="${isSaved}" aria-label="Toggle wishlist for ${p.name}">
            ${HEART_SVG}
          </button>
        </div>
        <div class="product-info">
          <span class="product-category">${getProductCatName(p)}</span>
          <h3 data-view-product="${p.id}" style="cursor:pointer;" title="${escHTML(p.name)}">${p.name}</h3>
          <div class="price-row">
            <span class="price">${money(p.price)}</span>
            ${(p.oldPrice ?? p.old) ? `<span class="old-price">${money(p.oldPrice ?? p.old)}</span>` : ''}
            ${(p.discount ?? 0) > 0 ? `<span class="discount">${p.discount}% OFF</span>` : ''}
          </div>
          ${cardButtonHTML(p, 'add-btn')}
        </div>
      </article>
    `;
  }

  // =========================================================================
  // GLOBAL EVENT LISTENERS & DELEGATION
  // =========================================================================
  function setupEventListeners() {
    // Hash change router listener
    window.addEventListener('hashchange', handleRoute, { signal: lifetime.signal });

    // Global click delegation
    document.addEventListener('click', e => {
      const eye = e.target.closest('[data-toggle-password]');
      if (eye) {
        const input = eye.parentElement.querySelector('input');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        eye.classList.toggle('on', show);
        eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        return;
      }

      // The bell's list and the phone menu close on a click anywhere else.
      if (!e.target.closest('#alertsBtn, #alertsList')) showAlerts(false);
      if (!e.target.closest('#mobileMenu, #mainNav')) showMenu(false);

      // Overlay & close buttons
      if (e.target.id === 'overlay' || e.target.closest('[data-close]')) {
        closeAllModalsAndDrawers();
        return;
      }

      // Catalog load retry (shown when the products/categories API is unreachable)
      if (e.target.closest('[data-retry-catalog]')) {
        e.preventDefault();
        retryCatalogLoad();
        return;
      }

      // Quick view product click
      const viewEl = e.target.closest('[data-view-product]');
      // The heart sits inside the clickable image; it saves instead of opening the product.
      if (viewEl && !e.target.closest('[data-wish-toggle]')) {
        const id = viewEl.getAttribute('data-view-product');
        navigateTo(`#/product/${id}`);
        return;
      }

      // Wishlist toggle
      const wishEl = e.target.closest('[data-wish-toggle]');
      if (wishEl) {
        e.stopPropagation();
        const id = wishEl.getAttribute('data-wish-toggle');
        toggleWishlist(id);
        return;
      }

      // Quick add to cart
      const quickAddEl = e.target.closest('[data-quick-add]');
      if (quickAddEl) {
        e.stopPropagation();
        const id = quickAddEl.getAttribute('data-quick-add');
        const prod = DB.getProduct(id);
        const opts = prod ? detailOptions(prod) : { sizes: [], colors: [] };
        const first = prod ? defaultDetailVariant(prod, opts) : null;
        addToCart(id, first ? first.size : opts.sizes[0], first ? first.color : opts.colors[0], 1);
        return;
      }

      // Cart qty delta inside cart line
      const deltaEl = e.target.closest('[data-cart-delta]');
      if (deltaEl) {
        const id = deltaEl.getAttribute('data-cart-id');
        const size = deltaEl.getAttribute('data-cart-size');
        const delta = Number(deltaEl.getAttribute('data-cart-delta'));
        updateCartLineQty(id, size, delta);
        return;
      }

      // Cart line remove
      const removeEl = e.target.closest('[data-cart-remove]');
      if (removeEl) {
        const id = removeEl.getAttribute('data-cart-remove');
        const size = removeEl.getAttribute('data-cart-size');
        removeCartLine(id, size);
        return;
      }

      // Links to the product list start fresh: an old search would hide the products.
      if (State.shopSearch && e.target.closest('[data-select-cat], #homeCategories .category, a[href="#/shop"]')) {
        State.shopSearch = '';
        $('#searchInput').value = '';
        if (State.currentRoute === 'shop') renderShopPage();
      }

      // Category select buttons
      const catBtn = e.target.closest('[data-select-cat]');
      if (catBtn) {
        State.shopCategory = catBtn.getAttribute('data-select-cat');
        showAlerts(false);
        if (State.currentRoute === 'shop') renderShopPage(); // already there: no route change to redraw it
        navigateTo('#/shop');
        return;
      }

      // Hero slide arrows and the "Our beloved products" arrows
      const heroStep = e.target.closest('[data-hero-step]');
      if (heroStep) {
        stepHero(Number(heroStep.getAttribute('data-hero-step')));
        return;
      }
      const homeTabBtn = e.target.closest('[data-home-tab]');
      if (homeTabBtn) {
        State.homeTab = homeTabBtn.getAttribute('data-home-tab');
        $('#featuredProductGrid').scrollLeft = 0;
        renderHomeFeatured();
        return;
      }
      const belovedStep = e.target.closest('[data-beloved-step]');
      if (belovedStep) {
        stepBeloved(Number(belovedStep.getAttribute('data-beloved-step')));
        return;
      }

      // Home category strip clicks
      const homeCatBtn = e.target.closest('#homeCategories .category');
      if (homeCatBtn) {
        const cat = homeCatBtn.getAttribute('data-category');
        $$('#homeCategories .category').forEach(b => b.classList.toggle('active', b === homeCatBtn));
        State.shopCategory = cat;
        navigateTo('#/shop');
        return;
      }

      // Product detail thumbnail click
      const thumbBtn = e.target.closest('.thumb-btn');
      if (thumbBtn) {
        const src = thumbBtn.getAttribute('data-thumb-src');
        $('#detailMainImg').src = src;
        $$('.thumb-btn').forEach(b => b.classList.toggle('active', b === thumbBtn));
        return;
      }

      // Product detail size chip
      const sizeChip = e.target.closest('[data-size-val]');
      if (sizeChip) {
        selectDetailOption('size', sizeChip.getAttribute('data-size-val'));
        return;
      }

      // Product detail color chip
      const colorChip = e.target.closest('[data-color-val]');
      if (colorChip) {
        selectDetailOption('color', colorChip.getAttribute('data-color-val'));
        return;
      }

      // Set default address
      const defAddrBtn = e.target.closest('[data-default-addr]');
      if (defAddrBtn) {
        const id = defAddrBtn.getAttribute('data-default-addr');
        customerApiFetch(`/api/account/addresses/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ isDefault: true })
        }, true)
          .then(() => {
            toast('Default address updated.');
            renderAccountPage('addresses');
          })
          .catch(err => toast(err.message || 'Failed to update address.'));
        return;
      }

      // Delete address
      const delAddrBtn = e.target.closest('[data-del-addr]');
      if (delAddrBtn) {
        const id = delAddrBtn.getAttribute('data-del-addr');
        confirmAction('Delete Address?', 'This saved address will be removed.', async () => {
          try {
            await customerApiFetch(`/api/account/addresses/${encodeURIComponent(id)}`, {
              method: 'DELETE'
            }, true);
            toast('Address removed.');
            renderAccountPage('addresses');
          } catch (err) {
            toast(err.message || 'Failed to delete address.');
          }
        });
        return;
      }

      // Clear all wishlist
      if (e.target.id === 'clearAllWishlistBtn') {
        State.wishlist = [];
        persistState();
        renderWishlistPage();
        toast('Wishlist cleared.');
        return;
      }

      // Account tab switching
      const accTabBtn = e.target.closest('.account-nav-btn[data-tab]');
      if (accTabBtn) {
        $$('.account-nav-btn').forEach(b => b.classList.remove('active'));
        accTabBtn.classList.add('active');
        renderAccountPage(accTabBtn.getAttribute('data-tab'));
        return;
      }

      // Customer logout
      if (e.target.id === 'customerLogoutBtn') {
        clearCustomerSession();
        State.user = GUEST_USER;
        State.cart = [];
        State.wishlist = [];
        DB.data.addresses = [];
        persistState();
        cartApiFetch('/api/cart').then(syncServerCart).catch(() => {});
        toast('Logged out successfully.');
        navigateTo('#/');
        return;
      }

      // FAQ accordion
      const faqBtn = e.target.closest('.faq-question');
      if (faqBtn) {
        const item = faqBtn.closest('.faq-item');
        item.classList.toggle('open');
        return;
      }

      // Clear shop filter shortcuts
      if (e.target.id === 'clearCategoryFilter' || e.target.hasAttribute('data-clear-cat')) {
        State.shopCategory = 'All';
        renderShopPage();
        return;
      }
      if (e.target.hasAttribute('data-clear-search')) {
        State.shopSearch = '';
        $('#searchInput').value = '';
        applyShopFiltersAndRender();
        return;
      }
      if (e.target.hasAttribute('data-clear-price')) {
        State.shopMinPrice = 0;
        State.shopMaxPrice = Infinity;
        $('#minPriceInput').value = '';
        $('#maxPriceInput').value = '';
        applyShopFiltersAndRender();
        return;
      }
      if (e.target.hasAttribute('data-clear-rating')) {
        State.shopMinRating = 0;
        $('input[name=ratingFilter][value="0"]').checked = true;
        applyShopFiltersAndRender();
        return;
      }
      if (e.target.hasAttribute('data-clear-instock')) {
        State.shopInStockOnly = false;
        $('#inStockOnlyCheckbox').checked = false;
        applyShopFiltersAndRender();
        return;
      }
      if (e.target.id === 'resetEmptyFiltersBtn' || e.target.id === 'resetShopFiltersBtn') {
        resetShopFilters();
        return;
      }
    }, { signal: lifetime.signal });

    // Header actions
    $('#cartBtn').onclick = () => {
      calculateAndUpdateCart();
      openDrawer('#cartDrawer');
    };
    $('#wishlistBtn').onclick = () => {
      navigateTo('#/wishlist');
    };
    $('#accountBtn').onclick = () => {
      if (State.user && State.user.id) {
        navigateTo('#/account');
      } else {
        openAuthModal('login');
      }
    };
    $('#mobileMenu').onclick = () => {
      showMenu(!$('#mainNav').classList.contains('open'));
    };
    $('#alertsBtn').onclick = () => showAlerts($('#alertsList').hidden);
    $('#alertsList').onclick = e => { if (e.target.closest('a')) showAlerts(false); };
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!$('#alertsList').hidden) { showAlerts(false); $('#alertsBtn').focus(); }
      if ($('#mainNav').classList.contains('open')) { showMenu(false); $('#mobileMenu').focus(); }
    }, { signal: lifetime.signal });
    // Phones: the bar at the bottom. Cart, wishlist and profile do what the header icons do.
    $$('#tabBar [data-go]').forEach(b => {
      b.onclick = () => {
        const go = b.getAttribute('data-go');
        if (go === 'cart') $('#cartBtn').click();
        else if (go === 'wishlist') $('#wishlistBtn').click();
        else if (go === 'account') $('#accountBtn').click();
        else if (go === 'home' && !State.currentRoute) window.scrollTo({ top: 0, behavior: 'smooth' });
        else navigateTo(go === 'home' ? '#/' : `#/${go}`);
      };
    });

    // Phones: the shop filters open from a button and close again once used.
    const showFilters = on => {
      $('#shopFilters').classList.toggle('open', on);
      $('#shopFilterToggle').setAttribute('aria-expanded', String(on));
      $('#shopFilterToggle').textContent = on ? 'Hide filters' : 'Filters';
    };
    // Price, rating, stock and sort: read together on any change and on APPLY.
    const readShopFilters = () => {
      const price = id => Math.max(0, Number($(id).value) || 0);
      let min = price('#minPriceInput');
      let max = price('#maxPriceInput') || Infinity;
      if (min > max) {
        [min, max] = [max, min];
        $('#minPriceInput').value = min;
        $('#maxPriceInput').value = max;
      }
      State.shopMinPrice = min;
      State.shopMaxPrice = max;
      State.shopMinRating = Number($('input[name=ratingFilter]:checked')?.value) || 0;
      State.shopInStockOnly = $('#inStockOnlyCheckbox').checked;
      State.shopSort = $('#shopSortSelect').value;
      applyShopFiltersAndRender();
    };
    $$('#minPriceInput, #maxPriceInput, #inStockOnlyCheckbox, #shopSortSelect, input[name=ratingFilter]').forEach(el => { el.onchange = readShopFilters; });
    $('#applyShopFiltersBtn').onclick = readShopFilters;
    $('#shopFilterToggle').onclick = () => showFilters(!$('#shopFilters').classList.contains('open'));
    ['#applyShopFiltersBtn', '#resetShopFiltersBtn'].forEach(id => $(id).addEventListener('click', () => showFilters(false)));

    // Public search box
    $('#searchInput').oninput = e => {
      State.shopSearch = e.target.value.trim();
      if (State.currentRoute !== 'shop') {
        navigateTo('#/shop');
      } else {
        applyShopFiltersAndRender();
      }
    };

    // Phones: Enter puts the keyboard away so the results can be seen.
    $('#searchInput').onkeydown = e => {
      if (e.key === 'Enter' && window.matchMedia('(max-width:760px)').matches) e.target.blur();
    };

    // Product Detail quantity adjustments
    $('#detailQtyMinus').onclick = () => {
      if (State.detailQty > 1) {
        State.detailQty--;
        $('#detailQtyVal').textContent = State.detailQty;
      }
    };
    $('#detailQtyPlus').onclick = () => {
      State.detailQty++;
      $('#detailQtyVal').textContent = State.detailQty;
    };

    // Product Detail Add To Cart
    $('#detailAddToCartBtn').onclick = () => {
      const pathParts = State.currentRoute.split('/');
      const id = (State.currentDetailProduct && State.currentDetailProduct.id) || pathParts[1];
      if (!id) return;
      if (!detailSelectionInStock()) { toast('That option is out of stock. Please choose another.'); return; }
      addToCart(id, State.selectedDetailSize, State.selectedDetailColor, State.detailQty);
    };

    // Product Detail Buy Now
    $('#detailBuyNowBtn').onclick = async () => {
      const pathParts = State.currentRoute.split('/');
      const id = (State.currentDetailProduct && State.currentDetailProduct.id) || pathParts[1];
      if (!id) return;
      if (!detailSelectionInStock()) { toast('That option is out of stock. Please choose another.'); return; }
      await addToCart(id, State.selectedDetailSize, State.selectedDetailColor, State.detailQty, false);
      if (!getCustomerToken()) {
        State.pendingCheckoutRedirect = true;
        toast('Please log in or create an account to checkout.');
        openAuthModal('login');
        return;
      }
      navigateTo('#/checkout');
    };

    // Product Detail Wishlist button
    $('#detailWishBtn').onclick = () => {
      const pathParts = State.currentRoute.split('/');
      const id = (State.currentDetailProduct && State.currentDetailProduct.id) || pathParts[1];
      if (!id) return;
      toggleWishlist(id); // repaints the heart once saved
    };

    // Write review button
    $('#openReviewFormBtn').onclick = () => {
      if (!getCustomerToken()) {
        toast('Sign in to review a product you bought.');
        openAuthModal('login');
        return;
      }
      $('#writeReviewCard').style.display = 'block';
      $('#writeReviewCard').scrollIntoView({ behavior: 'smooth' });
    };
    $('#cancelReviewBtn').onclick = () => {
      $('#writeReviewCard').style.display = 'none';
    };

    // Star rating picker
    $$('#starRatingSelector span').forEach(star => {
      star.onclick = () => {
        const rating = Number(star.getAttribute('data-star'));
        $$('#starRatingSelector span').forEach((s, idx) => {
          s.classList.toggle('active', idx < rating);
        });
        State.newReviewRating = rating;
      };
    });

    // Review submit
    $('#writeReviewForm').onsubmit = async e => {
      e.preventDefault();
      if (!State.currentDetailProduct) return;
      const id = State.currentDetailProduct.id;
      const payload = {
        rating: State.newReviewRating || 5,
        title: $('#revTitle').value.trim(),
        comment: $('#revComment').value.trim()
      };
      try {
        await customerApiFetch(`/api/products/${encodeURIComponent(id)}/reviews`, {
          method: 'POST',
          body: JSON.stringify(payload)
        }, true);
        toast('Thank you! Your review will appear once our team has checked it.');
        $('#writeReviewForm').reset();
        $('#writeReviewCard').style.display = 'none';
        renderProductReviews(id);
      } catch (err) {
        toast(err.message || 'Unable to submit review.');
      }
    };

    // Coupon boxes: Enter applies the code instead of placing the order.
    COUPON_BOXES.forEach(box => {
      $(box.button).onclick = () => applyCoupon(box);
      $(box.input).onkeydown = e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!$(box.button).disabled) applyCoupon(box);
      };
    });

    // Delivery check as the pincode changes
    if ($('#chkPincode')) $('#chkPincode').addEventListener('input', checkCheckoutPincode);

    // Payment method choice
    $$('.payment-method-option').forEach(opt => {
      opt.addEventListener('click', () => {
        $$('.payment-method-option').forEach(o => o.classList.toggle('selected', o === opt));
        refreshShippingQuote();
      });
    });

    // Checkout Form Submit
    $('#fullCheckoutForm').onsubmit = async e => {
      e.preventDefault();
      if (!State.cart.length) {
        toast('Your cart is empty.');
        return;
      }
      if ($('#chkCouponInput').value.trim()) {
        toast('Press APPLY to use your coupon, or clear the box to order without it.');
        $('#chkCouponInput').focus();
        return;
      }
      if (!/^[1-9]\d{5}$/.test($('#chkPincode').value.replace(/\s/g, ''))) {
        toast('Please enter a valid 6-digit pincode.');
        $('#chkPincode').focus();
        return;
      }
      if (couponOutdated()) {
        await refreshCoupon();
        toast('Your cart total has changed. Please check it and order again.');
        return;
      }

      try {
        const stockCheck = await publicApiFetch('/api/products/check-stock', {
          method: 'POST',
          body: JSON.stringify(
            State.cart.map(line => ({
              productId: String(line.id),
              size: line.size || undefined,
              color: line.color || undefined,
              qty: Number(line.qty || 1)
            }))
          )
        });
        if (stockCheck && stockCheck.allAvailable === false) {
          const failed = (stockCheck.items || []).find(it => !it.available);
          toast(
            failed
              ? failed.reason || 'One of the items in your cart is out of stock.'
              : 'Some items in your cart are out of stock.'
          );
          return;
        }
      } catch (err) {
        if (err && err.code === 'BAD_REQUEST') {
          toast(err.message || 'Invalid cart items.');
          return;
        }
      }

      const paymentMethod = selectedPaymentMethod();
      try {
        const orderRes = await customerApiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            originStore: STORE_SLUG,
            customerName: $('#chkName').value.trim(),
            customerEmail: $('#chkEmail').value.trim(),
            customerPhone: $('#chkPhone').value.trim(),
            shippingAddress: {
              line1: $('#chkAddress').value.trim(),
              city: $('#chkCity').value.trim(),
              state: $('#chkState').value.trim(),
              postalCode: $('#chkPincode').value.trim(),
              country: 'India'
            },
            paymentMethod,
            couponCode: State.appliedCoupon && State.appliedCoupon.code ? State.appliedCoupon.code : undefined,
            affiliate: currentReferral(),
            expectedSubtotal: shownSubtotal(),
            items: State.cart.map(line => ({
              productId: String(line.id),
              size: line.size || undefined,
              color: line.color || undefined,
              qty: Number(line.qty || 1),
              originStore: STORE_SLUG
            }))
          })
        });

        State.lastCheckout = orderRes;
        State.cart = [];
        State.appliedCoupon = null;
        persistState();
        cartApiFetch('/api/cart', { method: 'DELETE' }).catch(() => {});

        const primaryOrder = (orderRes.orders && orderRes.orders[0]) || { id: orderRes.checkoutId, orderNumber: orderRes.checkoutId };
        const orderLabel = `Order #${primaryOrder.orderNumber || primaryOrder.id}`;
        if (paymentMethod === 'ONLINE') {
          let paid = false;
          try {
            paid = await payOnline(orderRes.checkoutId);
          } catch (err) {
            toast(err.message || 'Payment could not be completed.');
          }
          if (paid) markCheckoutPaid(orderRes.checkoutId);
          toast(paid ? `${orderLabel} confirmed. Payment received!` : paymentNotCompletedText(primaryOrder));
        } else {
          toast(`${orderLabel} placed! Pay on delivery.`);
        }
        navigateTo(`#/order-confirmation/${primaryOrder.id}`);
      } catch (err) {
        if (err.code === 'PRICE_CHANGED') await refreshCartPrices().catch(() => {});
        toast(err.message || 'Failed to place order.');
      }
    };

    // Tracking search form
    $('#trackOrderForm').onsubmit = e => {
      e.preventDefault();
      const id = $('#trackInput').value.trim();
      navigateTo(`#/track/${id}`);
    };

    // Newsletter form
    $('#newsletterForm').onsubmit = async e => {
      e.preventDefault();
      const form = $('#newsletterForm');
      const email = form.querySelector('input').value.trim();
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await publicApiFetch('/api/newsletter', {
          method: 'POST',
          body: JSON.stringify({ email, store: STORE_SLUG })
        });
        toast("You're enrolled in the Dream Moto Rider's Club! Ride safe.");
        form.reset();
      } catch (err) {
        toast(err.message || 'Could not subscribe right now. Please try again.');
      } finally {
        button.disabled = false;
      }
    };

    // Contact form
    $('#contactForm').onsubmit = async e => {
      e.preventDefault();
      const form = $('#contactForm');
      const inputs = form.querySelectorAll('input');
      const textarea = form.querySelector('textarea');
      const name = inputs[0]?.value.trim() || '';
      const email = inputs[1]?.value.trim() || '';
      const subject = inputs[2]?.value.trim() || 'General Inquiry';
      const message = textarea?.value.trim() || '';
      try {
        await publicApiFetch('/api/contact', {
          method: 'POST',
          body: JSON.stringify({ store: STORE_SLUG, name, email, subject, message })
        });
        toast('Your message has reached our rider support team. Expect a reply within 24 hours.');
        form.reset();
      } catch (err) {
        toast(err.message || 'Unable to send message right now.');
      }
    };


  }

  // =========================================================================
  // ACTIONS: CART & WISHLIST
  // =========================================================================
  // A size or colour the product really has; anything else is left out of the order.
  function realOption(product, kind, value) {
    if (!value || !product) return value || undefined;
    return detailOptions(product)[kind].includes(String(value)) ? value : undefined;
  }

  async function addToCart(productId, size, color, qty = 1, showToast = true) {
    const product = DB.getProduct(productId);
    size = realOption(product, 'sizes', size);
    color = realOption(product, 'colors', color);
    try {
      const updated = await cartApiFetch('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          productId: String(productId),
          size,
          color,
          qty: Number(qty || 1),
          store: STORE_SLUG
        })
      });
      syncServerCart(updated);
      if (showToast) toast(`${product ? product.name : 'Item'} added to cart`);
    } catch (err) {
      toast(err.message || 'Failed to add to cart');
    }
  }

  async function updateCartLineQty(id, size, delta) {
    const line = State.cart.find(i => String(i.id) === String(id) && i.size === size);
    if (!line || !line.itemId) return;
    try {
      const updated = await cartApiFetch(`/api/cart/items/${encodeURIComponent(line.itemId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ qty: Number(line.qty || 1) + delta })
      });
      syncServerCart(updated);
    } catch (err) {
      toast(err.message || 'Failed to update cart');
    }
  }

  async function removeCartLine(id, size) {
    const line = State.cart.find(i => String(i.id) === String(id) && i.size === size);
    if (!line || !line.itemId) return;
    try {
      const updated = await cartApiFetch(`/api/cart/items/${encodeURIComponent(line.itemId)}`, {
        method: 'DELETE'
      });
      syncServerCart(updated);
      toast('Item removed from cart');
    } catch (err) {
      toast(err.message || 'Failed to remove item');
    }
  }

  async function toggleWishlist(productId) {
    const prodId = String(productId);
    const p = DB.getProduct(prodId);
    if (getCustomerToken()) {
      try {
        const res = await customerApiFetch('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId: prodId, store: STORE_SLUG })
        }, true);
        const serverIds = extractWishlistIds(res);
        if (serverIds.length || Array.isArray(res)) {
          State.wishlist = serverIds;
          toast(serverIds.includes(prodId) ? `${p ? p.name : 'Item'} saved to wishlist` : `${p ? p.name : 'Item'} removed from wishlist`);
        } else {
          const exists = State.wishlist.includes(prodId);
          State.wishlist = exists ? State.wishlist.filter(id => id !== prodId) : [...State.wishlist, prodId];
          toast(exists ? `${p ? p.name : 'Item'} removed from wishlist` : `${p ? p.name : 'Item'} saved to wishlist`);
        }
        persistState();
        if (State.currentRoute === 'wishlist') renderWishlistPage();
      } catch (err) {
        toast(err.message || 'Failed to update wishlist');
      }
      return;
    }

    if (!p) return;
    localStorage.setItem(GUEST_WISH_KEY, '1');
    if (State.wishlist.includes(prodId)) {
      State.wishlist = State.wishlist.filter(id => id !== prodId);
      toast(`${p.name} removed from wishlist`);
    } else {
      State.wishlist.push(prodId);
      toast(`${p.name} saved to wishlist`);
    }
    persistState();
    if (State.currentRoute === 'wishlist') renderWishlistPage();
  }

  function resetShopFilters() {
    State.shopCategory = 'All';
    State.shopSearch = '';
    State.shopMinPrice = 0;
    State.shopMaxPrice = Infinity;
    State.shopMinRating = 0;
    State.shopInStockOnly = false;
    State.shopSort = 'featured';

    $('#searchInput').value = '';
    $('#minPriceInput').value = '';
    $('#maxPriceInput').value = '';
    $('#inStockOnlyCheckbox').checked = false;
    $('input[name=ratingFilter][value="0"]').checked = true;
    $('#shopSortSelect').value = 'featured';
    renderShopPage();
  }

  // =========================================================================
  // ADMIN MODALS & ACTIONS
  // =========================================================================

  /** Small to large: "Pack of 2" before "Pack of 10", S before XL. Other text keeps its order. */
  const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL'];
  function sortSizes(sizes) {
    const rank = (s) => {
      const letter = SIZE_ORDER.indexOf(String(s).trim().toUpperCase());
      if (letter >= 0) return letter;
      const n = String(s).match(/\d+(\.\d+)?/);
      return n ? 100 + Number(n[0]) : 10000;
    };
    return [...sizes].sort((a, b) => rank(a) - rank(b));
  }

  /** The API returns variants in no fixed order, so colours are listed A–Z. */
  function sortColors(colors) {
    return [...colors].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  }

  // Size / colour choices come from the product's variants when it has any.
  function detailOptions(product) {
    const uniq = arr => Array.from(new Set(arr.filter(v => v != null && String(v).trim() !== '').map(String)));
    const vs = Array.isArray(product.variants) ? product.variants : [];
    if (vs.length) return { sizes: sortSizes(uniq(vs.map(v => v.size))), colors: sortColors(uniq(vs.map(v => v.color))) };
    return { sizes: sortSizes(uniq(product.sizes || [])), colors: uniq(product.colors || []) };
  }

  function findDetailVariant(product, size, color) {
    const vs = Array.isArray(product.variants) ? product.variants : [];
    const fits = (val, sel) => val == null || val === '' || val === sel;
    return vs.find(v => fits(v.size, size) && fits(v.color, color)) || null;
  }

  // Selected when the page opens: the smallest size in stock, cheapest colour first.
  function defaultDetailVariant(product, opts) {
    const vs = Array.isArray(product.variants) ? product.variants : [];
    const inStock = vs.filter(v => Number(v.stock || 0) > 0);
    const price = v => Number(v.price != null && v.price !== '' ? v.price : product.price);
    return (inStock.length ? inStock : vs).slice().sort((a, b) =>
      opts.sizes.indexOf(a.size) - opts.sizes.indexOf(b.size) || price(a) - price(b))[0] || null;
  }

  // Not every colour comes in every size. When the pair does not exist or is
  // sold out, move the other choice to the first one that is available.
  function selectDetailOption(kind, value) {
    const product = State.currentDetailProduct;
    if (kind === 'size') State.selectedDetailSize = value;
    else State.selectedDetailColor = value;
    if (!product) return;
    if (!detailSelectionInStock()) {
      const opts = detailOptions(product);
      const pair = other => kind === 'size' ? [value, other] : [other, value];
      const other = (kind === 'size' ? opts.colors : opts.sizes).find(o => {
        const v = findDetailVariant(product, ...pair(o));
        return v && Number(v.stock || 0) > 0;
      });
      if (other !== undefined) [State.selectedDetailSize, State.selectedDetailColor] = pair(other);
    }
    renderDetailChips(product);
    updateDetailStockBadge(product);
  }

  function renderDetailChips(product) {
    const opts = detailOptions(product);
    // Redrawing replaces the clicked button, so put keyboard focus back on it.
    const focused = document.activeElement;
    const attr = focused && ['data-size-val', 'data-color-val'].find(a => focused.hasAttribute(a));
    const focusedValue = attr && focused.getAttribute(attr);

    $('#detailColorChips').innerHTML = opts.colors.length
      ? opts.colors.map(c => detailChipHTML(product, 'color', c, State.selectedDetailColor)).join('')
      : `<span style="font-size:12px; color:#888;">Standard Colorway</span>`;
    $('#detailSizeChips').innerHTML = opts.sizes.length
      ? opts.sizes.map(s => detailChipHTML(product, 'size', s, State.selectedDetailSize)).join('')
      : `<button class="chip-btn active" data-size-val="One Size">One Size</button>`;

    // Packs are not a size: name them so, without the size guide link.
    const packs = opts.sizes.length > 0 && opts.sizes.every(s => /^(pack|set)\b/i.test(s));
    const group = $('#detailSizeChips').closest('.variant-selector-group');
    const title = group && group.querySelector('.variant-title');
    if (title) {
      if (!title.dataset.label) title.dataset.label = title.textContent;
      title.textContent = packs ? 'PACK SIZE' : title.dataset.label;
      const guide = group.querySelector('a');
      if (guide) guide.style.display = packs ? 'none' : '';
    }

    if (attr) {
      const again = $$('.chip-btn').find(b => b.getAttribute(attr) === focusedValue);
      if (again) again.focus({ preventScroll: true });
    }
  }

  function detailChipHTML(product, kind, value, selected) {
    const vs = Array.isArray(product.variants) ? product.variants : [];
    const withValue = vs.filter(v => v[kind] === value);
    // Sold, but not together with the other current choice: dimmed, still clickable.
    const pair = kind === 'size' ? findDetailVariant(product, value, State.selectedDetailColor)
      : findDetailVariant(product, State.selectedDetailSize, value);
    const otherOnly = vs.length > 0 && !(pair && Number(pair.stock || 0) > 0);
    const soldOut = withValue.length > 0 && withValue.every(v => Number(v.stock || 0) <= 0);
    const attr = kind === 'size' ? 'data-size-val' : 'data-color-val';
    const safe = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const label = kind === 'color' ? safe.replace(/(^|\s)[a-z]/g, c => c.toUpperCase()) : safe;
    return `<button class="chip-btn ${value === selected ? 'active' : ''}${otherOnly && !soldOut ? ' other-only' : ''}" aria-pressed="${value === selected}" ${attr}="${safe}"${soldOut ? ' disabled title="Out of stock" style="opacity:.4;text-decoration:line-through;cursor:not-allowed"' : ''}>${label}</button>`;
  }

  function detailSelectionInStock() {
    const product = State.currentDetailProduct;
    if (!product || !Array.isArray(product.variants) || !product.variants.length) return true;
    const match = findDetailVariant(product, State.selectedDetailSize, State.selectedDetailColor);
    return !!match && Number(match.stock || 0) > 0;
  }

  function updateDetailStockBadge(product) {
    const stockBadge = $('#detailStockBadge');
    if (!stockBadge || !product) return;
    let availStock = Number(product.stock || 0);
    let unavailableCombo = false;
    let price = Number(product.price);
    if (Array.isArray(product.variants) && product.variants.length) {
      const match = findDetailVariant(product, State.selectedDetailSize, State.selectedDetailColor);
      if (match && match.price != null && match.price !== '' && !Number.isNaN(Number(match.price))) price = Number(match.price);
      if (match) {
        availStock = Number(match.stock || 0);
      } else {
        availStock = 0;
        unavailableCombo = true;
      }
    }
    const old = Number(product.oldPrice || 0);
    $('#detailPrice').textContent = money(price);
    $('#detailOldPrice').textContent = old > price ? money(old) : '';
    $('#detailDiscount').textContent = old > price ? `${Math.round((1 - price / old) * 100)}% OFF` : '';
    $('#detailDiscount').hidden = !(old > price);
    ['#detailAddToCartBtn', '#detailBuyNowBtn'].forEach(sel => { if ($(sel)) $(sel).disabled = availStock <= 0; });
    if (availStock > 5) {
      stockBadge.className = 'stock-badge';
      stockBadge.textContent = `✓ In Stock (${availStock} units available)`;
    } else if (availStock > 0) {
      stockBadge.className = 'stock-badge low';
      stockBadge.textContent = `⚠ Only ${availStock} left in stock - Order soon`;
    } else {
      stockBadge.className = 'stock-badge out';
      stockBadge.textContent = unavailableCombo ? '✕ Out of Stock for selected Size & Color' : '✕ Out of Stock';
    }
  }

  // Confirmation Modal
  // Asks in the page. onConfirm may return a promise; if it fails the message is
  // shown and the question stays open.
  function askAction({ title, desc, fields = '', confirmLabel, keepLabel = 'Keep order', onConfirm }) {
    $('#confirmModalTitle').textContent = title;
    $('#confirmModalDesc').textContent = desc;
    $('#confirmModalFields').innerHTML = fields;
    $('#confirmModalError').textContent = '';
    $('#confirmKeepBtn').textContent = keepLabel;
    const btn = $('#confirmActionBtn');
    btn.textContent = confirmLabel;
    btn.disabled = false;
    btn.onclick = async () => {
      btn.disabled = true;
      $('#confirmModalError').textContent = '';
      try {
        await onConfirm();
        closeAllModalsAndDrawers();
      } catch (err) {
        $('#confirmModalError').textContent = err.message || 'Something went wrong. Please try again.';
        btn.disabled = false;
      }
    };
    openModal('#modalConfirm');
  }

  const CANCEL_REASONS = ['Changed my mind', 'Ordered by mistake', 'Found it cheaper', 'Delivery takes too long', 'Wrong address or item', 'Other'];
  const RETURN_REASONS = ['Damaged or faulty', 'Wrong item received', 'Does not fit', 'Not as described', 'No longer needed'];

  function reasonFields(reasons, notePlaceholder) {
    return `
      <div class="form-group" style="text-align:left; margin-bottom:12px;">
        <label for="askReason">REASON</label>
        <select id="askReason">${reasons.map(r => `<option>${r}</option>`).join('')}</select>
      </div>
      <div class="form-group" style="text-align:left; margin-bottom:16px;">
        <label for="askNote">DETAILS (OPTIONAL)</label>
        <textarea id="askNote" rows="3" maxlength="400" placeholder="${notePlaceholder}"></textarea>
      </div>`;
  }

  function askCancelOrder(order, onDone) {
    askAction({
      title: 'Cancel this order?',
      desc: `Order #${order.orderNumber || order.id}. ${order.paymentStatus === 'PAID' ? 'You have paid for it; our team will refund you to the way you paid.' : 'The items will be released.'}`,
      fields: reasonFields(CANCEL_REASONS, 'Anything we should know?'),
      confirmLabel: 'Yes, cancel order',
      onConfirm: async () => {
        const note = $('#askNote').value.trim();
        const cancelled = await customerApiFetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
          method: 'PATCH',
          body: JSON.stringify({ reason: $('#askReason').value + (note ? `: ${note}` : '') })
        }, true);
        toast('Order cancelled.');
        onDone(cancelled);
      }
    });
  }

  function askReturnOrder(order, onDone) {
    askAction({
      title: 'Return this order?',
      desc: `Order #${order.orderNumber || order.id}. We will check your request and email you the next steps.`,
      fields: reasonFields(RETURN_REASONS, 'Which item, and what is wrong with it?'),
      confirmLabel: 'Request return',
      onConfirm: async () => {
        await customerApiFetch(`/api/orders/${encodeURIComponent(order.id)}/return`, {
          method: 'POST',
          body: JSON.stringify({ reason: $('#askReason').value, details: $('#askNote').value.trim() || undefined })
        }, true);
        toast('Return requested. We will get back to you soon.');
        onDone();
      }
    });
  }

  async function downloadInvoice(order) {
    const res = await authFetch(`/api/orders/${encodeURIComponent(order.id)}/invoice`, {});
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new Error((json && json.message) || 'The invoice could not be downloaded.');
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await res.blob());
    link.download = `invoice-${order.orderNumber || order.id}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  const RETURN_TEXT = {
    REQUESTED: 'Return requested. We are checking it.',
    APPROVED: 'Return approved. We will contact you about the pick-up.',
    REJECTED: 'Return not accepted.',
    COMPLETED: 'Return completed.'
  };

  // Initialize Application
  function init() {
    captureReferral();
    syncAdminIndicators();
    updateHeaderCounts();
    setupEventListeners();
    applySettings();
    handleRoute();
    hydratePublicStorefront();

    window.addEventListener('pageshow', syncAdminIndicators, { signal: lifetime.signal });
    window.addEventListener('storage', syncAdminIndicators, { signal: lifetime.signal });
    window.addEventListener(ADMIN_SESSION_EVENT, syncAdminIndicators, { signal: lifetime.signal });

    // Start flash sale timer tick
    const saleTimer = setInterval(() => {
      const ends = Number($('#homeFlashSaleBanner')?.dataset.ends || 0);
      if (!ends || !$('#timerSecs')) return;
      const left = Math.floor((ends - Date.now()) / 1000);
      if (left <= 0) {
        renderHomeFlashSale();
        // Normal prices again, once the server's one-minute cache has passed.
        setTimeout(() => {
          if (!lifetime.signal.aborted && State.currentRoute === 'home') hydratePublicStorefront();
        }, 61000);
        return;
      }
      const two = n => String(n).padStart(2, '0');
      $('#timerHours').textContent = two(Math.floor(left / 3600));
      $('#timerMins').textContent = two(Math.floor((left % 3600) / 60));
      $('#timerSecs').textContent = two(left % 60);
    }, 1000);
    lifetime.signal.addEventListener('abort', () => clearInterval(saleTimer));
  }

  // Expose API for external scripts & tests
  window.App = {
    State,
    DB: window.DB,
    navigateTo,
    renderHomePage,
    renderShopPage,
    renderCategoriesPage,
    renderProductDetailPage,
    renderWishlistPage,
    renderCartPage,
    renderDrawerCart,
    renderCheckoutPage,
    renderOrderConfirmationPage,
    renderTrackOrderPage,
    renderAccountPage,
    toast
  };

  // Boot on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
