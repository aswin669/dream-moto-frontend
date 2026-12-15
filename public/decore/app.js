// Dream Decore Complete Storefront & Admin Dashboard Controller (Dzone Child Website)
// Fully reactive, hash-routed single page application

(function () {
  'use strict';

  const DB = window.DB;

  // Catalog (categories + products) hydration state for the public storefront
  let catalogStatus = 'loading'; // 'loading' | 'ready' | 'error'
  const CATALOG_MAX_ATTEMPTS = 2;
  const CATALOG_RETRY_DELAY_MS = 1500;

  // Helper selector shortcuts
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  const API_BASE_URL = 'https://dzone-backend.onrender.com';
  const STORE_SLUG = 'dream-decore';
  const ADMIN_TOKEN_KEY = 'dzone_admin_token';
  const ADMIN_USER_KEY = 'dzone_admin_user';
  const ADMIN_REFRESH_KEY = 'dzone_admin_refresh';
  const ADMIN_SESSION_EVENT = 'dzone:admin-session-change';
  const CUSTOMER_TOKEN_KEY = 'dzone_customer_token';
  const CUSTOMER_USER_KEY = 'dzone_customer_user';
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

  async function cartApiFetch(path, options = {}, includeGuestHeader = true) {
    const headers = Object.assign({}, options.headers || {});
    const token = getCustomerToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (includeGuestHeader || !token) headers['x-cart-id'] = getGuestCartId();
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

  function syncServerCart(serverCart) {
    if (!serverCart || !Array.isArray(serverCart.items)) return;
    State.cart = serverCart.items.map(it => {
      if (it.product && !DB.getProduct(it.productId)) {
        DB.data.products.push(it.product);
      }
      return {
        itemId: it.id,
        id: it.productId,
        size: it.size || 'Standard',
        color: it.color || 'Default',
        qty: Number(it.qty || 1),
        unitPrice: it.unitPrice
      };
    });
    persistState();
    if (State.currentRoute === 'cart') renderCartPage();
  }

  function getCustomerToken() {
    return localStorage.getItem(CUSTOMER_TOKEN_KEY);
  }

  function setCustomerSession(data) {
    localStorage.setItem(CUSTOMER_TOKEN_KEY, data.accessToken);
    localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(data.user || null));
    State.user = data.user || State.user;
    localStorage.setItem('dd-user', JSON.stringify(State.user));
  }

  function clearCustomerSession() {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_USER_KEY);
  }

  async function customerApiFetch(path, options = {}, requireAuth = false) {
    const token = getCustomerToken();
    if (requireAuth && !token) {
      const err = new Error('Please sign in to continue.');
      err.status = 401;
      err.code = 'UNAUTHORIZED';
      throw err;
    }
    const headers = Object.assign({}, options.headers || {});
    if (token) headers['Authorization'] = `Bearer ${token}`;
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

  function setAdminSession(data) {
    localStorage.setItem(ADMIN_TOKEN_KEY, data.accessToken);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.user || null));
    if (data.refreshToken) {
      localStorage.setItem(ADMIN_REFRESH_KEY, data.refreshToken);
    } else {
      localStorage.removeItem(ADMIN_REFRESH_KEY);
    }
    State.adminUser = data.user || null;
    syncAdminIndicators();
    window.dispatchEvent(new Event(ADMIN_SESSION_EVENT));
  }

  async function clearAdminSession() {
    const refreshToken = localStorage.getItem(ADMIN_REFRESH_KEY);
    const accessToken = localStorage.getItem(ADMIN_TOKEN_KEY);

    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    localStorage.removeItem(ADMIN_REFRESH_KEY);
    State.adminUser = null;
    window._dzoneDashboardData = null;

    ['dzone_admin_token', 'dzone_admin_refresh', 'accessToken', 'refreshToken'].forEach(name => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;`;
    });

    syncAdminIndicators();
    window.dispatchEvent(new Event(ADMIN_SESSION_EVENT));

    if (refreshToken || accessToken) {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        const res = await fetch(`${API_BASE_URL}/api/admin/auth/logout`, {
          method: 'POST',
          headers,
          body: JSON.stringify(refreshToken ? { refreshToken } : {})
        });
        return res.ok;
      } catch {
        return false;
      }
    }
    return true;
  }

  async function adminApiFetch(path, options = {}) {
    const token = getAdminToken();
    if (!token) {
      const err = new Error('Admin authentication required.');
      err.status = 401;
      throw err;
    }
    const headers = Object.assign({}, options.headers || {}, {
      'Authorization': `Bearer ${token}`
    });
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

  async function hydratePublicStorefront() {
    let attempt = 0;
    for (;;) {
      attempt += 1;
      try {
        const [cats, prods] = await Promise.all([
          publicApiFetch(`/api/categories?store=${encodeURIComponent(STORE_SLUG)}`),
          publicApiFetch(`/api/products?store=${encodeURIComponent(STORE_SLUG)}&limit=50`)
        ]);
        if (Array.isArray(cats)) DB.data.categories = cats;
        if (Array.isArray(prods)) DB.data.products = prods;
        catalogStatus = 'ready';
        break;
      } catch (err) {
        console.error(`[storefront] catalog load failed (attempt ${attempt}/${CATALOG_MAX_ATTEMPTS})`, err);
        if (attempt >= CATALOG_MAX_ATTEMPTS) {
          catalogStatus = 'error';
          break;
        }
        catalogStatus = 'loading';
        rerenderCurrentView();
        await new Promise(resolve => setTimeout(resolve, CATALOG_RETRY_DELAY_MS));
      }
    }

    try {
      const [serverCart, serverWish, flashSales, deals, storeSettings, banners] = await Promise.all([
        cartApiFetch('/api/cart').catch(() => null),
        getCustomerToken() ? customerApiFetch(`/api/wishlist?store=${encodeURIComponent(STORE_SLUG)}`, {}, true).catch(() => null) : Promise.resolve(null),
        publicApiFetch(`/api/marketing/flash-sales?store=${encodeURIComponent(STORE_SLUG)}`).catch(() => null),
        publicApiFetch(`/api/marketing/deals?store=${encodeURIComponent(STORE_SLUG)}`).catch(() => null),
        publicApiFetch(`/api/settings?store=${encodeURIComponent(STORE_SLUG)}`).catch(() => null),
        publicApiFetch(`/api/marketing/banners?store=${encodeURIComponent(STORE_SLUG)}`).catch(() => null)
      ]);
      if (Array.isArray(flashSales)) DB.data.flashSales = flashSales;
      if (Array.isArray(deals)) {
        DB.data.deals = deals;
        DB.data.limitedDeals = deals;
      }
      if (Array.isArray(banners)) DB.data.banners = banners;
      if (storeSettings && typeof storeSettings === 'object') {
        DB.data.settings = Object.assign({}, DB.data.settings || {}, storeSettings);
      }
      if (serverCart) syncServerCart(serverCart);
      if (serverWish) {
        State.wishlist = extractWishlistIds(serverWish);
        persistState();
      }
      updateHeaderCounts();
    } catch (err) {
      console.error('[storefront] secondary data load failed', err);
    }

    rerenderCurrentView();
  }

  // Application State
  const State = {
    cart: JSON.parse(localStorage.getItem('dd-cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('dd-wish') || '[]'),
    appliedCoupon: JSON.parse(localStorage.getItem('dd-coupon') || 'null'),
    user: JSON.parse(localStorage.getItem('dd-user') || JSON.stringify((window.DB && window.DB.currentUser) ? window.DB.currentUser : { id: 101, name: 'Meera Nair', email: 'meera.interiors@gmail.com', phone: '+91 98801 44556', role: 'customer' })),
    adminUser: JSON.parse(localStorage.getItem(ADMIN_USER_KEY) || 'null'),
    currentRoute: '',
    selectedDetailSize: null,
    selectedDetailColor: null,
    detailQty: 1,
    activeAdminPage: 'dashboard',
    shopCategory: 'All',
    shopSearch: '',
    shopSort: 'featured',
    shopMinPrice: 0,
    shopMaxPrice: 30000,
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
    localStorage.setItem('dd-cart', JSON.stringify(State.cart));
    localStorage.setItem('dd-wish', JSON.stringify(State.wishlist));
    localStorage.setItem('dd-coupon', JSON.stringify(State.appliedCoupon));
    localStorage.setItem('dd-user', JSON.stringify(State.user));
    updateHeaderCounts();
  }

  function updateHeaderCounts() {
    const cartTotalCount = State.cart.reduce((sum, item) => sum + item.qty, 0);
    const cartCountEl = $('#cartCount');
    const drawerCartCountEl = $('#drawerCartCount');
    const wishCountEl = $('#wishCount');

    if (cartCountEl) cartCountEl.textContent = cartTotalCount;
    if (drawerCartCountEl) drawerCartCountEl.textContent = `(${cartTotalCount})`;
    if (wishCountEl) wishCountEl.textContent = State.wishlist.length;

    // Admin sidebar counter badges
    if ($('#navProdCount')) $('#navProdCount').textContent = DB.getProducts().length;
    if ($('#navCatCount')) $('#navCatCount').textContent = DB.getCategories().length;
    if ($('#navOrderCount')) $('#navOrderCount').textContent = DB.getOrders().length;
    if ($('#navCustCount')) $('#navCustCount').textContent = DB.getCustomers().length;
    if ($('#navReviewCount')) $('#navReviewCount').textContent = DB.getReviews().length;
  }

  // Drawers and Modal Controls
  function openOverlay() {
    $('#overlay').classList.add('show');
  }
  function closeAllModalsAndDrawers() {
    $('#overlay').classList.remove('show');
    $$('.drawer').forEach(d => d.classList.remove('open'));
    $$('.modal').forEach(m => m.classList.remove('show'));
    if ($('#adminNoticeDropdown')) $('#adminNoticeDropdown').classList.remove('show');
    if ($('#adminSearchResults')) $('#adminSearchResults').classList.remove('show');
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
      switchToAdminMode(path);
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
      renderProductDetailPage(param || 101);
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
    $('#adminRoot').classList.remove('active');
    $('#storeRoot').style.display = 'block';
    syncAdminIndicators();
  }

  function renderAdminLoginGate(container, targetPage) {
    if (!container) return;
    container.innerHTML = `
      <div style="max-width:420px; margin:60px auto; background:#141414; border:1px solid #262626; border-radius:12px; padding:28px;">
        <p class="eyebrow red-text">ADMIN AUTHENTICATION</p>
        <h2 style="font:800 24px var(--display); margin:4px 0 8px;">SIGN IN TO <em>ADMIN</em></h2>
        <p style="color:#888; font-size:13px; margin-bottom:18px;">Authenticate with your D-Zone ADMIN account to manage ${STORE_SLUG} categories.</p>
        <div id="adminGateError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:14px;"></div>
        <form id="adminGateLoginForm" style="display:flex; flex-direction:column; gap:14px;">
          <div class="form-group">
            <label>ADMIN EMAIL *</label>
            <input id="adminGateEmail" type="email" required placeholder="admin@dzone.local">
          </div>
          <div class="form-group">
            <label>PASSWORD *</label>
            <input id="adminGatePassword" type="password" required placeholder="••••••••">
          </div>
          <button class="btn btn-red" type="submit" id="adminGateSubmitBtn">SIGN IN ↗</button>
        </form>
      </div>
    `;

    $('#adminGateLoginForm').onsubmit = async e => {
      e.preventDefault();
      const btn = $('#adminGateSubmitBtn');
      const errBox = $('#adminGateError');
      errBox.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'SIGNING IN...';
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: $('#adminGateEmail').value.trim(),
            password: $('#adminGatePassword').value
          })
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.status !== 'success' || !json.data || !json.data.accessToken) {
          throw new Error((json && (json.message || json.error)) || `Login failed (${res.status})`);
        }
        setAdminSession(json.data);
        toast(`Signed in as ${json.data.user?.name || json.data.user?.email || 'Admin'}.`);
        renderAdminPage(targetPage);
      } catch (err) {
        errBox.textContent = err.message || 'Login failed.';
        errBox.style.display = 'block';
      } finally {
        btn.disabled = false;
        btn.textContent = 'SIGN IN ↗';
      }
    };
  }

  function switchToAdminMode(path) {
    $('#storeRoot').style.display = 'none';
    $('#adminRoot').classList.add('active');

    // Parse subroute (e.g. admin/products -> products)
    const parts = path.split('/');
    const subPage = parts[1] || 'dashboard';
    State.activeAdminPage = subPage;

    // Highlight admin sidebar item
    $$('.admin-nav-item').forEach(item => {
      const page = item.getAttribute('data-admin-page');
      item.classList.toggle('active', page === subPage);
    });

    if (!isAdminTokenActive()) {
      clearAdminSession();
      if ($('#adminContent')) $('#adminContent').innerHTML = '';
      renderAdminLoginGate($('#adminContent'), subPage);
    } else {
      renderAdminPage(subPage);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // =========================================================================
  // PUBLIC STOREFRONT RENDERING
  // =========================================================================

  // 1. Home Page Rendering
  function renderHomePage() {
    renderHomeFeatured();
    renderHomeFlashSale();
    renderHomeTestimonials();
  }

  function renderHomeFeatured() {
    const grid = $('#featuredProductGrid');
    if (!grid) return;
    const pendingHTML = catalogStateHTML();
    if (pendingHTML) {
      grid.innerHTML = pendingHTML;
      return;
    }
    const products = DB.getProducts();
    let list = products.slice(0, 8);

    if (State.shopSort === 'low') list.sort((a, b) => a.price - b.price);
    else if (State.shopSort === 'high') list.sort((a, b) => b.price - a.price);
    else if (State.shopSort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));

    grid.innerHTML = list.map(p => createProductCardHTML(p)).join('');
  }

  function renderHomeFlashSale() {
    const container = $('#homeFlashSaleBanner');
    if (!container) return;
    const sales = DB.getFlashSales().filter(s => s && s.isActive !== false);
    const sale = sales[0];
    const deals = (DB.data.deals || DB.getLimitedDeals() || []).filter(d => d && d.isActive !== false);

    if (!sale && !deals.length) {
      container.innerHTML = '';
      return;
    }

    let flashHtml = '';
    if (sale) {
      const endMs = sale.endTime ? new Date(sale.endTime).getTime() : Date.now() + 18 * 3600000;
      const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const secs = String(diffSec % 60).padStart(2, '0');
      flashHtml = `
      <div style="background:linear-gradient(135deg, #240c0f, #121212); border:1px solid #451216; padding:30px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px;">
        <div>
          <span style="background:var(--red); color:#fff; font-size:10px; font-weight:800; padding:4px 8px; letter-spacing:1.5px;">⚡ LIMITED TIME FLASH DROP</span>
          <h3 style="font:800 36px var(--display); margin:10px 0 6px;">${(sale.name || 'FLASH SALE').toUpperCase()}</h3>
          <p style="color:#aaa; font-size:13px; margin:0;">Save up to <strong style="color:#fff;">${sale.discountPercent}% OFF</strong> on select architectural lamps, walnut furniture & studio racks.</p>
        </div>
        <div style="display:flex; align-items:center; gap:20px;">
          <div style="display:flex; gap:10px; font-family:var(--display); text-align:center;">
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerHours">${hrs}</b><br><small style="font-size:9px; color:#888;">HOURS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerMins">${mins}</b><br><small style="font-size:9px; color:#888;">MINS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:var(--red);" id="timerSecs">${secs}</b><br><small style="font-size:9px; color:#888;">SECS</small></div>
          </div>
          <a href="#/shop" class="btn btn-red">GRAB DEAL ↗</a>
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
              const title = p ? p.name : 'Limited Drop';
              const img = p && Array.isArray(p.images) && p.images[0] ? p.images[0] : (p?.image || '');
              const pct = d.originalPrice > 0 ? Math.round(((d.originalPrice - d.dealPrice) / d.originalPrice) * 100) : 0;
              return `
                <a href="#/product/${d.productId}" style="background:#141414; border:1px solid #2a2a2a; padding:14px; display:flex; flex-direction:column; gap:8px; text-decoration:none; color:inherit;">
                  ${img ? `<img src="${img}" alt="${title}" style="width:100%; height:130px; object-fit:cover;">` : ''}
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="background:var(--red); color:#fff; font-size:9px; font-weight:800; padding:2px 6px;">${pct > 0 ? `${pct}% OFF` : 'HOT DEAL'}</span>
                    <small style="color:#888; font-size:10px;">Ends ${d.endTime ? new Date(d.endTime).toLocaleDateString('en-IN') : 'Soon'}</small>
                  </div>
                  <b style="font-size:13px; color:#fff;">${title}</b>
                  <div style="display:flex; align-items:baseline; gap:8px;">
                    <b style="font-size:16px; color:#4ade80;">${money(d.dealPrice)}</b>
                    <span style="font-size:12px; color:#777; text-decoration:line-through;">${money(d.originalPrice)}</span>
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
          author: r.authorName || r.user?.name || r.customer?.name || r.customerName || 'Verified Client',
          role: r.product?.name || 'Verified Buyer',
          city: r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'India',
          avatar: ''
        }));
      }
    } catch {
      /* fallback to static testimonials */
    }
    if (!list.length) list = DB.data.testimonials || [];
    container.innerHTML = list.map(t => {
      const rating = t.rating || 5;
      const initials = (t.author || 'C').slice(0, 1).toUpperCase();
      return `
      <div style="background:#141414; border:1px solid #282828; padding:24px; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="stars" style="margin-bottom:12px;">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
          <p style="color:#ccc; font-size:13px; line-height:1.7; font-style:italic; margin:0 0 20px;">"${t.text}"</p>
        </div>
        <div style="display:flex; align-items:center; gap:12px; border-top:1px solid #222; padding-top:14px;">
          ${t.avatar
            ? `<img src="${t.avatar}" style="width:42px; height:42px; border-radius:50%; object-fit:cover;" alt="${t.author}">`
            : `<div style="width:42px; height:42px; border-radius:50%; background:#d4a853; color:#000; display:flex; align-items:center; justify-content:center; font-weight:800;">${initials}</div>`}
          <div>
            <b style="font-size:13px; display:block;">${t.author}</b>
            <span style="font-size:11px; color:#888;">${t.role} • ${t.city}</span>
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
      summary.textContent = `Showing ${list.length} product${list.length === 1 ? '' : 's'}${State.shopCategory !== 'All' ? ` in ${State.shopCategory}` : ''}${State.shopSearch ? ` for "${State.shopSearch}"` : ''}`;
    }

    // Active chips
    if (chips) {
      const activeChips = [];
      if (State.shopCategory !== 'All') {
        activeChips.push(`<span class="filter-pill">Category: ${State.shopCategory} <button data-clear-cat>✕</button></span>`);
      }
      if (State.shopSearch) {
        activeChips.push(`<span class="filter-pill">Search: "${State.shopSearch}" <button data-clear-search>✕</button></span>`);
      }
      if (State.shopMinPrice > 0 || State.shopMaxPrice < 30000) {
        activeChips.push(`<span class="filter-pill">Price: ₹${State.shopMinPrice} - ₹${State.shopMaxPrice} <button data-clear-price>✕</button></span>`);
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
          <button class="btn btn-red" id="resetEmptyFiltersBtn" style="margin-top:14px;">RESET ALL FILTERS ↗</button>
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
            <img src="${c.image || ''}" style="width:100%; height:100%; object-fit:cover;" alt="${c.name}">
            <span style="position:absolute; top:12px; left:12px; background:#090909dd; border:1px solid #444; padding:4px 8px; font-size:10px; font-weight:800;">${count} PRODUCTS</span>
          </div>
          <div style="padding:22px;">
            <div style="font-size:28px; margin-bottom:8px;">${c.icon}</div>
            <h3 style="font:800 28px var(--display); margin:0 0 8px;">${c.name.toUpperCase()}</h3>
            <p style="color:#aaa; font-size:12px; line-height:1.6; margin:0 0 16px;">${c.description}</p>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:20px;">
              ${(c.subcategories || []).map(sc => `<span style="background:#202020; border:1px solid #333; font-size:10px; padding:3px 7px; color:#bbb;">${sc}</span>`).join('')}
            </div>
            <a href="#/shop" class="btn btn-red" style="width:100%;" data-select-cat="${c.id}">EXPLORE ${c.name.toUpperCase()} ↗</a>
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
      } catch {
        product = DB.getProducts()[0];
      }
    }
    if (!product) return;

    const categoryName = (product.category && product.category.name) || product.category || 'Catalog';

    // Reset local selection
    State.currentDetailProduct = product;
    State.selectedDetailSize = product.sizes ? product.sizes[0] : 'Standard';
    State.selectedDetailColor = product.colors ? product.colors[0] : 'Default';
    State.detailQty = 1;

    // Breadcrumbs
    $('#detailBreadcrumbs').innerHTML = `
      <a href="#/">Home</a> <span>/</span> <a href="#/shop">Shop</a> <span>/</span> <a href="#/shop" data-select-cat="${product.categoryId || categoryName}">${categoryName}</a> <span>/</span> <span style="color:#fff;">${product.name}</span>
    `;

    // Gallery
    $('#detailMainImg').src = product.image;
    $('#detailMainImg').alt = product.name;
    $('#detailTag').textContent = product.tag || 'STUDIO CURATED';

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
    $('#detailSku').textContent = `SKU: ${product.sku || 'DD-' + product.id}`;
    $('#detailName').textContent = product.name;
    $('#detailStars').textContent = '★'.repeat(Math.round(product.rating)) + '☆'.repeat(5 - Math.round(product.rating));
    $('#detailRatingText').textContent = `${product.rating} (${product.ratingCount || 18} reviews)`;

    // Stock Badge
    updateDetailStockBadge(product);

    // Pricing
    $('#detailPrice').textContent = money(product.price);
    $('#detailOldPrice').textContent = money(product.old);
    $('#detailDiscount').textContent = `${product.discount}% OFF`;
    $('#detailDesc').textContent = product.description;

    // Color chips
    const colorChips = $('#detailColorChips');
    if (product.colors && product.colors.length) {
      colorChips.innerHTML = product.colors.map((c, i) => `
        <button class="chip-btn ${i === 0 ? 'active' : ''}" data-color-val="${c}">${c}</button>
      `).join('');
    } else {
      colorChips.innerHTML = `<span style="font-size:12px; color:#888;">Standard Colorway</span>`;
    }

    // Size chips
    const sizeChips = $('#detailSizeChips');
    if (product.sizes && product.sizes.length) {
      sizeChips.innerHTML = product.sizes.map((s, i) => `
        <button class="chip-btn ${i === 0 ? 'active' : ''}" data-size-val="${s}">${s}</button>
      `).join('');
    } else {
      sizeChips.innerHTML = `<button class="chip-btn active" data-size-val="One Size">One Size</button>`;
    }

    // Quantity
    $('#detailQtyVal').textContent = '1';

    // Wishlist state on detail
    const wishBtn = $('#detailWishBtn');
    const isSaved = State.wishlist.includes(product.id);
    wishBtn.textContent = isSaved ? '♥' : '♡';
    wishBtn.classList.toggle('saved', isSaved);

    // Specs Table
    const specsTable = $('#detailSpecsTable');
    if (product.specs) {
      specsTable.innerHTML = Object.entries(product.specs).map(([k, v]) => `
        <tr><td>${k}</td><td>${v}</td></tr>
      `).join('');
    } else {
      specsTable.innerHTML = `<tr><td>Certification</td><td>ECE 22.06 / CE Certified</td></tr>`;
    }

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
      reviews = DB.getReviews().filter(r => String(r.productId) === String(productId) && r.status === 'Approved');
    }

    if (!reviews.length) {
      listEl.innerHTML = `
        <div style="background:#141414; border:1px solid #282828; padding:30px; text-align:center; color:#888;">
          <p>No verified customer reviews yet for this model.</p>
          <small>Be the first to review this piece in your space!</small>
        </div>
      `;
      return;
    }

    listEl.innerHTML = reviews.map(r => {
      const reviewer = r.authorName || r.user?.name || r.customer?.name || r.customerName || r.author || 'Verified Client';
      const dateStr = r.date || (r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
      const rating = Math.max(1, Math.min(5, Number(r.rating) || 5));
      return `
      <div class="review-card">
        <div class="review-card-head">
          <div>
            <span class="reviewer-name">${reviewer}</span>
            <span style="background:#064e3b33; color:#4ade80; border:1px solid #05966944; font-size:9px; font-weight:800; padding:2px 6px; margin-left:8px;">VERIFIED CLIENT</span>
          </div>
          <span class="review-date">${dateStr}</span>
        </div>
        <div class="stars" style="font-size:12px; margin-bottom:6px;">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
        <h4 class="review-title">${r.title || ''}</h4>
        <p class="review-desc">${r.comment || ''}</p>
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
          <p>Tap the heart icon on any lighting fixture, furniture, or studio piece to save it for your project.</p>
          <a href="#/shop" class="btn btn-red" style="margin-top:14px;">EXPLORE GEAR ↗</a>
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
          <p>Add architectural lighting, furniture, and studio objects to get started.</p>
          <a href="#/shop" class="btn btn-red" style="margin-top:15px;">SHOP COLLECTION ↗</a>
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
            <span style="font-size:10px; color:#888; text-transform:uppercase;">${p.category}</span>
            <h4 style="font-size:14px; margin:4px 0;">${p.name}</h4>
            <p style="font-size:13px; font-weight:800; margin:4px 0 12px;">${money(p.price)} <span style="font-size:11px; color:#777; font-weight:normal;">(Size: ${line.size || 'M'}, Color: ${line.color || 'Standard'})</span></p>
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
      return sum + (p ? p.price * line.qty : 0);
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

    const shipping = subtotal >= settings.freeShippingThreshold || subtotal === 0 ? 0 : settings.standardShippingFee;
    const grandTotal = Math.max(0, subtotal - discount + shipping);

    updateCartSummaryDisplays(subtotal, discount, shipping, grandTotal);
    return { subtotal, discount, shipping, grandTotal };
  }

  function updateCartSummaryDisplays(subtotal, discount, shipping, grandTotal) {
    if ($('#cartSubtotal')) $('#cartSubtotal').textContent = money(subtotal);
    if ($('#cartDiscount')) $('#cartDiscount').textContent = `- ${money(discount)}`;
    if ($('#cartShipping')) $('#cartShipping').textContent = shipping === 0 ? 'FREE' : money(shipping);
    if ($('#cartGrandTotal')) $('#cartGrandTotal').textContent = money(grandTotal);

    // Also update drawers
    renderDrawerCart(subtotal, grandTotal);
  }

  function renderDrawerCart(subtotal, grandTotal) {
    const itemsEl = $('#cartItems');
    const footEl = $('#cartFoot');
    if (!itemsEl || !footEl) return;

    if (!State.cart.length) {
      itemsEl.innerHTML = `<div class="empty-state">Your studio bag is empty.<br>Explore curated pieces from Dream Decore.</div>`;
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
            <p style="font-size:12px; margin:0 0 10px;">${money(p.price)} <small style="color:#888;">(${line.size})</small></p>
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
      <a href="#/checkout" class="btn btn-red" style="width:100%;" onclick="document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('open')); document.getElementById('overlay').classList.remove('show');">PROCEED TO CHECKOUT ↗</a>
      <a href="#/cart" class="btn btn-secondary" style="width:100%; margin-top:8px;" onclick="document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('open')); document.getElementById('overlay').classList.remove('show');">VIEW FULL CART</a>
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
                <small style="color:#888;">Qty: ${line.qty} • Size: ${line.size}</small>
              </div>
            </div>
            <b>${money(p.price * line.qty)}</b>
          </div>
        `;
      }).join('');
    }

    if ($('#chkSubtotal')) $('#chkSubtotal').textContent = money(subtotal);
    if ($('#chkDiscount')) $('#chkDiscount').textContent = `- ${money(discount)}`;
    if ($('#chkShipping')) $('#chkShipping').textContent = shipping === 0 ? 'FREE' : money(shipping);
    if ($('#chkTotal')) $('#chkTotal').textContent = money(grandTotal);

    // Pre-populate default address if available
    const defaultAddr = (DB.data.addresses || []).find(a => a.isDefault);
    if (defaultAddr) {
      if ($('#chkName')) $('#chkName').value = defaultAddr.name;
      if ($('#chkPhone')) $('#chkPhone').value = defaultAddr.phone;
      if ($('#chkAddress')) $('#chkAddress').value = `${defaultAddr.line1}, ${defaultAddr.line2}`;
      if ($('#chkCity')) $('#chkCity').value = defaultAddr.city;
      if ($('#chkState')) $('#chkState').value = defaultAddr.state;
      if ($('#chkPincode')) $('#chkPincode').value = defaultAddr.pincode;
    }
  }

  // 8. Order Confirmation Page Rendering (Real API + recent checkout)
  async function renderOrderConfirmationPage(orderId) {
    let order = (State.lastCheckout && Array.isArray(State.lastCheckout.orders) && State.lastCheckout.orders.find(o => o.id === orderId || o.orderNumber === orderId)) || DB.getOrder(orderId);
    if (!order && orderId && getCustomerToken()) {
      try {
        order = await customerApiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {}, true);
      } catch {
        order = null;
      }
    }
    if (!order) return;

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
  }

  // 9. Order Tracking Page Rendering (Real API)
  async function renderTrackOrderPage(orderId) {
    const card = $('#trackingDetailsCard');
    if (!card) return;

    const targetId = (orderId || '').trim();
    let order = targetId
      ? ((State.lastCheckout && Array.isArray(State.lastCheckout.orders) && State.lastCheckout.orders.find(o => o.id === targetId || o.orderNumber === targetId)) || DB.getOrder(targetId))
      : null;

    if (!order && targetId) {
      card.innerHTML = '<div style="padding:24px; color:#aaa;">Loading order details...</div>';
      try {
        order = await publicApiFetch(`/api/orders/track/${encodeURIComponent(targetId)}`);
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

    if (!order) {
      card.innerHTML = `
        <div class="empty-state">
          <h3>No order found matching "${targetId}"</h3>
          <p>Enter a valid Order Number (e.g., DD-48291-A1) to view live order tracking.</p>
        </div>
      `;
      return;
    }

    const orderNum = order.orderNumber || order.id;
    const statusText = (order.orderStatus || 'CONFIRMED').toUpperCase();
    const addrObj = order.shippingAddress;
    const addrText = addrObj
      ? `${addrObj.line1 || ''}, ${addrObj.city || ''}, ${addrObj.state || ''} - ${addrObj.postalCode || ''}`
      : (order.customer && order.customer.address) || '—';

    if ($('#trackInput')) $('#trackInput').value = order.id;

    const tracking = order.tracking || {
      courier: 'BlueDart Express',
      awb: 'DZN-' + String(orderNum).replace(/[^A-Z0-9]/g, ''),
      currentStage: statusText === 'DELIVERED' ? 5 : 2,
      stages: [
        { name: 'Order Placed', time: order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Confirmed', done: true, desc: 'Order verified.' },
        { name: 'Confirmed & Packing', time: statusText, done: true, desc: 'Dispatched to warehouse.' },
        { name: 'In Transit', time: 'Pending', done: statusText === 'SHIPPED' || statusText === 'DELIVERED', desc: 'In transit to local facility.' },
        { name: 'Out for Delivery', time: 'Pending', done: statusText === 'DELIVERED', desc: 'Assigned to courier.' },
        { name: 'Delivered', time: 'Pending', done: statusText === 'DELIVERED', desc: 'Package delivery.' }
      ]
    };

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:20px; flex-wrap:wrap; gap:14px;">
        <div>
          <span class="status-pill status-${statusText.toLowerCase()}">${statusText}</span>
          <h3 style="font:800 28px var(--display); margin:8px 0 4px;">ORDER #${orderNum}</h3>
          <span style="font-size:12px; color:#aaa;">Carrier: <strong>${tracking.courier}</strong> • Payment: <strong style="color:var(--red);">${order.paymentStatus || 'PAID'}</strong></span>
        </div>
        <div style="text-align:right;">
          <b style="font-size:18px; color:#fff; display:block;">${money(order.total)}</b>
          <span style="font-size:11px; color:#888;">${order.createdAt ? new Date(order.createdAt).toLocaleDateString() : (order.orderDate || '')}</span>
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
                <h4>${stage.name}</h4>
                <p>${stage.desc || ''}</p>
                <div class="stage-time">${stage.time || '-'}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="margin-top:35px; padding-top:20px; border-top:1px solid #242424; font-size:12px; color:#aaa; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px;">
        <div><strong>Delivery Address:</strong> ${addrText}</div>
      </div>
    `;
  }

  // 10. Customer Account Page Rendering
  async function renderAccountPage(tab = 'orders') {
    const content = $('#accountTabContent');
    if (!content) return;

    if (tab === 'orders') {
      if (!getCustomerToken()) {
        content.innerHTML = `
          <h2>MY ORDERS & SHIPMENTS</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:20px;">Sign in to view your ${STORE_SLUG} orders and live shipment status.</p>
          <button class="btn btn-red" id="accSignInPromptBtn">SIGN IN TO VIEW ORDERS ↗</button>
        `;
        const btn = $('#accSignInPromptBtn');
        if (btn) btn.onclick = () => openAuthModal();
        return;
      }

      content.innerHTML = `
        <h2>MY ORDERS & SHIPMENTS</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Loading your ${STORE_SLUG} orders...</p>
      `;

      try {
        const orders = await customerApiFetch(`/api/orders/my?store=${encodeURIComponent(STORE_SLUG)}`, {}, true);
        content.innerHTML = `
          <h2>MY ORDERS & SHIPMENTS</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Track live shipments and review your ${STORE_SLUG} order history.</p>
          ${!orders.length ? '<p style="color:#888; font-size:13px;">No orders found for this store yet.</p>' : `
            <div style="display:flex; flex-direction:column; gap:16px;">
              ${orders.map(o => `
                <div style="background:#191919; border:1px solid #333; padding:22px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #292929; padding-bottom:14px; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
                    <div>
                      <b style="font-size:16px; color:#fff;">ORDER #${o.orderNumber || o.id}</b>
                      <span style="font-size:11px; color:#888; margin-left:10px;">${o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ''}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:12px;">
                      <span class="status-pill status-${(o.orderStatus || 'confirmed').toLowerCase()}">${o.orderStatus || 'CONFIRMED'}</span>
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
                  <div style="display:flex; gap:10px; margin-top:18px; border-top:1px solid #262626; padding-top:14px; flex-wrap:wrap;">
                    <a href="#/track/${o.orderNumber || o.id}" class="btn btn-secondary" style="padding:8px 14px; font-size:10px;">TRACK LIVE ↗</a>
                    ${['PENDING', 'CONFIRMED'].includes((o.orderStatus || 'CONFIRMED').toUpperCase())
                      ? `<button class="btn btn-outline cancel-my-order-btn" data-order-id="${o.id}" style="padding:8px 14px; font-size:10px; border-color:#ef4444; color:#ff8b8e;">CANCEL ORDER</button>`
                      : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        `;
        content.querySelectorAll('.cancel-my-order-btn').forEach(btn => {
          btn.onclick = async () => {
            const orderId = btn.getAttribute('data-order-id');
            const reason = window.prompt('Reason for cancelling this order?', 'Ordered wrong size');
            if (reason === null) return;
            try {
              await customerApiFetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
                method: 'PATCH',
                body: JSON.stringify({ reason: reason.trim() || 'Cancelled by customer' })
              }, true);
              toast('Order cancelled successfully.');
              renderAccountPage('orders');
            } catch (err) {
              toast(err.message || 'Unable to cancel order.');
            }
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
            localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(State.user));
          }
        } catch {
          /* fallback to cached user */
        }
      }
      const user = State.user || {};
      content.innerHTML = `
        <h2>PERSONAL PROFILE</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Manage your profile and contact preferences.</p>
        <form id="profileForm" style="display:flex; flex-direction:column; gap:16px; max-width:540px;">
          <div class="form-group">
            <label>FULL NAME</label>
            <input id="profName" value="${user.name || ''}" required>
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS</label>
            <input id="profEmail" type="email" value="${user.email || ''}" readonly style="opacity:0.7;">
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER</label>
            <input id="profPhone" value="${user.phone || ''}" required>
          </div>
          <button class="btn btn-red" type="submit" style="width:fit-content; margin-top:10px;">UPDATE PROFILE ↗</button>
        </form>
      `;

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
          localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(State.user));
          persistState();
          toast('Profile updated successfully!');
          if ($('#accGreetName')) $('#accGreetName').textContent = State.user.name;
        } catch (err) {
          toast(err.message || 'Failed to update profile.');
        }
      };
    } else if (tab === 'addresses') {
      if (!getCustomerToken()) {
        content.innerHTML = `
          <h2>SAVED ADDRESSES</h2>
          <p style="color:#aaa; font-size:13px; margin-bottom:20px;">Sign in to manage your saved delivery addresses.</p>
          <button class="btn btn-red" id="addrSignInPromptBtn">SIGN IN TO CONTINUE ↗</button>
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
            <h2>SAVED ADDRESSES</h2>
            <p style="color:#aaa; font-size:13px; margin:0 0 15px;">Default addresses are automatically filled during checkout.</p>
          </div>
          <button class="btn btn-red" id="addNewAddressBtn" style="padding:10px 16px; font-size:10px;">＋ ADD ADDRESS</button>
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
        <h2>MY SAVED GEAR</h2>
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
      name: State.user.name || '',
      phone: State.user.phone || '',
      line1: '',
      line2: '',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '',
      type: 'Home',
      isDefault: false
    };

    $('#addressFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'EDIT' : 'ADD NEW'} <em>DELIVERY ADDRESS</em></h2>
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
          <button class="btn btn-red" type="submit">SAVE ADDRESS ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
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

  function renderAuthModalContent() {
    const content = $('#authModalContent');
    if (!content) return;

    content.innerHTML = `
      <div class="auth-tabs-bar">
        <button class="auth-tab ${State.authTab === 'login' ? 'active' : ''}" data-auth-tab="login">CUSTOMER LOGIN</button>
        <button class="auth-tab ${State.authTab === 'register' ? 'active' : ''}" data-auth-tab="register">REGISTRATION</button>
        <button class="auth-tab ${State.authTab === 'forgot' ? 'active' : ''}" data-auth-tab="forgot">FORGOT PASSWORD</button>
      </div>

      ${State.authTab === 'login' ? `
        <div id="authFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
        <form id="authLoginForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="loginEmail" type="email" required placeholder="rider@dzone.test">
          </div>
          <div class="form-group">
            <label>PASSWORD *</label>
            <input id="loginPassword" type="password" required placeholder="••••••••">
          </div>
          <button class="btn btn-red" type="submit" id="authLoginSubmitBtn" style="margin-top:6px;">LOG IN TO YOUR ACCOUNT ↗</button>
          <div style="text-align:center; margin-top:10px; font-size:11px; color:#888;">
            Want to operate the store? <a href="#/admin" style="color:#fff; text-decoration:underline;">Admin Panel ↗</a>
          </div>
        </form>
      ` : State.authTab === 'register' ? `
        <div id="authFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
        <form id="authRegisterForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>FULL NAME *</label>
            <input id="regName" required placeholder="Aarav Rider">
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="regEmail" type="email" required placeholder="rider@dzone.test">
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER</label>
            <input id="regPhone" placeholder="+91 98801 44556">
          </div>
          <div class="form-group">
            <label>CREATE PASSWORD *</label>
            <input id="regPass" type="password" required placeholder="At least 8 characters">
          </div>
          <button class="btn btn-red" type="submit" id="authRegisterSubmitBtn" style="margin-top:6px;">CREATE ACCOUNT ↗</button>
        </form>
      ` : `
        <form id="authForgotForm" style="display:flex; flex-direction:column; gap:12px;">
          <p style="font-size:12px; color:#aaa; margin:0 0 10px;">Enter your registered client email and we will send you a password reset verification link.</p>
          <div class="form-group">
            <label>REGISTERED EMAIL *</label>
            <input id="forgotEmail" type="email" required placeholder="meera.interiors@gmail.com">
          </div>
          <button class="btn btn-red" type="submit" style="margin-top:6px;">TRANSMIT RESET LINK ↗</button>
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
        if (btn) { btn.disabled = true; btn.textContent = 'SIGNING IN...'; }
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
              items: State.cart.map(c => ({
                productId: String(c.id),
                size: c.size,
                color: c.color,
                qty: Number(c.qty || 1)
              }))
            })
          }, true).then(syncServerCart).catch(() => {});
          if (State.wishlist.length) {
            await customerApiFetch('/api/wishlist/sync', {
              method: 'POST',
              body: JSON.stringify({ productIds: State.wishlist.map(String) })
            }, true).then(w => {
              const ids = extractWishlistIds(w);
              if (ids.length || Array.isArray(w)) State.wishlist = ids;
              persistState();
            }).catch(() => {});
          } else {
            await customerApiFetch(`/api/wishlist?store=${encodeURIComponent(STORE_SLUG)}`, {}, true)
              .then(w => { State.wishlist = extractWishlistIds(w); persistState(); })
              .catch(() => {});
          }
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
          if (btn) { btn.disabled = false; btn.textContent = 'LOG IN TO YOUR ACCOUNT ↗'; }
        }
      };
    }

    if ($('#authRegisterForm')) {
      $('#authRegisterForm').onsubmit = async e => {
        e.preventDefault();
        const errBox = $('#authFormError');
        const btn = $('#authRegisterSubmitBtn');
        if (errBox) errBox.style.display = 'none';
        if (btn) { btn.disabled = true; btn.textContent = 'CREATING ACCOUNT...'; }
        try {
          const data = await customerApiFetch('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              name: $('#regName').value.trim(),
              email: $('#regEmail').value.trim(),
              password: $('#regPass').value
            })
          });
          setCustomerSession(data);
          await cartApiFetch('/api/cart/merge', {
            method: 'POST',
            body: JSON.stringify({
              items: State.cart.map(c => ({
                productId: String(c.id),
                size: c.size,
                color: c.color,
                qty: Number(c.qty || 1)
              }))
            })
          }, true).then(syncServerCart).catch(() => {});
          if (State.wishlist.length) {
            await customerApiFetch('/api/wishlist/sync', {
              method: 'POST',
              body: JSON.stringify({ productIds: State.wishlist.map(String) })
            }, true).then(w => {
              const ids = extractWishlistIds(w);
              if (ids.length || Array.isArray(w)) State.wishlist = ids;
              persistState();
            }).catch(() => {});
          } else {
            await customerApiFetch(`/api/wishlist?store=${encodeURIComponent(STORE_SLUG)}`, {}, true)
              .then(w => { State.wishlist = extractWishlistIds(w); persistState(); })
              .catch(() => {});
          }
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
          if (btn) { btn.disabled = false; btn.textContent = 'CREATE ACCOUNT ↗'; }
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
          toast('Password reset link dispatched to your inbox.');
        } catch (err) {
          toast(err.message || 'Failed to send reset link.');
        }
      };
    }
  }

  // =========================================================================
  // ADMIN DASHBOARD RENDERING (COMPLETE A-Z SCREENS)
  // =========================================================================
  function renderAdminPage(pageKey) {
    const container = $('#adminContent');
    if (!container) return;
    if (!isAdminTokenActive()) {
      clearAdminSession();
      container.innerHTML = '';
      renderAdminLoginGate(container, pageKey || 'dashboard');
      return;
    }

    if (pageKey === 'dashboard') {
      renderAdminDashboard(container);
    } else if (pageKey === 'products') {
      renderAdminProducts(container);
    } else if (pageKey === 'categories') {
      renderAdminCategories(container);
    } else if (pageKey === 'orders') {
      renderAdminOrders(container);
    } else if (pageKey === 'customers') {
      renderAdminCustomers(container);
    } else if (pageKey === 'banners') {
      renderAdminBanners(container);
    } else if (pageKey === 'flashSales' || pageKey === 'deals') {
      renderAdminFlashSales(container);
    } else if (pageKey === 'coupons') {
      renderAdminCoupons(container);
    } else if (pageKey === 'analyticsBusiness' || pageKey === 'businessAnalytics' || pageKey === 'analytics') {
      renderAdminAnalyticsBusiness(container);
    } else if (pageKey === 'analyticsVisitors' || pageKey === 'visitorAnalytics') {
      renderAdminAnalyticsVisitors(container);
    } else if (pageKey === 'analyticsCustomers' || pageKey === 'customerAnalytics') {
      renderAdminAnalyticsCustomers(container);
    } else if (pageKey === 'reviews') {
      renderAdminReviews(container);
    } else if (pageKey === 'security') {
      renderAdminSecurity(container);
    } else if (pageKey === 'settings') {
      renderAdminSettings(container);
    } else {
      renderAdminDashboard(container);
    }
  }

  // A. Admin Dashboard Overview
  async function renderAdminDashboard(container) {
    container.innerHTML = '<div style="padding:30px; color:#aaa;">Loading live store overview...</div>';
    let overview = null;
    let products = [];
    let orders = [];
    let lowStockItems = [];
    let customersTotal = 0;

    try {
      const [ovRes, dashRes, ordRes, prodRes, lowRes, custRes] = await Promise.all([
        adminApiFetch(`/api/admin/analytics/overview?store=${encodeURIComponent(STORE_SLUG)}&days=30`).catch(() => null),
        adminApiFetch(`/api/admin/analytics/dashboard?store=${encodeURIComponent(STORE_SLUG)}&range=${encodeURIComponent(State.activeChartRange)}&days=30`).catch(() => null),
        adminApiFetch(`/api/admin/orders?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=20`).catch(() => null),
        adminApiFetch(`/api/admin/products?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`).catch(() => null),
        adminApiFetch(`/api/admin/inventory/low-stock?store=${encodeURIComponent(STORE_SLUG)}&threshold=5`).catch(() => null),
        adminApiFetch(`/api/admin/customers?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`).catch(() => null)
      ]);
      overview = dashRes?.kpis || ovRes;
      window._dzoneDashboardData = dashRes || null;
      orders = Array.isArray(ordRes) ? ordRes : (Array.isArray(ordRes?.orders) ? ordRes.orders : []);
      products = Array.isArray(prodRes) ? prodRes : (Array.isArray(prodRes?.products) ? prodRes.products : []);
      lowStockItems = Array.isArray(lowRes) ? lowRes : [];
      const custList = Array.isArray(custRes) ? custRes : (Array.isArray(custRes?.customers) ? custRes.customers : (Array.isArray(custRes?.items) ? custRes.items : []));
      customersTotal = custRes?.total ?? custList.length;
      if (products.length) DB.data.products = products;
    } catch {
      /* fallback below */
    }

    const totalRev = Number(overview?.totalRevenue ?? overview?.revenue ?? orders.reduce((sum, o) => sum + Number(o.total || 0), 0));
    const totalOrdersCount = Number(overview?.totalOrders ?? overview?.ordersCount ?? orders.length);
    const pendingOrders = orders.filter(o => ['PENDING', 'PROCESSING', 'CONFIRMED'].includes((o.orderStatus || '').toUpperCase())).length;
    const completedOrders = orders.filter(o => (o.orderStatus || '').toUpperCase() === 'DELIVERED').length;
    const lowStock = lowStockItems.length || products.filter(p => (p.stock ?? 0) <= 5).length;
    const avgOrderVal = Number(overview?.averageOrderValue ?? (totalOrdersCount > 0 ? Math.round(totalRev / totalOrdersCount) : 0));

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">MISSION CONTROL</p>
          <h1>STORE PERFORMANCE <em>OVERVIEW</em></h1>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-secondary" id="exportSalesQuickBtn">EXPORT SALES CSV ↗</button>
          <a href="#/admin/products" class="btn btn-red">＋ ADD PRODUCT</a>
        </div>
      </div>

      <!-- Stat Cards Grid -->
      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">TOTAL REVENUE (30D)</span>
          <span class="stat-value">${money(totalRev)}</span>
          <span class="stat-subtext">Live backend total</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">TOTAL ORDERS</span>
          <span class="stat-value">${totalOrdersCount}</span>
          <span class="stat-subtext">Across ${STORE_SLUG}</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">TOTAL PRODUCTS</span>
          <span class="stat-value" id="dashTotalProductsVal">${products.length}</span>
          <span class="stat-subtext" id="dashTotalProductsSub">${products.filter(p => (p.status || '').toUpperCase() === 'ACTIVE').length} Active in catalog</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">TOTAL CUSTOMERS</span>
          <span class="stat-value">${customersTotal}</span>
          <span class="stat-subtext">Registered accounts</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">PENDING FULFILLMENT</span>
          <span class="stat-value" style="color:#fcd34d;">${pendingOrders}</span>
          <span class="stat-subtext">Needs dispatch action</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">DELIVERED ORDERS</span>
          <span class="stat-value" style="color:#4ade80;">${completedOrders}</span>
          <span class="stat-subtext">Verified deliveries</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">LOW STOCK WARNINGS</span>
          <span class="stat-value" id="dashLowStockVal" style="color:${lowStock > 0 ? '#f87171' : '#4ade80'};">${lowStock}</span>
          <span class="stat-subtext" id="dashLowStockSub">${lowStock > 0 ? 'Urgent restock advised' : 'Healthy inventory levels'}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">AVERAGE ORDER VALUE</span>
          <span class="stat-value">${money(avgOrderVal)}</span>
          <span class="stat-subtext">Based on live orders</span>
        </div>
      </div>

      <!-- Interactive Sales Chart -->
      <div class="chart-box">
        <div class="chart-header">
          <div>
            <p class="eyebrow red-text" style="margin:0 0 4px;">SALES TREND</p>
            <h3>REVENUE OVERVIEW (${State.activeChartRange.toUpperCase()})</h3>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="table-btn ${State.activeChartRange === 'daily' ? 'active' : ''}" data-chart-range="daily">Daily</button>
            <button class="table-btn ${State.activeChartRange === 'monthly' ? 'active' : ''}" data-chart-range="monthly">Monthly</button>
          </div>
        </div>
        <div id="dashboardSvgChartContainer"></div>
      </div>

      <!-- Recent Orders & Best Sellers Row -->
      <div style="display:grid; grid-template-columns:1.6fr 1fr; gap:25px;">
        <!-- Recent Orders -->
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 style="font:800 22px var(--display); margin:0;">RECENT ORDERS</h3>
            <a href="#/admin/orders" class="text-link">VIEW ALL (${orders.length}) ↗</a>
          </div>
          <div class="data-table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ORDER ID</th>
                  <th>CUSTOMER</th>
                  <th>AMOUNT</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                ${!orders.length ? '<tr><td colspan="5" style="text-align:center; color:#888; padding:20px;">No recent orders.</td></tr>' : orders.slice(0, 5).map(o => `
                  <tr>
                    <td><strong>#${o.orderNumber || o.id}</strong><br><small style="color:#777;">${o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : ''}</small></td>
                    <td>${o.customer?.name || o.shippingAddress?.name || 'Customer'}<br><small style="color:#777;">${o.customer?.phone || o.shippingAddress?.phone || ''}</small></td>
                    <td><b>${money(o.total || 0)}</b></td>
                    <td><span class="status-pill status-${(o.orderStatus || 'confirmed').toLowerCase()}">${o.orderStatus || 'CONFIRMED'}</span></td>
                    <td><button class="table-btn" data-admin-view-order="${o.id}">Inspect</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Catalog Products -->
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 style="font:800 22px var(--display); margin:0;">CATALOG PRODUCTS</h3>
            <a href="#/admin/products" class="text-link">MANAGE ↗</a>
          </div>
          <div style="background:#121212; border:1px solid #242424; padding:18px; display:flex; flex-direction:column; gap:14px;">
            ${!products.length ? '<p style="color:#888; font-size:12px;">No products in catalog.</p>' : products.slice(0, 4).map((p, idx) => `
              <div style="display:flex; align-items:center; gap:12px; border-bottom:1px solid #202020; padding-bottom:10px;">
                <b style="font-size:16px; color:var(--red); width:20px;">0${idx + 1}</b>
                <img src="${(Array.isArray(p.images) && p.images[0]) || p.image || ''}" style="width:40px; height:40px; object-fit:cover; border:1px solid #333;" alt="">
                <div style="flex:1;">
                  <b style="font-size:12px; display:block;">${p.name}</b>
                  <span style="font-size:11px; color:#888;">${getProductCatName(p)} • ${money(p.price)}</span>
                </div>
                <div style="text-align:right;">
                  <small style="color:#777;">Stock: ${p.stock ?? 0}</small>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    renderSalesTrendSVG(State.activeChartRange);

    // Range buttons
    $$('[data-chart-range]').forEach(b => {
      b.onclick = () => {
        State.activeChartRange = b.getAttribute('data-chart-range');
        renderAdminDashboard(container);
      };
    });
  }

  function renderSalesTrendSVG(mode = 'daily') {
    const container = $('#dashboardSvgChartContainer');
    if (!container) return;

    const dash = window._dzoneDashboardData || {};
    const raw = mode === 'daily'
      ? (Array.isArray(dash.dailySales) ? dash.dailySales : [])
      : (Array.isArray(dash.monthlyRevenue) ? dash.monthlyRevenue : []);
    const data = raw.length ? raw : [{ label: 'No Data', revenue: 0 }];

    const maxVal = Math.max(1, ...data.map(d => Number(d.revenue || 0)));
    const width = 800;
    const height = 220;
    const padding = 40;
    const barWidth = (width - padding * 2) / data.length - 20;

    let bars = '';
    data.forEach((d, i) => {
      const x = padding + i * ((width - padding * 2) / data.length) + 10;
      const barHeight = (d.revenue / maxVal) * (height - padding * 2);
      const y = height - padding - barHeight;

      bars += `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="#e50914" rx="2" opacity="0.85">
          <title>${d.label}: ₹${d.revenue.toLocaleString('en-IN')}</title>
        </rect>
        <text x="${x + barWidth / 2}" y="${y - 8}" fill="#fff" font-size="10" text-anchor="middle">₹${Math.round(d.revenue / 1000)}k</text>
        <text x="${x + barWidth / 2}" y="${height - padding + 18}" fill="#888" font-size="11" text-anchor="middle">${d.label}</text>
      `;
    });

    container.innerHTML = `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}">
        <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="#333" stroke-width="1" />
        ${bars}
      </svg>
    `;
  }

  // B. Admin Product Management (Real API)
  async function renderAdminProducts(container) {
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">INVENTORY & CATALOG · ${STORE_SLUG.toUpperCase()}</p>
          <h1>PRODUCT <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-red" id="adminAddNewProductBtn">＋ ADD NEW PRODUCT</button>
      </div>
      <div class="data-table-wrapper" style="padding:24px; color:#999;">Loading products from ${STORE_SLUG}...</div>
    `;

    try {
      const [prods, cats] = await Promise.all([
        adminApiFetch(`/api/admin/products?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`),
        adminApiFetch(`/api/admin/categories?store=${encodeURIComponent(STORE_SLUG)}`).catch(() => DB.getCategories())
      ]);
      DB.data.products = Array.isArray(prods) ? prods : [];
      if (Array.isArray(cats)) DB.data.categories = cats;

      const renderRows = (list) => list.map(p => `
        <tr>
          <td><img src="${p.image || ''}" style="width:48px; height:48px; object-fit:cover; border:1px solid #333; background:#111;" alt=""></td>
          <td>
            <b style="color:#fff;">${p.name}</b><br>
            <small style="color:#777;">SKU: ${p.sku}</small>
          </td>
          <td>${(p.category && p.category.name) || p.categoryId || '—'}</td>
          <td><b>${money(p.price)}</b> ${p.oldPrice ? `<small style="color:#777; text-decoration:line-through;">${money(p.oldPrice)}</small>` : ''}</td>
          <td>
            <span style="color:${p.stock <= 5 ? '#f87171' : '#4ade80'}; font-weight:700;">${p.stock} units</span>
          </td>
          <td><span class="status-pill status-${p.status === 'Active' ? 'active' : 'inactive'}">${p.status}</span></td>
          <td>${p.isFeatured ? '<span style="color:#f59e0b; font-weight:800;">★ YES</span>' : '<span style="color:#555;">No</span>'}</td>
          <td>
            <div class="action-btns">
              <button class="table-btn" data-edit-prod="${p.id}">Edit</button>
              <button class="table-btn danger" data-del-prod="${p.id}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">INVENTORY & CATALOG · ${STORE_SLUG.toUpperCase()}</p>
            <h1>PRODUCT <em>MANAGEMENT</em></h1>
          </div>
          <button class="btn btn-red" id="adminAddNewProductBtn">＋ ADD NEW PRODUCT</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; gap:10px; align-items:center;">
            <input type="text" id="adminProdSearch" placeholder="Search by product name or SKU..." style="background:#151515; border:1px solid #333; color:#fff; padding:8px 14px; font-size:12px; width:260px;">
            <select id="adminProdCatFilter" style="background:#151515; border:1px solid #333; color:#ccc; padding:8px 12px; font-size:12px;">
              <option value="All">All Categories</option>
              ${DB.getCategories().map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
          </div>
          <span style="font-size:12px; color:#888;">Total Products: <strong>${DB.data.products.length}</strong></span>
        </div>

        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>IMAGE</th>
                <th>NAME & SKU</th>
                <th>CATEGORY</th>
                <th>PRICE</th>
                <th>STOCK</th>
                <th>STATUS</th>
                <th>FEATURED</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody id="adminProductsTableBody">
              ${DB.data.products.length ? renderRows(DB.data.products) : '<tr><td colspan="8" style="text-align:center; padding:32px; color:#888;">No products found.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;

      const searchEl = $('#adminProdSearch');
      const catEl = $('#adminProdCatFilter');
      const tbody = $('#adminProductsTableBody');
      const filterProds = () => {
        const q = (searchEl.value || '').toLowerCase();
        const cat = catEl.value;
        const filtered = DB.getProducts().filter(p => {
          if (cat !== 'All' && p.categoryId !== cat && p.category !== cat) return false;
          if (q && !(p.name + ' ' + p.sku).toLowerCase().includes(q)) return false;
          return true;
        });
        tbody.innerHTML = filtered.length ? renderRows(filtered) : '<tr><td colspan="8" style="text-align:center; padding:24px; color:#888;">No matching products.</td></tr>';
      };
      searchEl.oninput = filterProds;
      catEl.onchange = filterProds;
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        renderAdminLoginGate(container, 'products');
        return;
      }
      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">INVENTORY & CATALOG</p>
            <h1>PRODUCT <em>MANAGEMENT</em></h1>
          </div>
          <button class="btn btn-red" id="adminRetryProdBtn">RETRY</button>
        </div>
        <div class="data-table-wrapper" style="padding:24px; color:#ff8b8e;">Failed to load products: ${err.message}</div>
      `;
      const retryBtn = $('#adminRetryProdBtn');
      if (retryBtn) retryBtn.onclick = () => renderAdminProducts(container);
    }
  }

  // C. Admin Category Management (Real API)
  async function renderAdminCategories(container) {
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">CATALOG ARCHITECTURE</p>
          <h1>CATEGORY <em>MANAGEMENT</em></h1>
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <button class="btn btn-secondary" id="adminCatSignOutBtn">SIGN OUT</button>
          <button class="btn btn-red" id="adminAddNewCategoryBtn">＋ ADD NEW CATEGORY</button>
        </div>
      </div>
      <div class="data-table-wrapper" style="padding:24px; color:#999;">Loading categories from ${STORE_SLUG}...</div>
    `;

    const signOutBtn = $('#adminCatSignOutBtn');
    if (signOutBtn) {
      signOutBtn.onclick = () => {
        clearAdminSession();
        toast('Signed out.');
        renderAdminLoginGate(container, 'categories');
      };
    }

    try {
      const cats = await adminApiFetch(`/api/admin/categories?store=${encodeURIComponent(STORE_SLUG)}`);
      DB.data.categories = Array.isArray(cats) ? cats : [];

      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">CATALOG ARCHITECTURE · ${STORE_SLUG.toUpperCase()}</p>
            <h1>CATEGORY <em>MANAGEMENT</em></h1>
          </div>
          <div style="display:flex; gap:10px; align-items:center;">
            <button class="btn btn-secondary" id="adminCatSignOutBtn">SIGN OUT</button>
            <button class="btn btn-red" id="adminAddNewCategoryBtn">＋ ADD NEW CATEGORY</button>
          </div>
        </div>

        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>ICON & NAME</th>
                <th>SLUG</th>
                <th>SUBCATEGORIES</th>
                <th>PRODUCTS</th>
                <th>ORDER</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              ${DB.data.categories.length === 0 ? `
                <tr>
                  <td colspan="7" style="text-align:center; padding:32px; color:#888;">
                    No categories found for ${STORE_SLUG}. Click "ADD NEW CATEGORY" to create one.
                  </td>
                </tr>
              ` : DB.data.categories.map(c => `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center; gap:12px;">
                      ${c.image ? `<img src="${c.image}" alt="${c.name}" style="width:36px; height:36px; object-fit:cover; border-radius:6px; border:1px solid #2b2b2b;">` : `<span style="font-size:24px;">${c.icon || '◒'}</span>`}
                      <div>
                        <b style="color:#fff; font-size:14px;">${c.name}</b><br>
                        <small style="color:#777;">${(c.description || '').slice(0, 45)}${(c.description || '').length > 45 ? '...' : ''}</small>
                      </div>
                    </div>
                  </td>
                  <td><code>${c.slug}</code></td>
                  <td>${(c.subcategories || []).map(sc => `<span style="background:#202020; padding:2px 6px; font-size:10px; margin-right:4px;">${sc}</span>`).join('') || '<span style="color:#666;">—</span>'}</td>
                  <td><strong>${c.productCount ?? 0} Products</strong></td>
                  <td><code>${c.sortOrder ?? 0}</code></td>
                  <td><span class="status-pill ${c.status === 'Inactive' ? 'status-inactive' : 'status-active'}">${c.status || 'Active'}</span></td>
                  <td>
                    <div class="action-btns">
                      <button class="table-btn" data-edit-cat="${c.id}">Edit</button>
                      <button class="table-btn" data-toggle-cat-status="${c.id}" data-next-status="${c.status === 'Active' ? 'Inactive' : 'Active'}">${c.status === 'Active' ? 'Deactivate' : 'Activate'}</button>
                      <button class="table-btn danger" data-del-cat="${c.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      const rebindSignOut = $('#adminCatSignOutBtn');
      if (rebindSignOut) {
        rebindSignOut.onclick = () => {
          clearAdminSession();
          toast('Signed out.');
          renderAdminLoginGate(container, 'categories');
        };
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        renderAdminLoginGate(container, 'categories');
        return;
      }
      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">CATALOG ARCHITECTURE</p>
            <h1>CATEGORY <em>MANAGEMENT</em></h1>
          </div>
          <button class="btn btn-red" id="adminRetryCatBtn">RETRY</button>
        </div>
        <div class="data-table-wrapper" style="padding:24px; color:#ff8b8e;">
          Failed to load categories: ${err.message}
        </div>
      `;
      const retryBtn = $('#adminRetryCatBtn');
      if (retryBtn) retryBtn.onclick = () => renderAdminCategories(container);
    }
  }

  // D. Admin Order Management & Invoices (Real API)
  async function renderAdminOrders(container) {
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">FULFILLMENT HUB · ${STORE_SLUG.toUpperCase()}</p>
          <h1>ORDER <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-secondary" id="exportOrdersCsvBtn">EXPORT ORDERS CSV ↗</button>
      </div>
      <div class="data-table-wrapper" style="padding:24px; color:#999;">Loading orders from ${STORE_SLUG}...</div>
    `;

    try {
      const orders = await adminApiFetch(`/api/admin/orders?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`);
      DB.data.orders = Array.isArray(orders) ? orders : [];

      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">FULFILLMENT HUB · ${STORE_SLUG.toUpperCase()}</p>
            <h1>ORDER <em>MANAGEMENT</em></h1>
          </div>
          <button class="btn btn-secondary" id="exportOrdersCsvBtn">EXPORT ORDERS CSV ↗</button>
        </div>

        <div class="admin-tabs-bar" id="orderStatusTabs">
          <button class="admin-tab active" data-order-filter="all">All Orders (${DB.data.orders.length})</button>
          <button class="admin-tab" data-order-filter="PENDING">Pending</button>
          <button class="admin-tab" data-order-filter="CONFIRMED">Confirmed</button>
          <button class="admin-tab" data-order-filter="PROCESSING">Processing</button>
          <button class="admin-tab" data-order-filter="SHIPPED">Shipped</button>
          <button class="admin-tab" data-order-filter="DELIVERED">Delivered</button>
        </div>

        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>ORDER ID</th>
                <th>DATE & TIME</th>
                <th>CUSTOMER</th>
                <th>TOTAL</th>
                <th>PAYMENT</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody id="adminOrdersTableBody">
              ${DB.data.orders.length ? DB.data.orders.map(o => createOrderRowHTML(o)).join('') : '<tr><td colspan="7" style="text-align:center; padding:32px; color:#888;">No orders found.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;

      $$('#orderStatusTabs .admin-tab').forEach(tab => {
        tab.onclick = () => {
          $$('#orderStatusTabs .admin-tab').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const status = tab.getAttribute('data-order-filter');
          const filtered = status === 'all'
            ? DB.getOrders()
            : DB.getOrders().filter(o => String(o.orderStatus || '').toUpperCase() === status);
          $('#adminOrdersTableBody').innerHTML = filtered.length
            ? filtered.map(o => createOrderRowHTML(o)).join('')
            : '<tr><td colspan="7" style="text-align:center; padding:24px; color:#888;">No matching orders.</td></tr>';
        };
      });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        renderAdminLoginGate(container, 'orders');
        return;
      }
      container.innerHTML = `<div class="data-table-wrapper" style="padding:24px; color:#ff8b8e;">Failed to load orders: ${err.message}</div>`;
    }
  }

  function createOrderRowHTML(o) {
    const orderNum = o.orderNumber || o.id;
    const custName = o.customerName || (o.customer && o.customer.name) || '—';
    const custEmail = o.customerEmail || (o.customer && o.customer.email) || '';
    const dateText = o.createdAt ? new Date(o.createdAt).toLocaleString() : (o.orderDate || '');
    const payStatus = o.paymentStatus || 'PAID';
    const ordStatus = o.orderStatus || 'CONFIRMED';
    return `
      <tr>
        <td><strong>#${orderNum}</strong><br><small style="color:#777;">${(o.items || []).length} items</small></td>
        <td>${dateText}</td>
        <td><b>${custName}</b><br><small style="color:#777;">${custEmail}</small></td>
        <td><b>${money(o.total)}</b></td>
        <td>
          <span style="font-size:11px;">${o.paymentMethod || 'ONLINE'}</span><br>
          <small class="status-pill status-${String(payStatus).toLowerCase().includes('paid') ? 'paid' : 'pending'}" style="font-size:8px;">${payStatus}</small>
        </td>
        <td><span class="status-pill status-${String(ordStatus).toLowerCase()}">${ordStatus}</span></td>
        <td>
          <div class="action-btns">
            <button class="table-btn" data-admin-view-order="${o.id}">Update / View</button>
          </div>
        </td>
      </tr>
    `;
  }

  // E. Admin Customer Management
  async function renderAdminCustomers(container) {
    let customers = [];
    try {
      const data = await adminApiFetch(`/api/admin/customers?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`);
      customers = Array.isArray(data) ? data : (Array.isArray(data?.customers) ? data.customers : (Array.isArray(data?.items) ? data.items : []));
    } catch {
      customers = DB.getCustomers();
    }
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">CLIENT PROFILE DIRECTORY</p>
          <h1>CUSTOMER <em>MANAGEMENT</em></h1>
        </div>
      </div>

      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>CLIENT NAME</th>
              <th>CONTACT DETAILS</th>
              <th>LOCATION</th>
              <th>ORDERS</th>
              <th>TOTAL SPEND</th>
              <th>LOYALTY STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${!customers.length ? '<tr><td colspan="7" style="text-align:center; color:#888; padding:24px;">No customers found.</td></tr>' : customers.map(c => {
              const ordersCount = c.ordersCount ?? c._count?.orders ?? 0;
              const totalSpent = c.totalSpent ?? 0;
              const tag = c.tag || c.status || 'ACTIVE';
              const since = c.lastOrderDate || (c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-IN') : '—');
              const loc = [c.city, c.state].filter(Boolean).join(', ') || '—';
              return `
              <tr>
                <td><b>${c.name || 'Client'}</b><br><small style="color:#777;">Since ${since}</small></td>
                <td>${c.email || '—'}<br><small style="color:#888;">${c.phone || '—'}</small></td>
                <td>${loc}</td>
                <td><strong>${ordersCount}</strong></td>
                <td><b>${money(totalSpent)}</b></td>
                <td>
                  <span class="status-pill ${(c.status === 'BLOCKED') ? 'status-cancelled' : 'status-active'}">${tag}</span>
                </td>
                <td>
                  <button class="table-btn" data-inspect-cust="${c.id}">View Profile</button>
                </td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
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

  // 5. Marketing Management: Banners, Flash Sales, Coupons
  async function renderAdminBanners(container) {
    let banners = [];
    try {
      const data = await adminApiFetch(`/api/admin/banners?store=${encodeURIComponent(STORE_SLUG)}`);
      banners = Array.isArray(data) ? data : (Array.isArray(data?.banners) ? data.banners : []);
      DB.data.banners = banners;
    } catch {
      banners = DB.getBanners();
    }
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">STOREFRONT VISUAL PROMOTIONS</p>
          <h1>BANNER <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-red" id="adminAddNewBannerBtn">＋ ADD NEW BANNER</button>
      </div>

      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>PREVIEW</th>
              <th>HEADLINE & SUBTITLE</th>
              <th>CTA / LINK</th>
              <th>ORDER</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${!banners.length ? '<tr><td colspan="6" style="text-align:center; color:#888; padding:24px;">No banners found.</td></tr>' : banners.map(b => `
              <tr>
                <td><img src="${b.desktopImage || ''}" style="width:100px; height:45px; object-fit:cover; border:1px solid #333;" alt=""></td>
                <td><b>${b.title || ''}</b><br><small style="color:#777;">${b.subtitle || ''}</small></td>
                <td><code>${b.ctaText || 'Link'}</code> ➔ ${b.linkUrl || b.ctaUrl || '#/shop'}</td>
                <td>${b.sortOrder ?? b.order ?? 1}</td>
                <td><span class="status-pill status-${b.isActive !== false ? 'active' : 'inactive'}">${b.isActive !== false ? 'Active' : 'Disabled'}</span></td>
                <td>
                  <div class="action-btns">
                    <button class="table-btn" data-edit-banner="${b.id}">Edit</button>
                    <button class="table-btn danger" data-del-banner="${b.id}">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderAdminFlashSales(container) {
    let sales = [];
    let deals = [];
    try {
      const [salesRes, dealsRes] = await Promise.all([
        adminApiFetch(`/api/admin/flash-sales?store=${encodeURIComponent(STORE_SLUG)}`),
        adminApiFetch(`/api/admin/deals?store=${encodeURIComponent(STORE_SLUG)}`)
      ]);
      sales = Array.isArray(salesRes) ? salesRes : [];
      deals = Array.isArray(dealsRes) ? dealsRes : [];
    } catch {
      sales = DB.getFlashSales();
      deals = DB.getLimitedDeals();
    }

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">LIMITED TIME ACCELERATION</p>
          <h1>FLASH SALES & <em>DEALS</em></h1>
        </div>
        <div style="display:flex; gap:10px;">
          <button class="btn btn-red" id="createFlashSaleBtn">＋ CREATE FLASH SALE</button>
          <button class="btn btn-secondary" id="createDealBtn">＋ ADD DEAL</button>
        </div>
      </div>

      <h3 style="font:800 22px var(--display); margin:20px 0 12px;">ACTIVE FLASH SALES</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>EVENT NAME</th>
              <th>DISCOUNT</th>
              <th>START & END TIME</th>
              <th>PRODUCTS</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${!sales.length ? '<tr><td colspan="6" style="text-align:center; color:#888; padding:24px;">No flash sales created yet.</td></tr>' : sales.map(s => `
              <tr>
                <td><b>${s.name}</b></td>
                <td><b style="color:var(--red);">${s.discountPercent}% OFF</b></td>
                <td>${s.startTime ? new Date(s.startTime).toLocaleString('en-IN') : '—'}<br><small style="color:#777;">to ${s.endTime ? new Date(s.endTime).toLocaleString('en-IN') : '—'}</small></td>
                <td><strong>${Array.isArray(s.productIds) ? s.productIds.length : 0} linked</strong></td>
                <td><span class="status-pill status-${s.isActive ? 'active' : 'inactive'}">${s.isActive ? 'LIVE' : 'Paused'}</span></td>
                <td>
                  <div class="action-btns">
                    <button class="table-btn" data-toggle-fs="${s.id}" data-fs-active="${s.isActive ? '1' : '0'}">${s.isActive ? 'Pause' : 'Activate'}</button>
                    <button class="table-btn danger" data-del-fs="${s.id}">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <h3 style="font:800 22px var(--display); margin:35px 0 12px;">LIMITED-TIME PRODUCT DEALS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>PRODUCT</th>
              <th>DEAL PRICE</th>
              <th>REGULAR PRICE</th>
              <th>EXPIRES</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${!deals.length ? '<tr><td colspan="6" style="text-align:center; color:#888; padding:24px;">No limited-time product deals yet.</td></tr>' : deals.map(d => {
              const p = d.product || DB.getProduct(d.productId);
              const isActive = d.isActive !== false;
              return `
                <tr>
                  <td><b>${p ? p.name : 'Product #' + d.productId}</b></td>
                  <td><b style="color:#4ade80;">${money(d.dealPrice)}</b></td>
                  <td><span style="color:#777; text-decoration:line-through;">${money(d.originalPrice)}</span></td>
                  <td>${d.endTime ? new Date(d.endTime).toLocaleString('en-IN') : '—'}</td>
                  <td><span class="status-pill status-${isActive ? 'active' : 'inactive'}">${isActive ? 'ACTIVE' : 'Paused'}</span></td>
                  <td>
                    <div class="action-btns">
                      <button class="table-btn" data-toggle-deal="${d.id}" data-deal-active="${isActive ? '1' : '0'}">${isActive ? 'Pause' : 'Activate'}</button>
                      <button class="table-btn danger" data-del-deal="${d.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    $('#createFlashSaleBtn').onclick = () => openFlashSaleModal();
    $('#createDealBtn').onclick = () => openDealModal();

    container.querySelectorAll('[data-toggle-fs]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-toggle-fs');
        const currentlyActive = btn.getAttribute('data-fs-active') === '1';
        try {
          await adminApiFetch(`/api/admin/flash-sales/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive: !currentlyActive })
          });
          toast(`Flash sale ${currentlyActive ? 'paused' : 'activated'}.`);
          renderAdminFlashSales(container);
        } catch (err) {
          toast(err.message || 'Failed to update flash sale.');
        }
      };
    });

    container.querySelectorAll('[data-del-fs]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-del-fs');
        try {
          await adminApiFetch(`/api/admin/flash-sales/${encodeURIComponent(id)}`, { method: 'DELETE' });
          toast('Flash sale deleted.');
          renderAdminFlashSales(container);
        } catch (err) {
          toast(err.message || 'Failed to delete flash sale.');
        }
      };
    });

    container.querySelectorAll('[data-toggle-deal]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-toggle-deal');
        const currentlyActive = btn.getAttribute('data-deal-active') === '1';
        try {
          await adminApiFetch(`/api/admin/deals/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive: !currentlyActive })
          });
          toast(`Deal ${currentlyActive ? 'paused' : 'activated'}.`);
          renderAdminFlashSales(container);
        } catch (err) {
          toast(err.message || 'Failed to update deal.');
        }
      };
    });

    container.querySelectorAll('[data-del-deal]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-del-deal');
        try {
          await adminApiFetch(`/api/admin/deals/${encodeURIComponent(id)}`, { method: 'DELETE' });
          toast('Deal deleted.');
          renderAdminFlashSales(container);
        } catch (err) {
          toast(err.message || 'Failed to delete deal.');
        }
      };
    });
  }

  async function renderAdminCoupons(container) {
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">DISCOUNT CAMPAIGNS · ${STORE_SLUG.toUpperCase()}</p>
          <h1>COUPON <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-red" id="adminAddNewCouponBtn">＋ CREATE COUPON</button>
      </div>
      <div class="data-table-wrapper" style="padding:24px; color:#999;">Loading coupons...</div>
    `;
    try {
      const coupons = await adminApiFetch(`/api/admin/coupons?store=${encodeURIComponent(STORE_SLUG)}`);
      DB.data.coupons = Array.isArray(coupons) ? coupons : [];
      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">DISCOUNT CAMPAIGNS · ${STORE_SLUG.toUpperCase()}</p>
            <h1>COUPON <em>MANAGEMENT</em></h1>
          </div>
          <button class="btn btn-red" id="adminAddNewCouponBtn">＋ CREATE COUPON</button>
        </div>

        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>COUPON CODE</th>
                <th>DISCOUNT</th>
                <th>MIN ORDER</th>
                <th>EXPIRY DATE</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              ${DB.data.coupons.length ? DB.data.coupons.map(c => `
                <tr>
                  <td><strong style="color:var(--red); font-size:14px; letter-spacing:1px;">${c.code}</strong></td>
                  <td><b>${String(c.type || '').toUpperCase() === 'PERCENTAGE' ? c.value + '%' : money(c.value)} OFF</b></td>
                  <td>${money(c.minOrder || 0)}</td>
                  <td>${c.expiryDate ? new Date(c.expiryDate).toLocaleDateString() : '—'}</td>
                  <td><span class="status-pill status-${c.isActive !== false ? 'active' : 'inactive'}">${c.isActive !== false ? 'Active' : 'Disabled'}</span></td>
                  <td>
                    <div class="action-btns">
                      <button class="table-btn danger" data-del-coupon="${c.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="6" style="text-align:center; padding:32px; color:#888;">No coupons found.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAdminSession();
        renderAdminLoginGate(container, 'coupons');
        return;
      }
      container.innerHTML = `<div class="data-table-wrapper" style="padding:24px; color:#ff8b8e;">Failed to load coupons: ${err.message}</div>`;
    }
  }

  // 6. Business Analytics (Sales & Growth)
  async function renderAdminAnalyticsBusiness(container) {
    container.innerHTML = '<div style="padding:30px; color:#aaa;">Loading live analytics overview...</div>';
    let overview = null;
    let dashData = null;
    let orders = [];
    try {
      const [ov, dash, ord] = await Promise.all([
        adminApiFetch(`/api/admin/analytics/overview?store=${encodeURIComponent(STORE_SLUG)}&days=30`).catch(() => null),
        adminApiFetch(`/api/admin/analytics/dashboard?store=${encodeURIComponent(STORE_SLUG)}&range=daily&days=30`).catch(() => null),
        adminApiFetch(`/api/admin/orders?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`).catch(() => null)
      ]);
      overview = dash?.kpis || ov;
      dashData = dash;
      orders = Array.isArray(ord) ? ord : (Array.isArray(ord?.orders) ? ord.orders : []);
    } catch {
      /* handled below */
    }

    const totalRevenue = Number(overview?.totalRevenue ?? overview?.revenue ?? orders.reduce((s, o) => s + Number(o.total || 0), 0));
    const totalOrders = Number(overview?.totalOrders ?? overview?.ordersCount ?? orders.length);
    const aov = Number(overview?.averageOrderValue ?? (totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0));
    const byStatus = overview?.ordersByStatus || {};

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">FINANCIAL INTELLIGENCE</p>
          <h1>BUSINESS & SALES <em>ANALYTICS</em></h1>
        </div>
        <button class="btn btn-secondary" id="exportBusinessReportBtn">EXPORT ORDERS REPORT (CSV) ↗</button>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">GROSS REVENUE (30D)</span>
          <span class="stat-value">${money(totalRevenue)}</span>
          <span class="stat-subtext">From /api/admin/analytics/overview</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">AVERAGE ORDER VALUE</span>
          <span class="stat-value">${money(aov)}</span>
          <span class="stat-subtext">Computed from live orders</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">TOTAL ORDERS (30D)</span>
          <span class="stat-value">${totalOrders}</span>
          <span class="stat-subtext">Active store volume</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">LOW STOCK ITEMS</span>
          <span class="stat-value">${overview?.lowStockCount ?? '—'}</span>
          <span class="stat-subtext">Inventory alerts</span>
        </div>
      </div>

      <div class="chart-box" style="margin-top:20px;">
        <h3 style="font:800 22px var(--display); margin:0 0 16px;">CATEGORY REVENUE BREAKDOWN</h3>
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${Array.isArray(dashData?.categoryBreakdown) && dashData.categoryBreakdown.length ? dashData.categoryBreakdown.map(cat => `
            <div>
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px;">
                <span><b>${cat.name}</b> (${money(cat.revenue || 0)})</span>
                <b>${cat.percent}%</b>
              </div>
              <div style="height:8px; background:#222; overflow:hidden;">
                <div style="height:100%; width:${cat.percent}%; background:var(--red);"></div>
              </div>
            </div>
          `).join('') : '<p style="color:#888; font-size:12px;">No category breakdown available for this period.</p>'}
        </div>
      </div>

      <div class="chart-box" style="margin-top:20px;">
        <h3 style="font:800 22px var(--display); margin:0 0 16px;">ORDERS BY STATUS</h3>
        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          ${Object.keys(byStatus).length ? Object.entries(byStatus).map(([st, cnt]) => `
            <div style="background:#191919; border:1px solid #333; padding:14px 18px; min-width:140px;">
              <small style="color:#888; font-size:10px; display:block;">${st}</small>
              <b style="font-size:22px; color:#fff;">${cnt}</b>
            </div>
          `).join('') : '<p style="color:#888; font-size:12px;">No status breakdown available for this period.</p>'}
        </div>
      </div>
    `;
    const expBtn = $('#exportBusinessReportBtn');
    if (expBtn) expBtn.onclick = () => exportOrdersToCSV();
  }

  // 7. Website Visitor Analytics
  async function renderAdminAnalyticsVisitors(container) {
    container.innerHTML = '<div style="padding:30px; color:#aaa;">Loading live visitor analytics...</div>';
    let v = null;
    try {
      v = await adminApiFetch(`/api/admin/analytics/visitors?store=${encodeURIComponent(STORE_SLUG)}&days=30`);
    } catch {
      v = null;
    }

    if (!v) {
      container.innerHTML = `
        <div class="admin-page-header">
          <div>
            <p class="eyebrow red-text">TRAFFIC & BEHAVIOR</p>
            <h1>WEBSITE VISITOR <em>ANALYTICS</em></h1>
          </div>
        </div>
        <div class="demo-data-notice"><span>ℹ</span><span>Unable to load visitor analytics from backend.</span></div>
      `;
      return;
    }

    const devices = Array.isArray(v.devices) ? v.devices : [];
    const sources = Array.isArray(v.trafficSources) ? v.trafficSources : [];
    const topPages = Array.isArray(v.topPages) ? v.topPages : [];

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">TRAFFIC & BEHAVIOR</p>
          <h1>WEBSITE VISITOR <em>ANALYTICS</em></h1>
        </div>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">TOTAL VISITORS (30D)</span>
          <span class="stat-value">${Number(v.totalVisitors || 0).toLocaleString()}</span>
          <span class="stat-subtext">${Number(v.uniqueVisitors || 0).toLocaleString()} unique</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">PAGE VIEWS</span>
          <span class="stat-value">${Number(v.pageViews || 0).toLocaleString()}</span>
          <span class="stat-subtext">${v.sessions ? `${v.sessions} sessions` : 'Live backend count'}</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">AVG SESSION DURATION</span>
          <span class="stat-value">${v.avgSessionDuration || '—'}</span>
          <span class="stat-subtext">Engaged browsing time</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">BOUNCE RATE</span>
          <span class="stat-value">${v.bounceRate || '—'}</span>
          <span class="stat-subtext">Session bounce rate</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:25px; margin-top:20px;">
        <div class="chart-box">
          <h3 style="font:800 20px var(--display); margin:0 0 16px;">DEVICE DISTRIBUTION</h3>
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${devices.length ? devices.map(d => `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px;">
                  <span>${d.type || d.name}</span>
                  <b>${d.percent}%</b>
                </div>
                <div style="height:8px; background:#222; overflow:hidden;">
                  <div style="height:100%; width:${d.percent}%; background:#3b82f6;"></div>
                </div>
              </div>
            `).join('') : '<p style="color:#888; font-size:12px;">No device data recorded yet.</p>'}
          </div>
        </div>

        <div class="chart-box">
          <h3 style="font:800 20px var(--display); margin:0 0 16px;">TRAFFIC SOURCES</h3>
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${sources.length ? sources.map(s => `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px;">
                  <span>${s.source || s.name}</span>
                  <b>${s.percent}%</b>
                </div>
                <div style="height:8px; background:#222; overflow:hidden;">
                  <div style="height:100%; width:${s.percent}%; background:var(--red);"></div>
                </div>
              </div>
            `).join('') : '<p style="color:#888; font-size:12px;">No traffic source data recorded yet.</p>'}
          </div>
        </div>
      </div>

      <div style="margin-top:25px;">
        <h3 style="font:800 20px var(--display); margin:0 0 12px;">MOST VISITED PAGES</h3>
        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr><th>PAGE PATH</th><th>PAGE TITLE</th><th>TOTAL VIEWS</th></tr>
            </thead>
            <tbody>
              ${topPages.length ? topPages.map(tp => `
                <tr>
                  <td><code>${tp.path}</code></td>
                  <td>${tp.title || '—'}</td>
                  <td><strong>${Number(tp.views || 0).toLocaleString()}</strong></td>
                </tr>
              `).join('') : '<tr><td colspan="3" style="text-align:center; color:#888; padding:20px;">No page views recorded yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // 8. Customer Analytics & CLV
  async function renderAdminAnalyticsCustomers(container) {
    container.innerHTML = '<div style="padding:30px; color:#aaa;">Loading live customer metrics...</div>';
    let customers = [];
    try {
      const data = await adminApiFetch(`/api/admin/customers?store=${encodeURIComponent(STORE_SLUG)}&page=1&limit=50`);
      customers = Array.isArray(data) ? data : (Array.isArray(data?.customers) ? data.customers : (Array.isArray(data?.items) ? data.items : []));
    } catch {
      customers = [];
    }

    const totalSpend = customers.reduce((s, c) => s + Number(c.totalSpent || 0), 0);
    const repeatCount = customers.filter(c => Number(c.ordersCount ?? c._count?.orders ?? 0) > 1).length;
    const repeatRate = customers.length > 0 ? `${Math.round((repeatCount / customers.length) * 100)}%` : '0%';
    const avgSpend = customers.length > 0 ? Math.round(totalSpend / customers.length) : 0;

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">RETENTION & COHORTS</p>
          <h1>CUSTOMER <em>ANALYTICS</em></h1>
        </div>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">TOTAL CUSTOMERS</span>
          <span class="stat-value">${customers.length}</span>
          <span class="stat-subtext">From /api/admin/customers</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">REPEAT PURCHASE RATE</span>
          <span class="stat-value">${repeatRate}</span>
          <span class="stat-subtext">${repeatCount} returning buyers</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">CUMULATIVE SPEND</span>
          <span class="stat-value">${money(totalSpend)}</span>
          <span class="stat-subtext">Across listed customers</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">AVG CUSTOMER SPEND</span>
          <span class="stat-value">${money(avgSpend)}</span>
          <span class="stat-subtext">Lifetime average</span>
        </div>
      </div>
    `;
  }

  // 9. Reviews & Testimonials Moderation
  async function renderAdminReviews(container) {
    let reviews = [];
    try {
      const data = await adminApiFetch(`/api/admin/reviews?store=${encodeURIComponent(STORE_SLUG)}`);
      reviews = Array.isArray(data) ? data : (Array.isArray(data?.reviews) ? data.reviews : []);
    } catch {
      reviews = DB.getReviews();
    }

    const normStatus = s => (s || 'PENDING').toUpperCase();
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">TRUST & VERIFICATION</p>
          <h1>REVIEWS & <em>TESTIMONIALS</em></h1>
        </div>
      </div>

      <div class="admin-tabs-bar" id="reviewFilterTabs">
        <button class="admin-tab active" data-rev-filter="all">All Reviews (${reviews.length})</button>
        <button class="admin-tab" data-rev-filter="PENDING">Pending Moderation (${reviews.filter(r => normStatus(r.status) === 'PENDING').length})</button>
        <button class="admin-tab" data-rev-filter="APPROVED">Approved (${reviews.filter(r => normStatus(r.status) === 'APPROVED').length})</button>
        <button class="admin-tab" data-rev-filter="REJECTED">Rejected</button>
      </div>

      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>PRODUCT</th>
              <th>CUSTOMER</th>
              <th>RATING</th>
              <th>HEADLINE & COMMENT</th>
              <th>DATE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody id="adminReviewsTableBody">
            ${reviews.map(r => createReviewRowHTML(r)).join('')}
          </tbody>
        </table>
      </div>
    `;

    $$('#reviewFilterTabs .admin-tab').forEach(tab => {
      tab.onclick = () => {
        $$('#reviewFilterTabs .admin-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const filter = tab.getAttribute('data-rev-filter');
        const filtered = filter === 'all' ? reviews : reviews.filter(r => normStatus(r.status) === filter);
        $('#adminReviewsTableBody').innerHTML = filtered.map(r => createReviewRowHTML(r)).join('');
      };
    });
  }

  function createReviewRowHTML(r) {
    const status = (r.status || 'PENDING').toUpperCase();
    const prodName = r.product?.name || r.productName || r.productId || 'Product';
    const custName = r.customer?.name || r.customerName || 'Guest';
    const dateStr = r.date || (r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '');
    const rating = Math.max(1, Math.min(5, Number(r.rating) || 5));
    return `
      <tr>
        <td><b>${prodName}</b></td>
        <td>${custName}</td>
        <td><span class="stars" style="font-size:11px;">${'★'.repeat(rating)}</span></td>
        <td>
          <b>${r.title || ''}</b><br>
          <small style="color:#aaa;">"${r.comment || ''}"</small>
        </td>
        <td>${dateStr}</td>
        <td><span class="status-pill status-${status.toLowerCase()}">${status}</span></td>
        <td>
          <div class="action-btns">
            ${status !== 'APPROVED' ? `<button class="table-btn" data-approve-rev="${r.id}">Approve</button>` : ''}
            ${status !== 'REJECTED' ? `<button class="table-btn danger" data-reject-rev="${r.id}">Reject</button>` : ''}
            <button class="table-btn danger" data-del-rev="${r.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  // 10. Roles, RBAC & Security
  async function renderAdminSecurity(container) {
    container.innerHTML = '<div style="padding:30px; color:#aaa;">Loading live RBAC roles & operators...</div>';
    let roles = [];
    let users = [];
    let auditLogs = [];
    let loginHistory = [];
    let loadErr = '';
    try {
      const [rolesRes, usersRes, auditRes, loginRes] = await Promise.all([
        adminApiFetch('/api/admin/roles'),
        adminApiFetch('/api/admin/users'),
        adminApiFetch('/api/admin/audit-logs?page=1&limit=20').catch(() => null),
        adminApiFetch('/api/admin/login-history?page=1&limit=20').catch(() => null)
      ]);
      roles = Array.isArray(rolesRes) ? rolesRes : (Array.isArray(rolesRes?.roles) ? rolesRes.roles : []);
      users = Array.isArray(usersRes) ? usersRes : (Array.isArray(usersRes?.users) ? usersRes.users : []);
      auditLogs = Array.isArray(auditRes) ? auditRes : (Array.isArray(auditRes?.items) ? auditRes.items : []);
      loginHistory = Array.isArray(loginRes) ? loginRes : (Array.isArray(loginRes?.items) ? loginRes.items : []);
    } catch (err) {
      loadErr = err.message || 'Super Admin permission required to view RBAC roles and users.';
    }

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">AUTHENTICATION & COMPLIANCE</p>
          <h1>SECURITY & <em>ACCESS CONTROL</em></h1>
        </div>
        <button class="btn btn-red" id="addOperatorBtn">＋ ADD OPERATOR</button>
      </div>

      ${loadErr ? `<div class="demo-data-notice"><span>⚠</span><span>${loadErr}</span></div>` : ''}

      <!-- Roles Summary -->
      <h3 style="font:800 22px var(--display); margin:20px 0 12px;">ADMIN ROLES & PERMISSIONS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>ROLE NAME</th>
              <th>ACTIVE USERS</th>
              <th>PERMISSIONS & DESCRIPTION</th>
            </tr>
          </thead>
          <tbody>
            ${!roles.length ? '<tr><td colspan="3" style="text-align:center; color:#888; padding:20px;">No roles loaded.</td></tr>' : roles.map(r => `
              <tr>
                <td><strong style="color:#fff;">${r.name}</strong></td>
                <td><strong>${r._count?.users ?? r.usersCount ?? 0} Assigned</strong></td>
                <td>${r.description || ''}${Array.isArray(r.permissions) ? `<br><small style="color:#888;">${r.permissions.join(', ')}</small>` : ''}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <!-- Admin Users Table -->
      <h3 style="font:800 22px var(--display); margin:30px 0 12px;">AUTHORIZED ADMIN OPERATORS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>NAME</th>
              <th>EMAIL</th>
              <th>ROLE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${!users.length ? '<tr><td colspan="5" style="text-align:center; color:#888; padding:20px;">No admin users loaded.</td></tr>' : users.map(u => {
              const roleLabel = typeof u.role === 'string' ? u.role : (u.role?.name || 'Admin');
              const st = (u.status || 'ACTIVE').toUpperCase();
              return `
              <tr>
                <td><b>${u.name}</b></td>
                <td><code>${u.email}</code></td>
                <td><span style="color:var(--red); font-weight:700;">${roleLabel}</span></td>
                <td><span class="status-pill status-${st === 'ACTIVE' ? 'active' : 'inactive'}">${st}</span></td>
                <td><button class="table-btn danger" data-del-admin-user="${u.id}">Delete</button></td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <h3 style="font:800 22px var(--display); margin:30px 0 12px;">LIVE AUDIT LOGS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>TIMESTAMP</th><th>OPERATOR</th><th>ACTION</th><th>RESOURCE</th><th>IP ADDRESS</th></tr>
          </thead>
          <tbody>
            ${!auditLogs.length ? '<tr><td colspan="5" style="text-align:center; color:#888; padding:20px;">No audit log entries.</td></tr>' : auditLogs.map(l => `
              <tr>
                <td>${l.createdAt ? new Date(l.createdAt).toLocaleString('en-IN') : '—'}</td>
                <td><b>${l.adminUser?.name || l.adminUser?.email || 'Admin'}</b></td>
                <td><code>${l.action}</code></td>
                <td>${l.resource || '—'} ${l.resourceId ? `(${l.resourceId})` : ''}</td>
                <td><code>${l.ipAddress || '—'}</code></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <h3 style="font:800 22px var(--display); margin:30px 0 12px;">ADMIN LOGIN HISTORY</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>TIMESTAMP</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>IP ADDRESS</th></tr>
          </thead>
          <tbody>
            ${!loginHistory.length ? '<tr><td colspan="5" style="text-align:center; color:#888; padding:20px;">No login history entries.</td></tr>' : loginHistory.map(lh => `
              <tr>
                <td>${lh.createdAt ? new Date(lh.createdAt).toLocaleString('en-IN') : '—'}</td>
                <td><code>${lh.email}</code></td>
                <td>${lh.role || '—'}</td>
                <td><span class="status-pill status-${lh.status === 'SUCCESS' ? 'active' : 'cancelled'}">${lh.status}</span></td>
                <td><code>${lh.ipAddress || '—'}</code></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    $('#addOperatorBtn').onclick = () => openAdminUserModal(roles);
    container.querySelectorAll('[data-del-admin-user]').forEach(btn => {
      btn.onclick = async () => {
        const uid = btn.getAttribute('data-del-admin-user');
        try {
          await adminApiFetch(`/api/admin/users/${encodeURIComponent(uid)}`, { method: 'DELETE' });
          toast('Admin user removed.');
          renderAdminSecurity(container);
        } catch (err) {
          toast(err.message || 'Failed to delete admin user.');
        }
      };
    });
  }

  // 11. Website & Store Settings
  async function renderAdminSettings(container) {
    try {
      const liveSettings = await adminApiFetch(`/api/admin/settings?store=${encodeURIComponent(STORE_SLUG)}`);
      if (liveSettings && typeof liveSettings === 'object') {
        DB.data.settings = Object.assign({}, DB.data.settings || {}, liveSettings);
      }
    } catch {
      /* fallback to cached settings */
    }
    const s = DB.getSettings();

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">GLOBAL CONFIGURATION</p>
          <h1>STORE & WEBSITE <em>SETTINGS</em></h1>
        </div>
        <button class="btn btn-red" id="saveAllSettingsBtn">SAVE ALL CHANGES ↗</button>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:25px;">
        <!-- General Store Settings -->
        <div style="background:#141414; border:1px solid var(--line); padding:24px;">
          <h3 style="font:800 20px var(--display); margin:0 0 18px;">GENERAL STORE PROFILE</h3>
          <form id="settingsGeneralForm" style="display:flex; flex-direction:column; gap:12px;">
            <div class="form-group">
              <label>STORE BRAND NAME</label>
              <input id="setStoreName" value="${s.storeName}">
            </div>
            <div class="form-group">
              <label>OFFICIAL TAGLINE</label>
              <input id="setTagline" value="${s.tagline}">
            </div>
            <div class="form-group">
              <label>CUSTOMER SUPPORT EMAIL</label>
              <input id="setSupportEmail" value="${s.supportEmail}">
            </div>
            <div class="form-group">
              <label>CUSTOMER SUPPORT PHONE</label>
              <input id="setSupportPhone" value="${s.supportPhone}">
            </div>
            <div class="form-group">
              <label>REGISTERED GSTIN NUMBER</label>
              <input id="setGstin" value="${s.gstin}">
            </div>
            <div class="form-group">
              <label>FLAGSHIP WAREHOUSE ADDRESS</label>
              <textarea id="setAddress" rows="2">${s.address}</textarea>
            </div>
          </form>
        </div>

        <!-- Shipping & Tax -->
        <div style="display:flex; flex-direction:column; gap:20px;">
          <div style="background:#141414; border:1px solid var(--line); padding:24px;">
            <h3 style="font:800 20px var(--display); margin:0 0 18px;">SHIPPING & TAXATION</h3>
            <div style="display:flex; flex-direction:column; gap:12px;">
              <div class="form-group">
                <label>FREE SHIPPING MINIMUM AMOUNT (₹)</label>
                <input id="setFreeShip" type="number" value="${s.freeShippingThreshold}">
              </div>
              <div class="form-group">
                <label>STANDARD SHIPPING CHARGE (₹)</label>
                <input id="setStdShip" type="number" value="${s.standardShippingFee}">
              </div>
              <div class="form-group">
                <label>EXPRESS DISPATCH CHARGE (₹)</label>
                <input id="setExpShip" type="number" value="${s.expressShippingFee}">
              </div>
              <div class="form-group">
                <label>GST TAX PERCENTAGE (%)</label>
                <input id="setTax" type="number" value="${s.taxPercentage}">
              </div>
            </div>
          </div>

          <div style="background:#141414; border:1px solid var(--line); padding:24px;">
            <h3 style="font:800 20px var(--display); margin:0 0 14px;">PAYMENT GATEWAY INTEGRATIONS</h3>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <label style="display:flex; align-items:center; gap:10px; cursor:pointer;">
                <input type="checkbox" id="setGwRazorpay" ${s.gateways.razorpay ? 'checked' : ''}>
                <span>Razorpay (UPI, Credit/Debit, Net Banking)</span>
              </label>
              <label style="display:flex; align-items:center; gap:10px; cursor:pointer;">
                <input type="checkbox" id="setGwCod" ${s.gateways.cod ? 'checked' : ''}>
                <span>Cash on Delivery (Doorstep settlement)</span>
              </label>
              <label style="display:flex; align-items:center; gap:10px; cursor:pointer;">
                <input type="checkbox" id="setGwStripe" ${s.gateways.stripe ? 'checked' : ''}>
                <span>Stripe International Card Processing (Test Mode)</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    `;

    $('#saveAllSettingsBtn').onclick = async () => {
      const updated = {
        storeName: $('#setStoreName').value,
        tagline: $('#setTagline').value,
        gstin: $('#setGstin').value,
        freeShippingThreshold: Number($('#setFreeShip').value),
        standardShippingFee: Number($('#setStdShip').value),
        taxPercentage: Number($('#setTax').value),
        gateways: {
          razorpay: $('#setGwRazorpay').checked,
          cod: $('#setGwCod').checked,
          upi: $('#setGwStripe') ? $('#setGwStripe').checked : true
        }
      };
      try {
        const saved = await adminApiFetch(`/api/admin/settings/${encodeURIComponent(STORE_SLUG)}`, {
          method: 'PUT',
          body: JSON.stringify(updated)
        });
        DB.data.settings = Object.assign({}, DB.data.settings || {}, saved || updated);
        toast('Store settings saved to backend!');
      } catch (err) {
        toast(err.message || 'Failed to save settings.');
      }
    };
  }

  // =========================================================================
  // HELPER HTML FACTORIES
  // =========================================================================
  function createProductCardHTML(p) {
    const isSaved = State.wishlist.includes(p.id);
    return `
      <article class="product-card">
        <div class="product-image" data-view-product="${p.id}">
          <img src="${p.image}" alt="${p.name}" loading="lazy">
          <span class="product-tag">${p.tag || 'NEW DROP'}</span>
          <button class="wish-toggle ${isSaved ? 'saved' : ''}" data-wish-toggle="${p.id}" aria-label="Toggle wishlist for ${p.name}">
            ${isSaved ? '♥' : '♡'}
          </button>
        </div>
        <div class="product-info">
          <span class="product-category">${getProductCatName(p)}</span>
          <h3 data-view-product="${p.id}" style="cursor:pointer;">${p.name}</h3>
          <div class="price-row">
            <span class="price">${money(p.price)}</span>
            ${(p.oldPrice ?? p.old) ? `<span class="old-price">${money(p.oldPrice ?? p.old)}</span>` : ''}
            ${(p.discount ?? 0) > 0 ? `<span class="discount">${p.discount}% OFF</span>` : ''}
          </div>
          <button class="add-btn" data-quick-add="${p.id}">＋ &nbsp; ADD TO CART</button>
        </div>
      </article>
    `;
  }

  // =========================================================================
  // GLOBAL EVENT LISTENERS & DELEGATION
  // =========================================================================
  function setupEventListeners() {
    // Hash change router listener
    window.addEventListener('hashchange', handleRoute);

    // Global click delegation
    document.addEventListener('click', e => {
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
      if (viewEl) {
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
        const defSize = (prod && prod.sizes && prod.sizes[0]) || 'Standard';
        const defColor = (prod && prod.colors && prod.colors[0]) || 'Default';
        addToCart(id, defSize, defColor, 1);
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

      // Category select buttons
      const catBtn = e.target.closest('[data-select-cat]');
      if (catBtn) {
        State.shopCategory = catBtn.getAttribute('data-select-cat');
        navigateTo('#/shop');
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
        State.selectedDetailSize = sizeChip.getAttribute('data-size-val');
        $$('#detailSizeChips button').forEach(b => b.classList.toggle('active', b === sizeChip));
        if (State.currentDetailProduct) updateDetailStockBadge(State.currentDetailProduct);
        return;
      }

      // Product detail color chip
      const colorChip = e.target.closest('[data-color-val]');
      if (colorChip) {
        State.selectedDetailColor = colorChip.getAttribute('data-color-val');
        $$('#detailColorChips button').forEach(b => b.classList.toggle('active', b === colorChip));
        if (State.currentDetailProduct) updateDetailStockBadge(State.currentDetailProduct);
        return;
      }

      // Admin subpage navigation click
      const adminNavItem = e.target.closest('.admin-nav-item');
      if (adminNavItem) {
        const page = adminNavItem.getAttribute('data-admin-page');
        navigateTo(`#/admin/${page}`);
        return;
      }

      // Admin View / Update Order
      const adminOrderView = e.target.closest('[data-admin-view-order]');
      if (adminOrderView) {
        const orderId = adminOrderView.getAttribute('data-admin-view-order');
        openAdminOrderModal(orderId);
        return;
      }

      // Print Invoice button
      const invoiceBtn = e.target.closest('[data-print-invoice]');
      if (invoiceBtn) {
        const orderId = invoiceBtn.getAttribute('data-print-invoice');
        openInvoiceModal(orderId);
        return;
      }

      // Admin edit product
      const editProdBtn = e.target.closest('[data-edit-prod]');
      if (editProdBtn) {
        const prodId = editProdBtn.getAttribute('data-edit-prod');
        openProductFormModal(prodId);
        return;
      }

      // Admin delete product
      const delProdBtn = e.target.closest('[data-del-prod]');
      if (delProdBtn) {
        const prodId = delProdBtn.getAttribute('data-del-prod');
        confirmAction('Delete Product?', 'This product will be permanently removed from your catalog.', async () => {
          try {
            await adminApiFetch(`/api/admin/products/${encodeURIComponent(prodId)}`, { method: 'DELETE' });
            toast('Product deleted.');
            renderAdminProducts($('#adminContent'));
          } catch (err) {
            if (err.status === 401 || err.status === 403) {
              clearAdminSession();
              renderAdminLoginGate($('#adminContent'), 'products');
            } else {
              toast(err.message || 'Failed to delete product.');
            }
          }
        });
        return;
      }

      // Admin edit category
      const editCatBtn = e.target.closest('[data-edit-cat]');
      if (editCatBtn) {
        const catId = editCatBtn.getAttribute('data-edit-cat');
        openCategoryFormModal(catId);
        return;
      }

      // Admin toggle category status
      const toggleCatBtn = e.target.closest('[data-toggle-cat-status]');
      if (toggleCatBtn) {
        const catId = toggleCatBtn.getAttribute('data-toggle-cat-status');
        const nextStatus = toggleCatBtn.getAttribute('data-next-status');
        adminApiFetch(`/api/admin/categories/${encodeURIComponent(catId)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        })
          .then(() => {
            toast(`Category marked ${nextStatus}.`);
            renderAdminCategories($('#adminContent'));
          })
          .catch(err => {
            if (err.status === 401 || err.status === 403) {
              clearAdminSession();
              renderAdminLoginGate($('#adminContent'), 'categories');
            } else {
              toast(err.message || 'Failed to update status.');
            }
          });
        return;
      }

      // Admin delete category
      const delCatBtn = e.target.closest('[data-del-cat]');
      if (delCatBtn) {
        const catId = delCatBtn.getAttribute('data-del-cat');
        confirmAction('Delete Category?', 'Deleting this category does not delete its products.', async () => {
          try {
            await adminApiFetch(`/api/admin/categories/${encodeURIComponent(catId)}`, {
              method: 'DELETE'
            });
            toast('Category deleted.');
            renderAdminCategories($('#adminContent'));
          } catch (err) {
            if (err.status === 401 || err.status === 403) {
              clearAdminSession();
              renderAdminLoginGate($('#adminContent'), 'categories');
            } else {
              toast(err.message || 'Failed to delete category.');
            }
          }
        });
        return;
      }

      // Admin edit banner
      const editBannerBtn = e.target.closest('[data-edit-banner]');
      if (editBannerBtn) {
        const bId = editBannerBtn.getAttribute('data-edit-banner');
        openBannerFormModal(bId);
        return;
      }

      // Admin delete banner
      const delBannerBtn = e.target.closest('[data-del-banner]');
      if (delBannerBtn) {
        const bId = delBannerBtn.getAttribute('data-del-banner');
        confirmAction('Delete Banner?', 'This promotional banner will be removed.', async () => {
          try {
            await adminApiFetch(`/api/admin/banners/${encodeURIComponent(bId)}`, { method: 'DELETE' });
            toast('Banner deleted.');
            renderAdminBanners($('#adminContent'));
          } catch (err) {
            toast(err.message || 'Failed to delete banner.');
          }
        });
        return;
      }

      // Admin review approval
      const appRevBtn = e.target.closest('[data-approve-rev]');
      if (appRevBtn) {
        const id = appRevBtn.getAttribute('data-approve-rev');
        adminApiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'APPROVED' })
        }).then(() => {
          toast('Review approved and live on public site.');
          renderAdminReviews($('#adminContent'));
        }).catch(err => toast(err.message || 'Failed to approve review.'));
        return;
      }

      // Admin review reject
      const rejRevBtn = e.target.closest('[data-reject-rev]');
      if (rejRevBtn) {
        const id = rejRevBtn.getAttribute('data-reject-rev');
        adminApiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'REJECTED' })
        }).then(() => {
          toast('Review rejected.');
          renderAdminReviews($('#adminContent'));
        }).catch(err => toast(err.message || 'Failed to reject review.'));
        return;
      }

      // Admin review delete
      const delRevBtn = e.target.closest('[data-del-rev]');
      if (delRevBtn) {
        const id = delRevBtn.getAttribute('data-del-rev');
        adminApiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
          method: 'DELETE'
        }).then(() => {
          toast('Review removed.');
          renderAdminReviews($('#adminContent'));
        }).catch(err => toast(err.message || 'Failed to delete review.'));
        return;
      }

      // Admin customer inspect
      const inspectCust = e.target.closest('[data-inspect-cust]');
      if (inspectCust) {
        const id = inspectCust.getAttribute('data-inspect-cust');
        openCustomerDetailsModal(id);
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
        State.user = { id: 0, name: 'Guest Client', email: '', phone: '' };
        persistState();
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
        State.shopMaxPrice = 30000;
        $('#minPriceInput').value = 0;
        $('#maxPriceInput').value = 30000;
        applyShopFiltersAndRender();
        return;
      }
      if (e.target.hasAttribute('data-clear-rating')) {
        State.shopMinRating = 0;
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
    });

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
      $('#mainNav').classList.toggle('open');
    };

    // Public search box
    $('#searchInput').oninput = e => {
      State.shopSearch = e.target.value.trim();
      if (State.currentRoute !== 'shop') {
        navigateTo('#/shop');
      } else {
        applyShopFiltersAndRender();
      }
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
      addToCart(id, State.selectedDetailSize, State.selectedDetailColor, State.detailQty);
    };

    // Product Detail Buy Now
    $('#detailBuyNowBtn').onclick = async () => {
      const pathParts = State.currentRoute.split('/');
      const id = (State.currentDetailProduct && State.currentDetailProduct.id) || pathParts[1];
      if (!id) return;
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
      toggleWishlist(id);
      const isSaved = State.wishlist.includes(id);
      $('#detailWishBtn').textContent = isSaved ? '♥' : '♡';
      $('#detailWishBtn').classList.toggle('saved', isSaved);
    };

    // Write review button
    $('#openReviewFormBtn').onclick = () => {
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
      const pathParts = State.currentRoute.split('/');
      const id = pathParts[1] || '';
      const payload = {
        rating: State.newReviewRating || 5,
        title: $('#revTitle').value.trim(),
        comment: $('#revComment').value.trim(),
        customerName: $('#revName').value.trim()
      };
      try {
        await customerApiFetch(`/api/products/${encodeURIComponent(id)}/reviews`, {
          method: 'POST',
          body: JSON.stringify(payload)
        }, false);
        toast('Thank you! Your review has been submitted for moderation.');
        $('#writeReviewForm').reset();
        $('#writeReviewCard').style.display = 'none';
        renderProductReviews(id);
      } catch (err) {
        toast(err.message || 'Unable to submit review.');
      }
    };

    // Coupon code apply on Cart page (Real API)
    $('#applyCartCouponBtn').onclick = async () => {
      const input = $('#cartCouponInput');
      const msg = $('#couponMessage');
      const code = (input.value || '').trim().toUpperCase();

      if (!code) {
        msg.textContent = 'Please enter a valid coupon code.';
        msg.style.color = '#ef4444';
        return;
      }

      const subtotal = State.cart.reduce((sum, line) => {
        const p = DB.getProduct(line.id);
        const price = line.unitPrice ?? (p ? p.price : 0);
        return sum + price * line.qty;
      }, 0);

      try {
        const result = await publicApiFetch('/api/coupons/validate', {
          method: 'POST',
          body: JSON.stringify({ code, store: STORE_SLUG, subtotal })
        });
        State.appliedCoupon = result;
        persistState();
        msg.textContent = `Coupon ${result.code} applied! (-${money(result.discount)})`;
        msg.style.color = '#4ade80';
        calculateAndUpdateCart();
      } catch (err) {
        msg.textContent = err.message || 'Invalid or expired promo code.';
        msg.style.color = '#ef4444';
      }
    };

    // Checkout Form Submit
    $('#fullCheckoutForm').onsubmit = async e => {
      e.preventDefault();
      if (!State.cart.length) {
        toast('Your cart is empty.');
        return;
      }

      try {
        const stockCheck = await publicApiFetch('/api/products/check-stock', {
          method: 'POST',
          body: JSON.stringify(
            State.cart.map(line => ({
              productId: String(line.id),
              size: line.size,
              color: line.color,
              qty: Number(line.qty || 1)
            }))
          )
        });
        if (stockCheck && stockCheck.allAvailable === false) {
          const failed = (stockCheck.items || []).find(it => !it.available);
          toast(
            failed
              ? `${failed.reason || 'Insufficient stock'} (Available: ${failed.availableStock})`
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
            paymentMethod: 'ONLINE',
            items: State.cart.map(line => ({
              productId: String(line.id),
              size: line.size,
              color: line.color,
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
        toast(`Order #${primaryOrder.orderNumber || primaryOrder.id} placed!`);
        navigateTo(`#/order-confirmation/${primaryOrder.id}`);
      } catch (err) {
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
    $('#newsletterForm').onsubmit = e => {
      e.preventDefault();
      toast("You're subscribed to Dream Decore Studio Drops by Dzone!");
      $('#newsletterForm').reset();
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
        toast('Your inquiry has reached the Dream Decore Concierge team.');
        form.reset();
      } catch (err) {
        toast(err.message || 'Unable to send inquiry right now.');
      }
    };

    // Admin Add Product button trigger
    document.addEventListener('click', e => {
      if (e.target.id === 'adminAddNewProductBtn') {
        openProductFormModal();
      }
      if (e.target.id === 'adminAddNewCategoryBtn') {
        openCategoryFormModal();
      }
      if (e.target.id === 'adminAddNewCouponBtn') {
        openCouponFormModal();
      }
      if (e.target.id === 'adminAddNewBannerBtn') {
        openBannerFormModal();
      }
      if (e.target.id === 'exportSalesQuickBtn' || e.target.id === 'exportBusinessReportBtn' || e.target.id === 'exportOrdersCsvBtn') {
        exportOrdersToCSV();
      }
    });

    // Admin Logout
    const adminLogoutBtn = $('#adminHeaderLogoutBtn');
    if (adminLogoutBtn) {
      adminLogoutBtn.onclick = async () => {
        if (adminLogoutBtn.disabled) return;
        const prevText = adminLogoutBtn.textContent;
        adminLogoutBtn.disabled = true;
        adminLogoutBtn.textContent = 'SIGNING OUT...';
        let backendOk = true;
        try {
          backendOk = await clearAdminSession();
        } catch {
          backendOk = false;
        } finally {
          adminLogoutBtn.disabled = false;
          adminLogoutBtn.textContent = prevText;
          if ($('#adminContent')) $('#adminContent').innerHTML = '';
          if ($('#adminNoticeDropdown')) $('#adminNoticeDropdown').classList.remove('show');
          if ($('#adminSearchResults')) $('#adminSearchResults').classList.remove('show');
          closeAllModalsAndDrawers();
          syncAdminIndicators();
          window.location.replace('#/');
          handleRoute();
          toast(backendOk ? 'Signed out from Admin Console.' : 'Signed out locally (server session revocation failed).');
        }
      };
    }

    // Admin Notification Bell Toggle
    $('#adminNoticeBtn').onclick = e => {
      e.stopPropagation();
      const drop = $('#adminNoticeDropdown');
      drop.classList.toggle('show');
      if (drop.classList.contains('show')) {
        renderAdminNotifications();
      }
    };

    // Admin Global Search Input
    $('#adminSearchInput').oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      const resContainer = $('#adminSearchResults');
      if (!q) {
        resContainer.classList.remove('show');
        return;
      }
      renderAdminSearchResults(q);
    };

    // Close admin dropdowns when clicking outside
    document.addEventListener('click', e => {
      if (!e.target.closest('#adminNoticeDropdown') && !e.target.closest('#adminNoticeBtn')) {
        if ($('#adminNoticeDropdown')) $('#adminNoticeDropdown').classList.remove('show');
      }
      if (!e.target.closest('#adminSearchResults') && !e.target.closest('#adminSearchInput')) {
        if ($('#adminSearchResults')) $('#adminSearchResults').classList.remove('show');
      }
    });
  }

  async function renderAdminNotifications() {
    const drop = $('#adminNoticeDropdown');
    if (!drop) return;
    drop.innerHTML = `<div style="padding:14px 16px; color:#888; font-size:11px;">Loading notifications...</div>`;

    let notifs = [];
    try {
      const res = await adminApiFetch(`/api/admin/notifications?store=${encodeURIComponent(STORE_SLUG)}`);
      notifs = Array.isArray(res) ? res : (Array.isArray(res?.items) ? res.items : []);
    } catch {
      notifs = [];
    }

    drop.innerHTML = `
      <div style="padding:12px 16px; border-bottom:1px solid #282828; display:flex; justify-content:space-between; align-items:center;">
        <b style="font-size:12px; font-weight:800; letter-spacing:1px;">NOTIFICATIONS</b>
        <button type="button" id="markAllAdminNotifsBtn" style="background:none; border:none; color:var(--red); font-size:11px; font-weight:700; cursor:pointer;">Mark all read</button>
      </div>
      ${notifs.length ? notifs.map(n => `
        <div class="notice-item" data-notif-id="${n.id}" data-notif-link="${n.link || '#/admin'}" style="opacity:${n.isRead ? '0.6' : '1'};">
          <div class="notice-dot ${n.isRead ? 'blue' : 'green'}"></div>
          <div>
            <b>${n.title || 'Alert'}</b><br>
            <small style="color:#888;">${n.message || ''}</small>
          </div>
        </div>
      `).join('') : '<div style="padding:16px; color:#888; font-size:11px; text-align:center;">All caught up — no pending alerts.</div>'}
    `;

    const markAllBtn = $('#markAllAdminNotifsBtn');
    if (markAllBtn) {
      markAllBtn.onclick = async ev => {
        ev.stopPropagation();
        await adminApiFetch('/api/admin/notifications/read-all', {
          method: 'POST',
          body: JSON.stringify({ store: STORE_SLUG })
        }).catch(() => {});
        renderAdminNotifications();
      };
    }
    drop.querySelectorAll('[data-notif-id]').forEach(el => {
      el.onclick = async () => {
        const nid = el.getAttribute('data-notif-id');
        const link = el.getAttribute('data-notif-link') || '#/admin';
        await adminApiFetch(`/api/admin/notifications/${encodeURIComponent(nid)}/read`, { method: 'PATCH' }).catch(() => {});
        window.location.hash = link;
        drop.classList.remove('show');
      };
    });
  }

  async function renderAdminSearchResults(q) {
    const resContainer = $('#adminSearchResults');
    if (!resContainer) return;
    const query = (q || '').trim();
    if (!query) {
      resContainer.classList.remove('show');
      return;
    }

    let data = { products: [], orders: [], customers: [] };
    try {
      const res = await adminApiFetch(`/api/admin/search?q=${encodeURIComponent(query)}&store=${encodeURIComponent(STORE_SLUG)}&limit=5`);
      if (res && typeof res === 'object') data = res;
    } catch {
      /* empty */
    }

    const prods = Array.isArray(data.products) ? data.products : [];
    const orders = Array.isArray(data.orders) ? data.orders : [];
    const custs = Array.isArray(data.customers) ? data.customers : [];

    if (!prods.length && !orders.length && !custs.length) {
      resContainer.innerHTML = `<div style="padding:15px; color:#888; font-size:11px; text-align:center;">No matching records found</div>`;
      resContainer.classList.add('show');
      return;
    }

    let html = '';
    if (prods.length) {
      html += `<div class="search-result-group-title">Products (${prods.length})</div>`;
      prods.forEach(p => {
        html += `
          <div class="search-result-item" onclick="window.location.hash='#/admin/products'; document.getElementById('adminSearchResults').classList.remove('show');">
            <span><strong>${p.name}</strong> <small style="color:#777;">(${p.sku || '—'})</small></span>
            <b>${money(p.price || 0)}</b>
          </div>
        `;
      });
    }

    if (orders.length) {
      html += `<div class="search-result-group-title">Orders (${orders.length})</div>`;
      orders.forEach(o => {
        const status = (o.orderStatus || 'CONFIRMED').toUpperCase();
        html += `
          <div class="search-result-item" onclick="window.location.hash='#/admin/orders'; document.getElementById('adminSearchResults').classList.remove('show');">
            <span><strong>#${o.orderNumber || o.id}</strong> — ${o.customer?.name || 'Order'}</span>
            <span class="status-pill status-${status.toLowerCase()}" style="font-size:8px;">${status}</span>
          </div>
        `;
      });
    }

    if (custs.length) {
      html += `<div class="search-result-group-title">Customers (${custs.length})</div>`;
      custs.forEach(c => {
        html += `
          <div class="search-result-item" onclick="window.location.hash='#/admin/customers'; document.getElementById('adminSearchResults').classList.remove('show');">
            <span><strong>${c.name || 'Customer'}</strong> <small style="color:#777;">${c.email || ''}</small></span>
            <span style="color:#4ade80; font-size:10px;">${money(c.totalSpent || 0)}</span>
          </div>
        `;
      });
    }

    resContainer.innerHTML = html;
    resContainer.classList.add('show');
  }

  // Flash Sale Modal
  function openFlashSaleModal() {
    const prods = DB.getProducts();
    $('#flashSaleFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">CREATE <em>FLASH SALE</em></h2>
      <form id="flashSaleForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>EVENT NAME *</label>
          <input id="fsName" required value="Weekend Lightning Sale">
        </div>
        <div class="form-group">
          <label>DISCOUNT PERCENTAGE (%) *</label>
          <input id="fsDiscount" type="number" min="1" max="95" required value="25">
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>START DATE & TIME</label>
            <input id="fsStart" type="datetime-local" value="${new Date().toISOString().slice(0, 16)}">
          </div>
          <div class="form-group">
            <label>END DATE & TIME</label>
            <input id="fsEnd" type="datetime-local" value="${new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 16)}">
          </div>
        </div>
        <div class="form-group">
          <label>SELECT PRODUCTS (OPTIONAL)</label>
          <div style="max-height:130px; overflow-y:auto; border:1px solid #333; padding:8px; background:#141414; display:flex; flex-direction:column; gap:6px;">
            ${prods.map(p => `
              <label style="display:flex; align-items:center; gap:8px; font-size:12px; cursor:pointer;">
                <input type="checkbox" class="fs-prod-check" value="${p.id}">
                <span>${p.name} (${money(p.price)})</span>
              </label>
            `).join('')}
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:8px; margin-top:6px; cursor:pointer; font-size:12px;">
          <input type="checkbox" id="fsActive" checked> Launch flash sale immediately
        </label>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">ACTIVATE FLASH SALE ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#flashSaleForm').onsubmit = async e => {
      e.preventDefault();
      const productIds = Array.from(document.querySelectorAll('.fs-prod-check:checked')).map(el => el.value);
      const payload = {
        store: STORE_SLUG,
        name: $('#fsName').value.trim(),
        discountPercent: Number($('#fsDiscount').value),
        productIds,
        startTime: new Date($('#fsStart').value).toISOString(),
        endTime: new Date($('#fsEnd').value).toISOString(),
        isActive: $('#fsActive').checked
      };
      try {
        await adminApiFetch('/api/admin/flash-sales', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        closeAllModalsAndDrawers();
        toast(`Flash sale "${payload.name}" launched!`);
        renderAdminFlashSales($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to create flash sale.');
      }
    };

    openModal('#modalFlashSaleForm');
  }

  // Deal Modal
  function openDealModal() {
    const prods = DB.getProducts();
    const firstProd = prods[0];
    $('#dealFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">ADD <em>LIMITED DEAL</em></h2>
      <form id="dealForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>CHOOSE PRODUCT *</label>
          <select id="dealProdId">
            ${prods.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} (Current: ${money(p.price)})</option>`).join('')}
          </select>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>SPECIAL DEAL PRICE (₹) *</label>
            <input id="dealPrice" type="number" min="1" required value="${firstProd ? Math.round(firstProd.price * 0.8) : 1199}">
          </div>
          <div class="form-group">
            <label>ORIGINAL PRICE (₹) *</label>
            <input id="dealOrigPrice" type="number" min="1" required value="${firstProd ? firstProd.price : 1500}">
          </div>
        </div>
        <div class="form-group">
          <label>END DATE & TIME</label>
          <input id="dealEnd" type="datetime-local" value="${new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16)}">
        </div>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">SAVE DEAL ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#dealProdId').onchange = () => {
      const opt = $('#dealProdId').selectedOptions[0];
      const orig = Number(opt?.getAttribute('data-price') || 0);
      if (orig > 0) {
        $('#dealOrigPrice').value = orig;
        $('#dealPrice').value = Math.round(orig * 0.8);
      }
    };

    $('#dealForm').onsubmit = async e => {
      e.preventDefault();
      const pId = $('#dealProdId').value;
      const payload = {
        store: STORE_SLUG,
        productId: pId,
        dealPrice: Number($('#dealPrice').value),
        originalPrice: Number($('#dealOrigPrice').value),
        endTime: new Date($('#dealEnd').value).toISOString()
      };
      try {
        await adminApiFetch('/api/admin/deals', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        closeAllModalsAndDrawers();
        toast('Limited-time deal created.');
        renderAdminFlashSales($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to create limited deal.');
      }
    };

    openModal('#modalDealForm');
  }

  // Admin Operator Modal
  async function openAdminUserModal(rolesList) {
    let roles = Array.isArray(rolesList) ? rolesList : [];
    if (!roles.length) {
      try {
        const r = await adminApiFetch('/api/admin/roles');
        roles = Array.isArray(r) ? r : (Array.isArray(r?.roles) ? r.roles : []);
      } catch {
        roles = [];
      }
    }
    $('#adminUserFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">ADD <em>AUTHORIZED OPERATOR</em></h2>
      <form id="adminUserForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>OPERATOR FULL NAME *</label>
          <input id="opName" required placeholder="e.g. Riya Support">
        </div>
        <div class="form-group">
          <label>OFFICIAL EMAIL ADDRESS *</label>
          <input id="opEmail" type="email" required placeholder="riya@dzone.local">
        </div>
        <div class="form-group">
          <label>ASSIGNED ROLE *</label>
          <select id="opRole" required>
            ${roles.length ? roles.map(r => `<option value="${r.id}">${r.name}${r.description ? ` (${r.description})` : ''}</option>`).join('') : '<option value="">No roles available</option>'}
          </select>
        </div>
        <div class="form-group">
          <label>PASSWORD *</label>
          <input id="opPass" type="password" required placeholder="Password123!">
        </div>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">AUTHORIZE OPERATOR ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#adminUserForm').onsubmit = async e => {
      e.preventDefault();
      const payload = {
        name: $('#opName').value.trim(),
        email: $('#opEmail').value.trim(),
        password: $('#opPass').value,
        roleId: $('#opRole').value
      };
      try {
        await adminApiFetch('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        closeAllModalsAndDrawers();
        toast(`Operator ${payload.name} authorized.`);
        renderAdminSecurity($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to create admin user.');
      }
    };

    openModal('#modalAdminUserForm');
  }

  // =========================================================================
  // ACTIONS: CART & WISHLIST
  // =========================================================================
  async function addToCart(productId, size = 'M', color = 'Standard', qty = 1, showToast = true) {
    const product = DB.getProduct(productId);
    try {
      const updated = await cartApiFetch('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          productId: String(productId),
          size,
          color,
          qty: Number(qty || 1)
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
          body: JSON.stringify({ productId: prodId })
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
    State.shopMaxPrice = 30000;
    State.shopMinRating = 0;
    State.shopInStockOnly = false;
    State.shopSort = 'featured';

    $('#searchInput').value = '';
    $('#minPriceInput').value = 0;
    $('#maxPriceInput').value = 30000;
    $('#inStockOnlyCheckbox').checked = false;
    renderShopPage();
  }

  // =========================================================================
  // ADMIN MODALS & ACTIONS
  // =========================================================================

  function bindImageUploadControl(inputId, fileInputId, previewId) {
    const urlInput = $(inputId);
    const fileInput = $(fileInputId);
    const previewImg = $(previewId);
    if (!urlInput || !fileInput || !previewImg) return;

    urlInput.addEventListener('input', e => {
      const val = e.target.value.trim();
      if (val) previewImg.src = val;
    });

    fileInput.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const token = getAdminToken();
      if (!token) {
        toast('Please sign in to upload media.');
        return;
      }
      const fd = new FormData();
      fd.append('file', file);
      try {
        toast('Uploading image...');
        const res = await fetch(`${API_BASE_URL}/api/admin/upload`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: fd
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.status !== 'success' || !json.data?.url) {
          throw new Error((json && (json.message || json.error)) || `Upload failed (${res.status})`);
        }
        urlInput.value = json.data.url;
        previewImg.src = json.data.url;
        toast('Image uploaded.');
      } catch (err) {
        toast(err.message || 'Image upload failed.');
      } finally {
        e.target.value = '';
      }
    });
  }

  function updateDetailStockBadge(product) {
    const stockBadge = $('#detailStockBadge');
    if (!stockBadge || !product) return;
    let availStock = Number(product.stock || 0);
    let unavailableCombo = false;
    if (Array.isArray(product.variants) && product.variants.length) {
      const match = product.variants.find(
        v => v.size === State.selectedDetailSize && v.color === State.selectedDetailColor
      );
      if (match) {
        availStock = Number(match.stock || 0);
      } else {
        availStock = 0;
        unavailableCombo = true;
      }
    }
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

  function generateUniqueSku(catLabel) {
    const storePrefix = STORE_SLUG === 'dream-decore' ? 'DD' : 'DM';
    const catPrefix = ((catLabel || 'PRD').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3) || 'PRD').padEnd(3, 'X');
    const used = new Set();
    (DB.getProducts() || []).forEach(p => {
      if (p.sku) used.add(String(p.sku).toUpperCase());
      (p.variants || []).forEach(v => { if (v.sku) used.add(String(v.sku).toUpperCase()); });
    });
    for (let i = 0; i < 50; i++) {
      const candidate = `${storePrefix}-${catPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;
      if (!used.has(candidate)) return candidate;
    }
    return `${storePrefix}-${catPrefix}-${Date.now().toString().slice(-5)}`;
  }

  // Product Add / Edit Modal (Real API)
  async function openProductFormModal(productId = null) {
    const isEdit = !!productId;
    const firstCat = DB.getCategories()[0];
    let prod = isEdit
      ? DB.getProducts().find(p => String(p.id) === String(productId))
      : {
          name: '',
          categoryId: (firstCat && firstCat.id) || '',
          sku: generateUniqueSku((firstCat && (firstCat.slug || firstCat.name)) || 'PRD'),
          price: 299,
          oldPrice: 349,
          stock: 15,
          status: 'Active',
          isFeatured: false,
          tag: 'NEW DROP',
          description: '',
          image: '',
          sizes: ['Standard'],
          colors: ['Matte Black']
        };

    if (isEdit) {
      try {
        prod = await adminApiFetch(`/api/admin/products/${encodeURIComponent(productId)}`);
      } catch (err) {
        if (!prod) {
          toast(err.message || 'Failed to load product.');
          return;
        }
      }
    }

    const cats = DB.getCategories();

    $('#productFormModalContent').innerHTML = `
      <h2 style="font:800 32px var(--display); margin:0 0 20px;">${isEdit ? 'EDIT' : 'ADD NEW'} <em>PRODUCT</em></h2>
      <div id="pFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
      <form id="adminProductForm" style="display:flex; flex-direction:column; gap:16px;">
        <div class="form-grid-2">
          <div class="form-group">
            <label>PRODUCT NAME *</label>
            <input id="pFormName" required value="${prod.name || ''}">
          </div>
          <div class="form-group">
            <label>CATEGORY *</label>
            <select id="pFormCat" required>
              ${cats.map(c => `<option value="${c.id}" ${c.id === prod.categoryId ? 'selected' : ''}>${c.name}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>PRICE *</label>
            <input id="pFormPrice" type="number" step="0.01" required value="${prod.price ?? ''}">
          </div>
          <div class="form-group">
            <label>OLD PRICE</label>
            <input id="pFormOld" type="number" step="0.01" value="${prod.oldPrice ?? ''}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>STOCK QUANTITY *</label>
            <input id="pFormStock" type="number" required value="${prod.stock ?? 0}">
          </div>
          <div class="form-group">
            <label>SKU IDENTIFIER *</label>
            <input id="pFormSku" required value="${prod.sku || ''}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>SIZES (COMMA-SEPARATED)</label>
            <input id="pFormSizes" placeholder="e.g. Standard, Large" value="${(prod.sizes || []).join(', ')}">
          </div>
          <div class="form-group">
            <label>COLORS (COMMA-SEPARATED)</label>
            <input id="pFormColors" placeholder="e.g. Matte Black, Champagne Gold" value="${(prod.colors || []).join(', ')}">
          </div>
        </div>

        <div class="form-group" style="background:rgba(255,255,255,0.03); border:1px solid #2b2b2b; border-radius:6px; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <label style="margin:0;">VARIANT INVENTORY (SIZE + COLOR + SKU + QTY)</label>
            <button type="button" id="addVariantRowBtn" class="btn btn-secondary" style="padding:6px 12px; font-size:10px;">+ ADD VARIANT</button>
          </div>
          <div id="pFormVariantsList" style="display:flex; flex-direction:column; gap:8px;"></div>
        </div>

        <div class="form-group">
          <label>PRODUCT IMAGE (URL OR UPLOAD) *</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="pFormImgPreview" src="${prod.image || ''}" alt="Preview" style="width:54px; height:54px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="pFormImg" placeholder="https://..." value="${prod.image || ''}" style="flex:1;">
            <label for="pFormImgFile" class="btn btn-secondary" style="padding:10px 14px; font-size:10px; white-space:nowrap; cursor:pointer; margin:0;">UPLOAD IMAGE</label>
            <input type="file" id="pFormImgFile" accept="image/*" style="display:none;">
          </div>
        </div>

        <div class="form-group">
          <label>PRODUCT DESCRIPTION</label>
          <textarea id="pFormDesc" rows="3">${prod.description || ''}</textarea>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>STATUS</label>
            <select id="pFormStatus">
              <option value="Active" ${prod.status === 'Active' ? 'selected' : ''}>Active</option>
              <option value="Draft" ${prod.status === 'Draft' ? 'selected' : ''}>Draft</option>
              <option value="Archived" ${prod.status === 'Archived' ? 'selected' : ''}>Archived</option>
            </select>
          </div>
          <div class="form-group">
            <label>FEATURE ON HOMEPAGE?</label>
            <label style="display:flex; align-items:center; gap:8px; margin-top:8px; cursor:pointer;">
              <input type="checkbox" id="pFormFeatured" ${prod.isFeatured ? 'checked' : ''}> Feature Product
            </label>
          </div>
        </div>

        <div style="display:flex; gap:10px; margin-top:15px;">
          <button class="btn btn-red" type="submit" id="pFormSubmitBtn">${isEdit ? 'SAVE PRODUCT CHANGES' : 'CREATE PRODUCT'} ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    const variantsListEl = $('#pFormVariantsList');
    const syncTotalFromVariants = () => {
      const rows = $$('.variant-row', variantsListEl);
      if (!rows.length) return;
      const total = rows.reduce((sum, r) => sum + Math.max(0, Number($('.v-stock', r).value || 0)), 0);
      $('#pFormStock').value = total;
    };
    const addVariantRow = (v = { size: '', color: '', sku: '', stock: 0 }) => {
      const row = document.createElement('div');
      row.className = 'variant-row';
      row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 1fr 80px 36px; gap:8px; align-items:center;';
      row.innerHTML = `
        <input type="text" class="v-size" placeholder="Size" value="${v.size || ''}">
        <input type="text" class="v-color" placeholder="Color" value="${v.color || ''}">
        <input type="text" class="v-sku" placeholder="Variant SKU" value="${v.sku || ''}">
        <input type="number" class="v-stock" min="0" placeholder="Qty" value="${Number(v.stock ?? 0)}">
        <button type="button" class="btn btn-secondary v-remove" style="padding:8px 0; font-size:12px;" title="Remove variant">✕</button>
      `;
      $('.v-stock', row).addEventListener('input', syncTotalFromVariants);
      $('.v-remove', row).addEventListener('click', () => {
        row.remove();
        syncTotalFromVariants();
      });
      variantsListEl.appendChild(row);
    };
    if (Array.isArray(prod.variants) && prod.variants.length) {
      prod.variants.forEach(addVariantRow);
    }
    $('#addVariantRowBtn').addEventListener('click', () => {
      const base = ($('#pFormSku').value || 'PRD').trim().toUpperCase();
      const existing = $$('.variant-row .v-sku', variantsListEl).map(el => el.value.trim().toUpperCase());
      let idx = existing.length + 1;
      while (existing.includes(`${base}-V${idx}`)) idx++;
      addVariantRow({ size: '', color: '', sku: `${base}-V${idx}`, stock: 0 });
    });
    bindImageUploadControl('#pFormImg', '#pFormImgFile', '#pFormImgPreview');

    $('#adminProductForm').onsubmit = async e => {
      e.preventDefault();
      const errBox = $('#pFormError');
      const submitBtn = $('#pFormSubmitBtn');
      errBox.style.display = 'none';
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'SAVING...' : 'CREATING...';

      const variantRows = $$('.variant-row', variantsListEl)
        .map(r => ({
          size: $('.v-size', r).value.trim(),
          color: $('.v-color', r).value.trim(),
          sku: $('.v-sku', r).value.trim(),
          stock: Math.max(0, Number($('.v-stock', r).value || 0))
        }))
        .filter(v => v.size || v.color || v.sku);

      const parsedSizes = $('#pFormSizes').value.split(',').map(s => s.trim()).filter(Boolean);
      const parsedColors = $('#pFormColors').value.split(',').map(c => c.trim()).filter(Boolean);
      const nameVal = $('#pFormName').value.trim();
      const slugVal = prod.slug || nameVal.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

      const payload = {
        store: STORE_SLUG,
        categoryId: $('#pFormCat').value,
        name: nameVal,
        slug: slugVal,
        sku: $('#pFormSku').value.trim(),
        price: Number($('#pFormPrice').value),
        oldPrice: $('#pFormOld').value ? Number($('#pFormOld').value) : undefined,
        status: $('#pFormStatus').value,
        isFeatured: $('#pFormFeatured').checked,
        image: $('#pFormImg').value.trim() || undefined,
        description: $('#pFormDesc').value.trim() || undefined,
        sizes: variantRows.length ? [...new Set([...variantRows.map(v => v.size).filter(Boolean), ...parsedSizes])] : parsedSizes,
        colors: variantRows.length ? [...new Set([...variantRows.map(v => v.color).filter(Boolean), ...parsedColors])] : parsedColors,
        ...(variantRows.length ? { variants: variantRows } : { stock: Math.max(0, Number($('#pFormStock').value) || 0) })
      };

      try {
        if (isEdit) {
          await adminApiFetch(`/api/admin/products/${encodeURIComponent(prod.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
        } else {
          await adminApiFetch('/api/admin/products', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }
        closeAllModalsAndDrawers();
        toast(isEdit ? 'Product updated.' : 'Product created.');
        renderAdminProducts($('#adminContent'));
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          closeAllModalsAndDrawers();
          clearAdminSession();
          renderAdminLoginGate($('#adminContent'), 'products');
          return;
        }
        errBox.textContent = err.message || 'Failed to save product.';
        errBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'SAVE PRODUCT CHANGES ↗' : 'CREATE PRODUCT ↗';
      }
    };

    openModal('#modalProductForm');
  }

  // Category Add / Edit Modal (Real API)
  async function openCategoryFormModal(catId = null) {
    const isEdit = !!catId;
    let cat = isEdit
      ? DB.getCategories().find(c => c.id === catId)
      : {
          name: '',
          slug: '',
          icon: '◒',
          image: '',
          description: '',
          subcategories: [],
          status: 'Active',
          sortOrder: 1
        };

    if (isEdit) {
      try {
        cat = await adminApiFetch(`/api/admin/categories/${encodeURIComponent(catId)}`);
      } catch (err) {
        if (!cat) {
          toast(err.message || 'Failed to load category.');
          return;
        }
      }
    }

    $('#categoryFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'EDIT' : 'ADD'} <em>CATEGORY</em></h2>
      <div id="catFormError" style="display:none; background:rgba(237,31,36,0.12); border:1px solid #ED1F24; color:#ff8b8e; padding:10px 12px; border-radius:6px; font-size:12px; margin-bottom:12px;"></div>
      <form id="adminCatForm" style="display:flex; flex-direction:column; gap:14px;">
        <div class="form-group">
          <label>CATEGORY NAME *</label>
          <input id="catName" required value="${cat.name || ''}" placeholder="e.g. Lighting">
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="form-group">
            <label>SLUG *</label>
            <input id="catSlug" required value="${cat.slug || ''}" placeholder="e.g. lighting">
          </div>
          <div class="form-group">
            <label>ICON SYMBOL</label>
            <input id="catIcon" value="${cat.icon || ''}" placeholder="e.g. ◒">
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="form-group">
            <label>STATUS</label>
            <select id="catStatus">
              <option value="Active" ${cat.status !== 'Inactive' ? 'selected' : ''}>Active</option>
              <option value="Inactive" ${cat.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
          <div class="form-group">
            <label>SORT ORDER</label>
            <input id="catSortOrder" type="number" min="0" value="${cat.sortOrder ?? 1}">
          </div>
        </div>
        <div class="form-group">
          <label>IMAGE URL</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="catImgPreview" src="${cat.image || ''}" alt="Preview" style="width:48px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="catImg" placeholder="https://cdn.example.com/category.jpg" value="${cat.image || ''}" style="flex:1;">
            <label for="catImgFile" class="btn btn-secondary" style="padding:10px 14px; font-size:10px; white-space:nowrap; cursor:pointer; margin:0;">UPLOAD IMAGE</label>
            <input type="file" id="catImgFile" accept="image/*" style="display:none;">
          </div>
        </div>
        <div class="form-group">
          <label>SUBCATEGORIES (COMMA SEPARATED)</label>
          <input id="catSubcategories" value="${(cat.subcategories || []).join(', ')}" placeholder="Floor Lamps, Pendant Lights">
        </div>
        <div class="form-group">
          <label>DESCRIPTION</label>
          <textarea id="catDesc" rows="2" placeholder="Category description...">${cat.description || ''}</textarea>
        </div>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn-red" type="submit" id="catSubmitBtn">${isEdit ? 'SAVE CHANGES' : 'CREATE CATEGORY'} ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    bindImageUploadControl('#catImg', '#catImgFile', '#catImgPreview', 700);

    if (!isEdit) {
      let slugManual = false;
      $('#catSlug').addEventListener('input', () => { slugManual = true; });
      $('#catName').addEventListener('input', () => {
        if (!slugManual) {
          $('#catSlug').value = $('#catName').value
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-');
        }
      });
    }

    $('#adminCatForm').onsubmit = async e => {
      e.preventDefault();
      const errBox = $('#catFormError');
      const submitBtn = $('#catSubmitBtn');
      errBox.style.display = 'none';
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'SAVING...' : 'CREATING...';

      const payload = {
        store: STORE_SLUG,
        name: $('#catName').value.trim(),
        slug: $('#catSlug').value.trim().toLowerCase(),
        icon: $('#catIcon').value.trim(),
        image: $('#catImg').value.trim(),
        description: $('#catDesc').value.trim(),
        subcategories: $('#catSubcategories').value.split(',').map(s => s.trim()).filter(Boolean),
        status: $('#catStatus').value,
        sortOrder: Math.max(0, Number($('#catSortOrder').value) || 0)
      };

      try {
        if (isEdit) {
          await adminApiFetch(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
        } else {
          await adminApiFetch('/api/admin/categories', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }
        closeAllModalsAndDrawers();
        toast(isEdit ? 'Category updated.' : 'Category added.');
        renderAdminCategories($('#adminContent'));
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          closeAllModalsAndDrawers();
          clearAdminSession();
          renderAdminLoginGate($('#adminContent'), 'categories');
          return;
        }
        errBox.textContent = err.message || 'Failed to save category.';
        errBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'SAVE CHANGES ↗' : 'CREATE CATEGORY ↗';
      }
    };

    openModal('#modalCategoryForm');
  }

  // Coupon Add Modal
  function openCouponFormModal() {
    $('#couponFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">CREATE <em>COUPON</em></h2>
      <form id="adminCouponForm" style="display:flex; flex-direction:column; gap:14px;">
        <div class="form-group">
          <label>COUPON CODE (UPPERCASE) *</label>
          <input id="cpCode" required placeholder="e.g. SPEED15" style="text-transform:uppercase;">
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>DISCOUNT TYPE</label>
            <select id="cpType">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
            </select>
          </div>
          <div class="form-group">
            <label>DISCOUNT VALUE *</label>
            <input id="cpVal" type="number" required value="15">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>MIN ORDER VALUE (₹)</label>
            <input id="cpMin" type="number" value="2000">
          </div>
          <div class="form-group">
            <label>MAX DISCOUNT (₹)</label>
            <input id="cpMax" type="number" value="1500">
          </div>
        </div>
        <div class="form-group">
          <label>EXPIRY DATE</label>
          <input id="cpExp" type="date" value="2026-12-31">
        </div>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn-red" type="submit">CREATE COUPON ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#adminCouponForm').onsubmit = async e => {
      e.preventDefault();
      const cp = {
        code: $('#cpCode').value.trim().toUpperCase(),
        store: STORE_SLUG,
        type: $('#cpType').value === 'percentage' ? 'PERCENTAGE' : 'FIXED',
        value: Number($('#cpVal').value),
        minOrder: Number($('#cpMin').value) || 0,
        maxDiscount: Number($('#cpMax').value) || undefined,
        expiryDate: $('#cpExp').value ? new Date($('#cpExp').value + 'T23:59:59.000Z').toISOString() : undefined
      };
      try {
        await adminApiFetch('/api/admin/coupons', {
          method: 'POST',
          body: JSON.stringify(cp)
        });
        closeAllModalsAndDrawers();
        toast(`Coupon ${cp.code} created.`);
        renderAdminCoupons($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to create coupon.');
      }
    };

    openModal('#modalCouponForm');
  }

  // Banner Add / Edit Modal
  function openBannerFormModal(bId = null) {
    const isEdit = !!bId;
    const b = isEdit ? DB.getBanners().find(x => String(x.id) === String(bId)) : {
      title: '',
      subtitle: '',
      desktopImage: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=2000&q=90',
      mobileImage: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=90',
      ctaText: 'EXPLORE NOW ↗',
      ctaUrl: '#/shop',
      sortOrder: 1,
      isActive: true
    };
    if (!b) return;

    $('#bannerFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'EDIT' : 'NEW PROMO'} <em>BANNER</em></h2>
      <form id="adminBannerForm" style="display:flex; flex-direction:column; gap:14px;">
        <div class="form-group">
          <label>BANNER HEADLINE *</label>
          <input id="bnTitle" required value="${b.title || ''}" placeholder="e.g. MONSOON EXPEDITION GEAR">
        </div>
        <div class="form-group">
          <label>SUBTITLE</label>
          <input id="bnSub" value="${b.subtitle || ''}" placeholder="e.g. Hand-finished smoked walnut & brushed brass">
        </div>
        <div class="form-group">
          <label>DESKTOP IMAGE (URL OR UPLOAD FROM COMPUTER) *</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="bnImgPreview" src="${b.desktopImage || ''}" alt="Preview" style="width:64px; height:44px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="bnImg" required placeholder="Paste image URL or upload from computer..." value="${b.desktopImage || ''}" style="flex:1;">
            <label for="bnImgFile" class="btn btn-secondary" style="padding:10px 14px; font-size:10px; white-space:nowrap; cursor:pointer; margin:0;">UPLOAD IMAGE</label>
            <input type="file" id="bnImgFile" accept="image/*" style="display:none;">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>SORT ORDER</label>
            <input id="bnOrder" type="number" value="${b.sortOrder ?? b.order ?? 1}">
          </div>
          <div class="form-group">
            <label>DESTINATION URL</label>
            <input id="bnUrl" value="${b.linkUrl || b.ctaUrl || '#/shop'}">
          </div>
        </div>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn-red" type="submit">SAVE BANNER ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    bindImageUploadControl('#bnImg', '#bnImgFile', '#bnImgPreview', 1400);

    $('#adminBannerForm').onsubmit = async e => {
      e.preventDefault();
      const payload = {
        store: STORE_SLUG,
        title: $('#bnTitle').value.trim(),
        subtitle: $('#bnSub').value.trim(),
        desktopImage: $('#bnImg').value.trim(),
        mobileImage: $('#bnImg').value.trim(),
        linkUrl: $('#bnUrl').value.trim() || undefined,
        sortOrder: Number($('#bnOrder').value) || 1,
        isActive: true
      };

      try {
        if (isEdit) {
          await adminApiFetch(`/api/admin/banners/${encodeURIComponent(b.id)}`, {
            method: 'PATCH',
            body: JSON.stringify(payload)
          });
        } else {
          await adminApiFetch('/api/admin/banners', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }
        closeAllModalsAndDrawers();
        toast(isEdit ? 'Banner updated.' : 'Banner added.');
        renderAdminBanners($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to save banner.');
      }
    };

    openModal('#modalBannerForm');
  }

  // Admin Order Inspection & Status Updater Modal
  async function openAdminOrderModal(orderId) {
    let order = null;
    try {
      order = await adminApiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`);
    } catch {
      order = DB.getOrder(orderId);
    }
    if (!order) {
      toast('Order details could not be loaded.');
      return;
    }

    const orderNum = order.orderNumber || order.id;
    const status = (order.orderStatus || 'CONFIRMED').toUpperCase();
    const payStatus = (order.paymentStatus || 'PENDING').toUpperCase();
    const addr = order.shippingAddress;
    const addrText = typeof addr === 'string'
      ? addr
      : (addr ? [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ') : (order.customer?.address || '—'));
    const custName = order.customer?.name || addr?.name || 'Customer';
    const custEmail = order.customer?.email || '—';
    const custPhone = order.customer?.phone || addr?.phone || '—';
    const courier = order.courier || order.tracking?.courier || '';
    const awb = order.awb || order.tracking?.awb || '';
    const currentStage = Number(order.currentStage || 1);

    $('#orderDetailsModalContent').innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:16px; margin-bottom:20px;">
        <div>
          <span class="status-pill status-${status.toLowerCase()}">${status}</span>
          <h2 style="font:800 32px var(--display); margin:6px 0 0;">ORDER #${orderNum}</h2>
          <small style="color:#888;">Placed on ${order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : (order.orderDate || '—')}</small>
        </div>
        <button class="btn btn-secondary" data-print-invoice="${order.id}">PRINT TAX INVOICE 🖨</button>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; font-size:12px; margin-bottom:25px;">
        <div style="background:#191919; border:1px solid #333; padding:18px;">
          <h4 style="font:800 16px var(--display); margin:0 0 10px;">CUSTOMER & SHIPPING</h4>
          <b>${custName}</b><br>
          <span>Email: ${custEmail}</span><br>
          <span>Phone: ${custPhone}</span><br>
          <p style="color:#aaa; margin:8px 0 0;">${addrText}</p>
        </div>

        <div style="background:#191919; border:1px solid #333; padding:18px;">
          <h4 style="font:800 16px var(--display); margin:0 0 10px;">PAYMENT & LOGISTICS</h4>
          <span>Payment Mode: <strong>${order.paymentMethod || '—'}</strong></span><br>
          <span>Payment Status: <strong class="status-pill status-${payStatus === 'PAID' ? 'paid' : 'pending'}">${payStatus}</strong></span><br>
          <span>Carrier: <strong>${courier || 'Not assigned'}</strong></span><br>
          <span>AWB: <strong>${awb || '—'}</strong></span>
        </div>
      </div>

      <h4 style="font:800 18px var(--display); margin:0 0 10px;">ORDER LINE ITEMS</h4>
      <div class="data-table-wrapper" style="margin-bottom:20px;">
        <table class="data-table">
          <thead>
            <tr><th>ITEM</th><th>SIZE</th><th>UNIT PRICE</th><th>QTY</th><th>TOTAL</th></tr>
          </thead>
          <tbody>
            ${(order.items || []).map(i => `
              <tr>
                <td><b>${i.name || i.product?.name || i.productId}</b></td>
                <td>${i.size || '—'}</td>
                <td>${money(i.price || i.unitPrice || 0)}</td>
                <td>${i.qty}</td>
                <td><b>${money((i.price || i.unitPrice || 0) * i.qty)}</b></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="background:#141414; border:1px solid var(--line); padding:20px; display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; align-items:end;">
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">ORDER STATUS</label>
          <select id="updateStatusSelect" style="width:100%; background:#222; border:1px solid #444; color:#fff; padding:8px 12px; font-weight:700;">
            <option value="PENDING" ${status === 'PENDING' ? 'selected' : ''}>PENDING</option>
            <option value="CONFIRMED" ${status === 'CONFIRMED' ? 'selected' : ''}>CONFIRMED</option>
            <option value="PROCESSING" ${status === 'PROCESSING' ? 'selected' : ''}>PROCESSING</option>
            <option value="SHIPPED" ${status === 'SHIPPED' ? 'selected' : ''}>SHIPPED</option>
            <option value="DELIVERED" ${status === 'DELIVERED' ? 'selected' : ''}>DELIVERED</option>
            <option value="CANCELLED" ${status === 'CANCELLED' ? 'selected' : ''}>CANCELLED</option>
          </select>
        </div>
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">PAYMENT STATUS</label>
          <select id="updatePayStatusSelect" style="width:100%; background:#222; border:1px solid #444; color:#fff; padding:8px 12px; font-weight:700;">
            <option value="PENDING" ${payStatus === 'PENDING' ? 'selected' : ''}>PENDING</option>
            <option value="PAID" ${payStatus === 'PAID' ? 'selected' : ''}>PAID</option>
            <option value="FAILED" ${payStatus === 'FAILED' ? 'selected' : ''}>FAILED</option>
            <option value="REFUNDED" ${payStatus === 'REFUNDED' ? 'selected' : ''}>REFUNDED</option>
          </select>
        </div>
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">COURIER</label>
          <input id="updateOrderCourier" value="${courier}" placeholder="BlueDart Express" style="width:100%; background:#222; border:1px solid #444; color:#fff; padding:8px 12px;">
        </div>
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">AWB NUMBER</label>
          <input id="updateOrderAwb" value="${awb}" placeholder="BLU-88421094" style="width:100%; background:#222; border:1px solid #444; color:#fff; padding:8px 12px;">
        </div>
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">STAGE (1-4)</label>
          <input id="updateOrderStage" type="number" min="1" max="4" value="${currentStage}" style="width:100%; background:#222; border:1px solid #444; color:#fff; padding:8px 12px;">
        </div>
        <button class="btn btn-red" id="saveOrderStatusBtn">SAVE STATUS ↗</button>
      </div>
    `;

    $('#saveOrderStatusBtn').onclick = async () => {
      const payload = {
        orderStatus: $('#updateStatusSelect').value,
        paymentStatus: $('#updatePayStatusSelect').value,
        courier: $('#updateOrderCourier').value.trim() || undefined,
        awb: $('#updateOrderAwb').value.trim() || undefined,
        currentStage: Number($('#updateOrderStage').value) || undefined
      };
      try {
        await adminApiFetch(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        closeAllModalsAndDrawers();
        toast(`Order #${orderNum} updated to ${payload.orderStatus}.`);
        if (State.activeAdminPage === 'orders') renderAdminOrders($('#adminContent'));
      } catch (err) {
        toast(err.message || 'Failed to update order status.');
      }
    };

    openModal('#modalOrderDetails');
  }

  // Customer Details Modal
  async function openCustomerDetailsModal(customerId) {
    let c = null;
    try {
      c = await adminApiFetch(`/api/admin/customers/${encodeURIComponent(customerId)}`);
    } catch {
      c = DB.getCustomers().find(cust => String(cust.id) === String(customerId));
    }
    if (!c) return;

    const ordersCount = c.ordersCount ?? c._count?.orders ?? (Array.isArray(c.orders) ? c.orders.length : 0);
    const totalSpent = c.totalSpent ?? 0;
    const avgBasket = ordersCount > 0 ? Math.round(totalSpent / ordersCount) : 0;
    const orders = Array.isArray(c.orders) ? c.orders : DB.getOrders().filter(o => o.customer?.name === c.name || o.customer?.id === c.id);

    $('#customerDetailsModalContent').innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:16px; margin-bottom:20px;">
        <div>
          <span class="status-pill status-active">${c.tag || c.status || 'ACTIVE'}</span>
          <h2 style="font:800 32px var(--display); margin:6px 0 0;">${(c.name || 'Client').toUpperCase()}</h2>
          <small style="color:#888;">${c.email || ''} • ${c.phone || ''}</small>
        </div>
        <div style="text-align:right;">
          <b style="font-size:24px; color:#fff; display:block;">${money(totalSpent)}</b>
          <small style="color:#888;">Lifetime Spend</small>
        </div>
      </div>

      <div class="stat-cards-grid" style="grid-template-columns:repeat(3, 1fr); margin-bottom:20px;">
        <div class="stat-card">
          <span class="stat-label">TOTAL ORDERS</span>
          <span class="stat-value">${ordersCount}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">AVERAGE BASKET</span>
          <span class="stat-value">${money(avgBasket)}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">STATUS</span>
          <span class="stat-value" style="color:#22c55e;">${c.status || 'ACTIVE'}</span>
        </div>
      </div>

      <form id="custAdminUpdateForm" style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:20px; background:#141414; border:1px solid #282828; padding:14px;">
        <div class="form-group">
          <label>STATUS</label>
          <select id="custEditStatus">
            <option value="ACTIVE" ${c.status === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option>
            <option value="BLOCKED" ${c.status === 'BLOCKED' ? 'selected' : ''}>BLOCKED</option>
          </select>
        </div>
        <div class="form-group">
          <label>TAG</label>
          <input id="custEditTag" value="${c.tag || ''}" placeholder="VIP Client">
        </div>
        <div class="form-group" style="grid-column:span 2;">
          <label>ADMIN NOTES</label>
          <input id="custEditNotes" value="${c.notes || ''}" placeholder="Internal CRM notes...">
        </div>
        <button class="btn btn-red" type="submit" style="grid-column:span 2; width:fit-content;">SAVE CUSTOMER CRM ↗</button>
      </form>

      <h4 style="font:800 18px var(--display); margin:0 0 10px;">ORDER HISTORY</h4>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>ORDER ID</th><th>DATE</th><th>TOTAL</th><th>STATUS</th></tr>
          </thead>
          <tbody>
            ${orders.map(o => `
              <tr>
                <td><strong>#${o.orderNumber || o.id}</strong></td>
                <td>${o.orderDate || (o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : '—')}</td>
                <td><b>${money(o.total)}</b></td>
                <td><span class="status-pill status-${(o.orderStatus || 'confirmed').toLowerCase()}">${o.orderStatus || 'CONFIRMED'}</span></td>
              </tr>
            `).join('') || '<tr><td colspan="4" style="text-align:center; color:#888;">No recent archived orders</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
    const crmForm = $('#custAdminUpdateForm');
    if (crmForm) {
      crmForm.onsubmit = async ev => {
        ev.preventDefault();
        try {
          await adminApiFetch(`/api/admin/customers/${encodeURIComponent(c.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status: $('#custEditStatus').value,
              tag: $('#custEditTag').value.trim(),
              notes: $('#custEditNotes').value.trim()
            })
          });
          toast('Customer CRM updated.');
          closeAllModalsAndDrawers();
          renderAdminCustomers($('#adminContent'));
        } catch (err) {
          toast(err.message || 'Failed to update customer.');
        }
      };
    }

    openModal('#modalCustomerDetails');
  }

  // Tax Invoice Generation & Modal
  async function openInvoiceModal(orderId) {
    let order = null;
    try {
      order = await adminApiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`);
    } catch {
      order = DB.getOrder(orderId);
    }
    if (!order) return;
    const settings = DB.getSettings();

    $('#invoiceModalContent').innerHTML = `
      <div id="printableInvoice" class="invoice-card">
        <div class="invoice-brand-row">
          <div>
            <div style="font:900 36px var(--display); font-style:italic; line-height:0.9;">
              DREAM<span style="color:var(--red);">DECORE</span>
            </div>
            <p style="font-size:11px; color:#999; margin:6px 0 0;">
              ${settings.address}<br>
              GSTIN: <strong>${settings.gstin}</strong> • Support: ${settings.supportEmail}
            </p>
          </div>
          <div style="text-align:right;">
            <b style="font:800 28px var(--display); color:var(--red); display:block;">TAX INVOICE</b>
            <span style="font-size:12px;">Invoice #: INV-${order.id}</span><br>
            <span style="font-size:11px; color:#888;">Date: ${order.orderDate}</span>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; font-size:12px; margin-bottom:25px;">
          <div>
            <b style="color:var(--red); display:block; margin-bottom:4px;">BILLED & SHIPPED TO:</b>
            <strong>${order.customer.name}</strong><br>
            <span>${order.customer.address}</span><br>
            <span>Phone: ${order.customer.phone}</span><br>
            <span>Email: ${order.customer.email}</span>
          </div>
          <div style="text-align:right;">
            <b style="color:var(--red); display:block; margin-bottom:4px;">PAYMENT DETAILS:</b>
            <span>Payment Mode: ${order.paymentMethod}</span><br>
            <span>Status: ${order.paymentStatus}</span><br>
            <span>Shipping Carrier: ${order.tracking ? order.tracking.courier : 'BlueDart Air'}</span>
          </div>
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:20px;">
          <thead>
            <tr style="border-bottom:2px solid #444; text-align:left;">
              <th style="padding:8px 0;">DESCRIPTION</th>
              <th style="padding:8px 0; text-align:center;">HSN/SAC</th>
              <th style="padding:8px 0; text-align:center;">SIZE</th>
              <th style="padding:8px 0; text-align:center;">QTY</th>
              <th style="padding:8px 0; text-align:right;">RATE</th>
              <th style="padding:8px 0; text-align:right;">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            ${(order.items || []).map(item => `
              <tr style="border-bottom:1px solid #262626;">
                <td style="padding:10px 0;"><strong>${item.name}</strong></td>
                <td style="padding:10px 0; text-align:center; color:#888;">650610</td>
                <td style="padding:10px 0; text-align:center;">${item.size}</td>
                <td style="padding:10px 0; text-align:center;">${item.qty}</td>
                <td style="padding:10px 0; text-align:right;">${money(item.price)}</td>
                <td style="padding:10px 0; text-align:right;"><b>${money(item.price * item.qty)}</b></td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="display:flex; justify-content:space-between; align-items:start; border-top:1px solid #333; padding-top:15px;">
          <div style="font-size:10px; color:#888; max-width:320px;">
            Terms: Certified safety protective gear. Computer generated invoice, physical signature not required. All returns subject to 7-day policy.
          </div>
          <div style="width:250px; font-size:12px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>Subtotal:</span><span>${money(order.subtotal)}</span></div>
            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>Discount:</span><span>- ${money(order.discount)}</span></div>
            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>Shipping:</span><span>${order.shipping === 0 ? 'FREE' : money(order.shipping)}</span></div>
            <div style="display:flex; justify-content:space-between; margin-bottom:5px;"><span>GST (18% Included):</span><span>Included</span></div>
            <div style="display:flex; justify-content:space-between; font-size:16px; font-weight:800; border-top:1px solid #444; padding-top:8px; margin-top:5px; color:#fff;">
              <span>Total Paid:</span><span style="color:var(--red);">${money(order.total)}</span>
            </div>
          </div>
        </div>
      </div>

      <div style="display:flex; gap:10px; margin-top:20px; justify-content:flex-end;">
        <button class="btn btn-red" onclick="window.print()">PRINT INVOICE 🖨</button>
        <button class="btn btn-secondary" data-close>CLOSE</button>
      </div>
    `;

    openModal('#modalInvoice');
  }

  // Confirmation Modal
  function confirmAction(title, desc, onConfirm) {
    $('#confirmModalTitle').textContent = title;
    $('#confirmModalDesc').textContent = desc;
    $('#confirmActionBtn').onclick = () => {
      closeAllModalsAndDrawers();
      if (typeof onConfirm === 'function') onConfirm();
    };
    openModal('#modalConfirm');
  }

  // Export CSV
  async function exportOrdersToCSV() {
    const token = getAdminToken();
    if (token) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/orders/export?store=${encodeURIComponent(STORE_SLUG)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.setAttribute('href', url);
          link.setAttribute('download', `dream_decore_orders_${new Date().toISOString().split('T')[0]}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          toast('Orders CSV downloaded.');
          return;
        }
      } catch {
        /* fallback to local orders */
      }
    }
    const orders = DB.getOrders();
    let csv = 'Order ID,Date,Customer Name,Customer Email,Customer Phone,Total Amount,Payment Mode,Payment Status,Order Status\n';
    orders.forEach(o => {
      csv += `"${o.id}","${o.orderDate}","${o.customer.name}","${o.customer.email}","${o.customer.phone}","${o.total}","${o.paymentMethod}","${o.paymentStatus}","${o.orderStatus}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `dream_decore_orders_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Orders CSV downloaded.');
  }

  // Initialize Application
  function init() {
    syncAdminIndicators();
    updateHeaderCounts();
    setupEventListeners();
    handleRoute();
    hydratePublicStorefront();

    const enforceAdminAuthState = () => {
      syncAdminIndicators();
      if ((window.location.hash || '').startsWith('#/admin') && !isAdminTokenActive()) {
        if ($('#adminContent')) $('#adminContent').innerHTML = '';
        renderAdminLoginGate($('#adminContent'), State.activeAdminPage || 'dashboard');
      }
    };
    window.addEventListener('pageshow', enforceAdminAuthState);
    window.addEventListener('popstate', enforceAdminAuthState);
    window.addEventListener('storage', enforceAdminAuthState);
    window.addEventListener(ADMIN_SESSION_EVENT, enforceAdminAuthState);

    // Start flash sale timer tick
    setInterval(() => {
      const s = $('#timerSecs');
      if (s) {
        let val = Number(s.textContent) - 1;
        if (val < 0) val = 59;
        s.textContent = val < 10 ? '0' + val : val;
      }
    }, 1000);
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
    renderAdminPage,
    renderAdminDashboard,
    renderAdminProducts,
    renderAdminCategories,
    renderAdminOrders,
    renderAdminCustomers,
    renderAdminBanners,
    renderAdminFlashSales,
    renderAdminCoupons,
    renderAdminAnalyticsBusiness,
    renderAdminAnalyticsVisitors,
    renderAdminAnalyticsCustomers,
    renderAdminReviews,
    renderAdminSecurity,
    renderAdminSettings,
    toast
  };

  // Boot on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
