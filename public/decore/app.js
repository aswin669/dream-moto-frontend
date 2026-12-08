// Dream Decore Complete Storefront & Admin Dashboard Controller (Dzone Child Website)
// Fully reactive, hash-routed single page application

(function () {
  'use strict';

  const DB = window.DB;

  // Helper selector shortcuts
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  // Application State
  const State = {
    cart: JSON.parse(localStorage.getItem('dd-cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('dd-wish') || '[]'),
    appliedCoupon: JSON.parse(localStorage.getItem('dd-coupon') || 'null'),
    user: JSON.parse(localStorage.getItem('dd-user') || JSON.stringify((window.DB && window.DB.currentUser) ? window.DB.currentUser : { id: 101, name: 'Meera Nair', email: 'meera.interiors@gmail.com', phone: '+91 98801 44556', role: 'customer' })),
    adminUser: JSON.parse(localStorage.getItem('dd-admin') || JSON.stringify((window.DB && window.DB.adminUser) ? window.DB.adminUser : { id: 1, name: 'Ananya Deshmukh', email: 'studio@dreamdecore.in', role: 'Super Admin' })),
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

    renderAdminPage(subPage);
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
    const sale = DB.getFlashSales()[0];
    if (!sale || !sale.isActive) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div style="background:linear-gradient(135deg, #240c0f, #121212); border:1px solid #451216; padding:30px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px;">
        <div>
          <span style="background:var(--red); color:#fff; font-size:10px; font-weight:800; padding:4px 8px; letter-spacing:1.5px;">⚡ LIMITED TIME FLASH DROP</span>
          <h3 style="font:800 36px var(--display); margin:10px 0 6px;">${sale.name.toUpperCase()}</h3>
          <p style="color:#aaa; font-size:13px; margin:0;">Save up to <strong style="color:#fff;">${sale.discountPercent}% OFF</strong> on select architectural lamps, walnut furniture & studio racks.</p>
        </div>
        <div style="display:flex; align-items:center; gap:20px;">
          <div style="display:flex; gap:10px; font-family:var(--display); text-align:center;">
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerHours">18</b><br><small style="font-size:9px; color:#888;">HOURS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:#fff;" id="timerMins">42</b><br><small style="font-size:9px; color:#888;">MINS</small></div>
            <div style="background:#1e1e1e; padding:8px 12px; border:1px solid #333;"><b style="font-size:24px; color:var(--red);" id="timerSecs">19</b><br><small style="font-size:9px; color:#888;">SECS</small></div>
          </div>
          <a href="#/shop" class="btn btn-red">GRAB DEAL ↗</a>
        </div>
      </div>
    `;
  }

  function renderHomeTestimonials() {
    const container = $('#homeTestimonials');
    if (!container) return;
    const list = DB.data.testimonials || [];
    container.innerHTML = list.map(t => `
      <div style="background:#141414; border:1px solid #282828; padding:24px; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="stars" style="margin-bottom:12px;">★★★★★</div>
          <p style="color:#ccc; font-size:13px; line-height:1.7; font-style:italic; margin:0 0 20px;">"${t.text}"</p>
        </div>
        <div style="display:flex; align-items:center; gap:12px; border-top:1px solid #222; padding-top:14px;">
          <img src="${t.avatar}" style="width:42px; height:42px; border-radius:50%; object-fit:cover;" alt="${t.author}">
          <div>
            <b style="font-size:13px; display:block;">${t.author}</b>
            <span style="font-size:11px; color:#888;">${t.role} • ${t.city}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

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
          ${c.name} (${DB.getProducts().filter(p => p.category === c.id).length})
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

    let list = DB.getProducts().filter(p => {
      // Category filter
      if (State.shopCategory !== 'All' && p.category !== State.shopCategory) return false;
      // Search filter
      if (State.shopSearch) {
        const q = State.shopSearch.toLowerCase();
        const text = `${p.name} ${p.category} ${p.description} ${p.sku}`.toLowerCase();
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
    const cats = DB.getCategories();

    grid.innerHTML = cats.map(c => {
      const prods = DB.getProducts().filter(p => p.category === c.id);
      return `
        <div style="background:#141414; border:1px solid #282828; overflow:hidden; display:flex; flex-direction:column; justify-content:space-between; transition:0.2s;" class="product-card">
          <div style="height:200px; position:relative; overflow:hidden;">
            <img src="${c.image}" style="width:100%; height:100%; object-fit:cover;" alt="${c.name}">
            <span style="position:absolute; top:12px; left:12px; background:#090909dd; border:1px solid #444; padding:4px 8px; font-size:10px; font-weight:800;">${prods.length} PRODUCTS</span>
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
  function renderProductDetailPage(id) {
    const product = DB.getProduct(id) || DB.getProducts()[0];
    if (!product) return;

    // Reset local selection
    State.currentDetailProduct = product;
    State.selectedDetailSize = product.sizes ? product.sizes[0] : 'Standard';
    State.selectedDetailColor = product.colors ? product.colors[0] : 'Default';
    State.detailQty = 1;

    // Breadcrumbs
    $('#detailBreadcrumbs').innerHTML = `
      <a href="#/">Home</a> <span>/</span> <a href="#/shop">Shop</a> <span>/</span> <a href="#/shop" data-select-cat="${product.category}">${product.category}</a> <span>/</span> <span style="color:#fff;">${product.name}</span>
    `;

    // Gallery
    $('#detailMainImg').src = product.image;
    $('#detailMainImg').alt = product.name;
    $('#detailTag').textContent = product.tag || 'STUDIO CURATED';

    const thumbs = $('#detailThumbnails');
    const gallery = product.gallery && product.gallery.length ? product.gallery : [product.image];
    thumbs.innerHTML = gallery.map((img, i) => `
      <button class="thumb-btn ${i === 0 ? 'active' : ''}" data-thumb-src="${img}">
        <img src="${img}" alt="Thumbnail ${i}">
      </button>
    `).join('');

    // Meta & Title
    $('#detailCategory').textContent = product.category.toUpperCase();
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
    const related = DB.getProducts().filter(p => p.id !== product.id && p.category === product.category).slice(0, 4);
    relatedGrid.innerHTML = related.map(p => createProductCardHTML(p)).join('');
  }

  function renderProductReviews(productId) {
    const reviews = DB.getReviews().filter(r => r.productId === Number(productId) && r.status === 'Approved');
    const listEl = $('#detailReviewsList');
    if (!listEl) return;

    if (!reviews.length) {
      listEl.innerHTML = `
        <div style="background:#141414; border:1px solid #282828; padding:30px; text-align:center; color:#888;">
          <p>No verified customer reviews yet for this model.</p>
          <small>Be the first to review this piece in your space!</small>
        </div>
      `;
      return;
    }

    listEl.innerHTML = reviews.map(r => `
      <div class="review-card">
        <div class="review-card-head">
          <div>
            <span class="reviewer-name">${r.customerName}</span>
            <span style="background:#064e3b33; color:#4ade80; border:1px solid #05966944; font-size:9px; font-weight:800; padding:2px 6px; margin-left:8px;">VERIFIED CLIENT</span>
          </div>
          <span class="review-date">${r.date}</span>
        </div>
        <div class="stars" style="font-size:12px; margin-bottom:6px;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
        <h4 class="review-title">${r.title}</h4>
        <p class="review-desc">${r.comment}</p>
      </div>
    `).join('');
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
      if (c.type === 'percentage') {
        discount = Math.min((subtotal * c.value) / 100, c.maxDiscount || Infinity);
      } else {
        discount = Math.min(c.value, subtotal);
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

  // 8. Order Confirmation Page Rendering
  function renderOrderConfirmationPage(orderId) {
    const order = DB.getOrder(orderId) || DB.getOrders()[0];
    if (!order) return;

    if ($('#confirmOrderId')) $('#confirmOrderId').textContent = `ORDER #${order.id}`;
    if ($('#confirmName')) $('#confirmName').textContent = order.customer.name;
    if ($('#confirmAddress')) $('#confirmAddress').textContent = order.customer.address;
    if ($('#confirmPhone')) $('#confirmPhone').textContent = `Phone: ${order.customer.phone}`;
    if ($('#confirmTotal')) $('#confirmTotal').textContent = money(order.total);

    const list = $('#confirmItemsList');
    if (list) {
      list.innerHTML = (order.items || []).map(item => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid #222; font-size:12px;">
          <span>${item.name} (${item.size}) × ${item.qty}</span>
          <b>${money(item.price * item.qty)}</b>
        </div>
      `).join('');
    }

    if ($('#confirmTrackBtn')) {
      $('#confirmTrackBtn').href = `#/track/${order.id}`;
    }
  }

  // 9. Order Tracking Page Rendering
  function renderTrackOrderPage(orderId) {
    const card = $('#trackingDetailsCard');
    if (!card) return;

    const targetId = (orderId || '').trim();
    const order = targetId ? DB.getOrder(targetId) : DB.getOrders()[0];

    if (!order) {
      card.innerHTML = `
        <div class="empty-state">
          <h3>No order found matching "${targetId}"</h3>
          <p>Please check your Order ID from your confirmation email (e.g. DD-40121).</p>
        </div>
      `;
      return;
    }

    if ($('#trackInput')) $('#trackInput').value = order.id;

    const tracking = order.tracking || {
      courier: 'BlueDart Express',
      awb: 'DZN-' + order.id.replace('DD-', ''),
      currentStage: 3,
      stages: [
        { name: 'Order Placed', time: order.orderDate, done: true, desc: 'Order verified.' },
        { name: 'Packed & Dispatched', time: 'Dispatched from Hub', done: true, desc: 'Package labelled.' },
        { name: 'In Transit', time: 'In transit to local facility', done: true, desc: 'Scanned at transit hub.' },
        { name: 'Out for Delivery', time: 'Pending', done: false, desc: 'Scheduled for white-glove delivery.' },
        { name: 'Delivered', time: 'Pending', done: false, desc: 'Package delivery.' }
      ]
    };

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:20px; flex-wrap:wrap; gap:14px;">
        <div>
          <span class="status-pill status-${order.orderStatus.toLowerCase()}">${order.orderStatus.toUpperCase()}</span>
          <h3 style="font:800 28px var(--display); margin:8px 0 4px;">ORDER #${order.id}</h3>
          <span style="font-size:12px; color:#aaa;">Carrier: <strong>${tracking.courier}</strong> • AWB: <strong style="color:var(--red);">${tracking.awb}</strong></span>
        </div>
        <div style="text-align:right;">
          <b style="font-size:18px; color:#fff; display:block;">${money(order.total)}</b>
          <span style="font-size:11px; color:#888;">Order Date: ${order.orderDate}</span>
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
        <div><strong>Delivery Address:</strong> ${order.customer.address}</div>
        <div><strong>Support:</strong> Call +91 98450 12345 with AWB ${tracking.awb}</div>
      </div>
    `;
  }

  // 10. Customer Account Page Rendering
  function renderAccountPage(tab = 'orders') {
    const content = $('#accountTabContent');
    if (!content) return;

    if (tab === 'orders') {
      const orders = DB.getOrders();
      content.innerHTML = `
        <h2>MY ORDERS & SHIPMENTS</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Track live shipments, download invoices, and reorder your past gear.</p>
        <div style="display:flex; flex-direction:column; gap:16px;">
          ${orders.map(o => `
            <div style="background:#191919; border:1px solid #333; padding:22px;">
              <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #292929; padding-bottom:14px; margin-bottom:14px; flex-wrap:wrap; gap:10px;">
                <div>
                  <b style="font-size:16px; color:#fff;">ORDER #${o.id}</b>
                  <span style="font-size:11px; color:#888; margin-left:10px;">Placed on ${o.orderDate}</span>
                </div>
                <div style="display:flex; align-items:center; gap:12px;">
                  <span class="status-pill status-${o.orderStatus.toLowerCase()}">${o.orderStatus}</span>
                  <b style="font-size:15px;">${money(o.total)}</b>
                </div>
              </div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${o.items.map(item => `
                  <div style="display:flex; justify-content:space-between; font-size:12px; color:#ccc;">
                    <span>• ${item.name} (${item.size}) × ${item.qty}</span>
                    <span>${money(item.price * item.qty)}</span>
                  </div>
                `).join('')}
              </div>
              <div style="display:flex; gap:10px; margin-top:18px; border-top:1px solid #262626; padding-top:14px;">
                <a href="#/track/${o.id}" class="btn btn-secondary" style="padding:8px 14px; font-size:10px;">TRACK LIVE ↗</a>
                <button class="btn btn-secondary" data-print-invoice="${o.id}" style="padding:8px 14px; font-size:10px;">TAX INVOICE</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (tab === 'profile') {
      const user = State.user;
      content.innerHTML = `
        <h2>PERSONAL PROFILE</h2>
        <p style="color:#aaa; font-size:13px; margin-bottom:25px;">Manage your client profile and studio preferences.</p>
        <form id="profileForm" style="display:flex; flex-direction:column; gap:16px; max-width:540px;">
          <div class="form-group">
            <label>FULL NAME</label>
            <input id="profName" value="${user.name}" required>
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS</label>
            <input id="profEmail" type="email" value="${user.email}" required>
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER</label>
            <input id="profPhone" value="${user.phone}" required>
          </div>
          <button class="btn btn-red" type="submit" style="width:fit-content; margin-top:10px;">UPDATE PROFILE ↗</button>
        </form>
      `;

      $('#profileForm').onsubmit = e => {
        e.preventDefault();
        State.user.name = $('#profName').value;
        State.user.email = $('#profEmail').value;
        State.user.phone = $('#profPhone').value;
        persistState();
        toast('Profile updated successfully!');
        if ($('#accGreetName')) $('#accGreetName').textContent = State.user.name;
      };
    } else if (tab === 'addresses') {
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
          ${addrs.map(a => `
            <div class="address-card ${a.isDefault ? 'default' : ''}">
              <div>
                <span class="address-tag">${a.type.toUpperCase()}${a.isDefault ? ' (DEFAULT)' : ''}</span>
                <h4 style="margin:4px 0 6px; font-size:14px;">${a.name}</h4>
                <p style="font-size:12px; color:#aaa; line-height:1.6; margin:0;">
                  ${a.line1}, ${a.line2}<br>
                  ${a.city}, ${a.state} - ${a.pincode}<br>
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

    $('#addressForm').onsubmit = e => {
      e.preventDefault();
      const isDef = $('#addrDefault').checked;
      if (isDef) {
        DB.data.addresses.forEach(a => a.isDefault = false);
      }

      const item = {
        id: isEdit ? addr.id : Date.now(),
        userId: State.user.id || 101,
        name: $('#addrName').value,
        phone: $('#addrPhone').value,
        line1: $('#addrLine1').value,
        line2: $('#addrLine2').value,
        city: $('#addrCity').value,
        state: $('#addrState').value,
        pincode: $('#addrPin').value,
        type: $('#addrType').value,
        isDefault: isDef || DB.data.addresses.length === 0
      };

      if (isEdit) {
        const idx = DB.data.addresses.findIndex(a => a.id === addr.id);
        if (idx !== -1) DB.data.addresses[idx] = item;
      } else {
        DB.data.addresses.push(item);
      }

      DB.save();
      closeAllModalsAndDrawers();
      toast('Address saved.');
      renderAccountPage('addresses');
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
        <form id="authLoginForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="loginEmail" type="email" required value="meera.interiors@gmail.com">
          </div>
          <div class="form-group">
            <label>PASSWORD *</label>
            <input id="loginPassword" type="password" required value="••••••••">
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; color:#aaa;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" checked> Remember me
            </label>
            <a href="#/forgot-password" style="color:var(--red);">Forgot password?</a>
          </div>
          <button class="btn btn-red" type="submit" style="margin-top:6px;">LOG IN TO YOUR ACCOUNT ↗</button>
          <button class="btn btn-secondary" type="button" id="demoOneClickLoginBtn" style="margin-top:4px;">⚡ DEMO 1-CLICK CLIENT LOGIN</button>
          <div style="text-align:center; margin-top:10px; font-size:11px; color:#888;">
            Want to operate the store? <a href="#/admin" style="color:#fff; text-decoration:underline;">Admin Panel ↗</a>
          </div>
        </form>
      ` : State.authTab === 'register' ? `
        <form id="authRegisterForm" style="display:flex; flex-direction:column; gap:12px;">
          <div class="form-group">
            <label>FULL NAME *</label>
            <input id="regName" required placeholder="Meera Nair">
          </div>
          <div class="form-group">
            <label>EMAIL ADDRESS *</label>
            <input id="regEmail" type="email" required placeholder="meera.interiors@gmail.com">
          </div>
          <div class="form-group">
            <label>MOBILE NUMBER *</label>
            <input id="regPhone" required placeholder="+91 98801 44556">
          </div>
          <div class="form-group">
            <label>CREATE PASSWORD *</label>
            <input id="regPass" type="password" required placeholder="At least 8 characters">
          </div>
          <label style="display:flex; align-items:center; gap:8px; font-size:11px; color:#aaa; cursor:pointer;">
            <input type="checkbox" required checked> I agree to Dream Decore & Dzone Terms of Service & Privacy Policy
          </label>
          <button class="btn btn-red" type="submit" style="margin-top:6px;">CREATE ACCOUNT ↗</button>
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
      $('#authLoginForm').onsubmit = e => {
        e.preventDefault();
        State.user = DB.currentUser;
        persistState();
        closeAllModalsAndDrawers();
        toast(`Welcome back, ${State.user.name}!`);
        navigateTo('#/account');
      };
    }

    if ($('#demoOneClickLoginBtn')) {
      $('#demoOneClickLoginBtn').onclick = () => {
        State.user = DB.currentUser;
        persistState();
        closeAllModalsAndDrawers();
        toast(`Logged in as client ${State.user.name}`);
        navigateTo('#/account');
      };
    }

    if ($('#authRegisterForm')) {
      $('#authRegisterForm').onsubmit = e => {
        e.preventDefault();
        State.user = {
          id: Date.now(),
          name: $('#regName').value,
          email: $('#regEmail').value,
          phone: $('#regPhone').value,
          role: 'customer'
        };
        persistState();
        closeAllModalsAndDrawers();
        toast(`Account created! Welcome to Dream Decore Atelier, ${State.user.name}.`);
        navigateTo('#/account');
      };
    }

    if ($('#authForgotForm')) {
      $('#authForgotForm').onsubmit = e => {
        e.preventDefault();
        closeAllModalsAndDrawers();
        toast('Password reset link dispatched to your inbox.');
      };
    }
  }

  // =========================================================================
  // ADMIN DASHBOARD RENDERING (COMPLETE A-Z SCREENS)
  // =========================================================================
  function renderAdminPage(pageKey) {
    const container = $('#adminContent');
    if (!container) return;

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
  function renderAdminDashboard(container) {
    const products = DB.getProducts();
    const orders = DB.getOrders();
    const customers = DB.getCustomers();
    const analytics = DB.getAnalytics().business;

    const totalRev = analytics.totalRevenue;
    const pendingOrders = orders.filter(o => o.orderStatus === 'Pending' || o.orderStatus === 'Processing').length;
    const completedOrders = orders.filter(o => o.orderStatus === 'Delivered').length;
    const lowStock = products.filter(p => p.stock <= 5).length;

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
          <span class="stat-label">TOTAL REVENUE</span>
          <span class="stat-value">${money(totalRev)}</span>
          <span class="stat-subtext text-positive">↑ 18.4% vs last month</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">TOTAL ORDERS</span>
          <span class="stat-value">${orders.length + 138}</span>
          <span class="stat-subtext text-positive">↑ 12.2% monthly growth</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">TOTAL PRODUCTS</span>
          <span class="stat-value">${products.length}</span>
          <span class="stat-subtext">${products.filter(p => p.status === 'Active').length} Active in catalog</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">TOTAL CUSTOMERS</span>
          <span class="stat-value">${customers.length + 1235}</span>
          <span class="stat-subtext text-positive">38.2% repeat client rate</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">PENDING FULFILLMENT</span>
          <span class="stat-value" style="color:#fcd34d;">${pendingOrders}</span>
          <span class="stat-subtext">Needs dispatch action</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">DELIVERED ORDERS</span>
          <span class="stat-value" style="color:#4ade80;">${completedOrders + 128}</span>
          <span class="stat-subtext">100% verified deliveries</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">LOW STOCK WARNINGS</span>
          <span class="stat-value" style="color:${lowStock > 0 ? '#f87171' : '#4ade80'};">${lowStock}</span>
          <span class="stat-subtext">${lowStock > 0 ? 'Urgent restock advised' : 'Healthy inventory levels'}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">AVERAGE ORDER VALUE</span>
          <span class="stat-value">₹5,933</span>
          <span class="stat-subtext text-positive">↑ ₹450 from last drop</span>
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
                ${orders.slice(0, 5).map(o => `
                  <tr>
                    <td><strong>#${o.id}</strong><br><small style="color:#777;">${o.orderDate.split(' ')[0]}</small></td>
                    <td>${o.customer.name}<br><small style="color:#777;">${o.customer.phone}</small></td>
                    <td><b>${money(o.total)}</b></td>
                    <td><span class="status-pill status-${o.orderStatus.toLowerCase()}">${o.orderStatus}</span></td>
                    <td><button class="table-btn" data-admin-view-order="${o.id}">Inspect</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Best Sellers -->
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 style="font:800 22px var(--display); margin:0;">BEST-SELLING GEAR</h3>
            <a href="#/admin/products" class="text-link">MANAGE ↗</a>
          </div>
          <div style="background:#121212; border:1px solid #242424; padding:18px; display:flex; flex-direction:column; gap:14px;">
            ${products.slice(0, 4).map((p, idx) => `
              <div style="display:flex; align-items:center; gap:12px; border-bottom:1px solid #202020; padding-bottom:10px;">
                <b style="font-size:16px; color:var(--red); width:20px;">0${idx + 1}</b>
                <img src="${p.image}" style="width:40px; height:40px; object-fit:cover; border:1px solid #333;" alt="">
                <div style="flex:1;">
                  <b style="font-size:12px; display:block;">${p.name}</b>
                  <span style="font-size:11px; color:#888;">${p.category} • ${money(p.price)}</span>
                </div>
                <div style="text-align:right;">
                  <b style="font-size:12px; color:#4ade80;">${(p.ratingCount || 10) * 3} sold</b><br>
                  <small style="color:#777;">Stock: ${p.stock}</small>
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

    const data = mode === 'daily'
      ? DB.getAnalytics().business.dailySales
      : DB.getAnalytics().business.monthlyRevenue;

    const maxVal = Math.max(...data.map(d => d.revenue));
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

  // B. Admin Product Management
  function renderAdminProducts(container) {
    const products = DB.getProducts();

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">INVENTORY & CATALOG</p>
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
        <span style="font-size:12px; color:#888;">Total Products: <strong>${products.length}</strong></span>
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
            ${products.map(p => `
              <tr>
                <td><img src="${p.image}" style="width:48px; height:48px; object-fit:cover; border:1px solid #333;" alt=""></td>
                <td>
                  <b style="color:#fff;">${p.name}</b><br>
                  <small style="color:#777;">SKU: ${p.sku}</small>
                </td>
                <td>${p.category}</td>
                <td><b>${money(p.price)}</b> <small style="color:#777; text-decoration:line-through;">${money(p.old)}</small></td>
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
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Filter listeners
    const searchEl = $('#adminProdSearch');
    const catEl = $('#adminProdCatFilter');
    const tbody = $('#adminProductsTableBody');

    const filterProds = () => {
      const q = (searchEl.value || '').toLowerCase();
      const cat = catEl.value;
      const filtered = DB.getProducts().filter(p => {
        if (cat !== 'All' && p.category !== cat) return false;
        if (q && !(p.name + ' ' + p.sku).toLowerCase().includes(q)) return false;
        return true;
      });

      tbody.innerHTML = filtered.map(p => `
        <tr>
          <td><img src="${p.image}" style="width:48px; height:48px; object-fit:cover; border:1px solid #333;" alt=""></td>
          <td><b style="color:#fff;">${p.name}</b><br><small style="color:#777;">SKU: ${p.sku}</small></td>
          <td>${p.category}</td>
          <td><b>${money(p.price)}</b> <small style="color:#777; text-decoration:line-through;">${money(p.old)}</small></td>
          <td><span style="color:${p.stock <= 5 ? '#f87171' : '#4ade80'}; font-weight:700;">${p.stock} units</span></td>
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
    };

    searchEl.oninput = filterProds;
    catEl.onchange = filterProds;
  }

  // C. Admin Category Management
  function renderAdminCategories(container) {
    const cats = DB.getCategories();
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">CATALOG ARCHITECTURE</p>
          <h1>CATEGORY <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-red" id="adminAddNewCategoryBtn">＋ ADD NEW CATEGORY</button>
      </div>

      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>ICON & NAME</th>
              <th>SLUG</th>
              <th>SUBCATEGORIES</th>
              <th>ASSOCIATED GEAR</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${cats.map(c => `
              <tr>
                <td>
                  <div style="display:flex; align-items:center; gap:12px;">
                    <span style="font-size:24px;">${c.icon}</span>
                    <div>
                      <b style="color:#fff; font-size:14px;">${c.name}</b><br>
                      <small style="color:#777;">${(c.description || '').slice(0, 45)}...</small>
                    </div>
                  </div>
                </td>
                <td><code>${c.slug}</code></td>
                <td>${(c.subcategories || []).map(sc => `<span style="background:#202020; padding:2px 6px; font-size:10px; margin-right:4px;">${sc}</span>`).join('')}</td>
                <td><strong>${DB.getProducts().filter(p => p.category === c.id).length} Products</strong></td>
                <td><span class="status-pill status-active">${c.status || 'Active'}</span></td>
                <td>
                  <div class="action-btns">
                    <button class="table-btn" data-edit-cat="${c.id}">Edit</button>
                    <button class="table-btn danger" data-del-cat="${c.id}">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // D. Admin Order Management & Invoices
  function renderAdminOrders(container) {
    const orders = DB.getOrders();
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">FULFILLMENT HUB</p>
          <h1>ORDER <em>MANAGEMENT</em></h1>
        </div>
        <button class="btn btn-secondary" id="exportOrdersCsvBtn">EXPORT ORDERS CSV ↗</button>
      </div>

      <div class="admin-tabs-bar" id="orderStatusTabs">
        <button class="admin-tab active" data-order-filter="all">All Orders (${orders.length})</button>
        <button class="admin-tab" data-order-filter="Pending">Pending (${orders.filter(o => o.orderStatus === 'Pending').length})</button>
        <button class="admin-tab" data-order-filter="Confirmed">Confirmed</button>
        <button class="admin-tab" data-order-filter="Processing">Processing</button>
        <button class="admin-tab" data-order-filter="Shipped">Shipped</button>
        <button class="admin-tab" data-order-filter="Delivered">Delivered</button>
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
            ${orders.map(o => createOrderRowHTML(o)).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Filter tabs
    $$('#orderStatusTabs .admin-tab').forEach(tab => {
      tab.onclick = () => {
        $$('#orderStatusTabs .admin-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const status = tab.getAttribute('data-order-filter');
        const filtered = status === 'all' ? DB.getOrders() : DB.getOrders().filter(o => o.orderStatus === status);
        $('#adminOrdersTableBody').innerHTML = filtered.map(o => createOrderRowHTML(o)).join('');
      };
    });
  }

  function createOrderRowHTML(o) {
    return `
      <tr>
        <td><strong>#${o.id}</strong><br><small style="color:#777;">${(o.items || []).length} items</small></td>
        <td>${o.orderDate}</td>
        <td><b>${o.customer.name}</b><br><small style="color:#777;">${o.customer.email}</small></td>
        <td><b>${money(o.total)}</b></td>
        <td>
          <span style="font-size:11px;">${o.paymentMethod}</span><br>
          <small class="status-pill status-${o.paymentStatus.includes('Paid') ? 'paid' : 'pending'}" style="font-size:8px;">${o.paymentStatus}</small>
        </td>
        <td><span class="status-pill status-${o.orderStatus.toLowerCase()}">${o.orderStatus}</span></td>
        <td>
          <div class="action-btns">
            <button class="table-btn" data-admin-view-order="${o.id}">Update / View</button>
            <button class="table-btn" data-print-invoice="${o.id}">Invoice</button>
          </div>
        </td>
      </tr>
    `;
  }

  // E. Admin Customer Management
  function renderAdminCustomers(container) {
    const customers = DB.getCustomers();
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
            ${customers.map(c => `
              <tr>
                <td><b>${c.name}</b><br><small style="color:#777;">Member since ${c.lastOrderDate}</small></td>
                <td>${c.email}<br><small style="color:#888;">${c.phone}</small></td>
                <td>${c.city}, ${c.state}</td>
                <td><strong>${c.ordersCount}</strong></td>
                <td><b>${money(c.totalSpent)}</b></td>
                <td>
                  <span class="status-pill ${c.isRepeat ? 'status-active' : 'status-shipped'}">${c.tag}</span>
                </td>
                <td>
                  <button class="table-btn" data-inspect-cust="${c.id}">View Profile</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // 5. Marketing Management: Banners, Flash Sales, Coupons
  function renderAdminBanners(container) {
    const banners = DB.getBanners();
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
              <th>CTA ACTION</th>
              <th>SCHEDULE</th>
              <th>ORDER</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${banners.map(b => `
              <tr>
                <td><img src="${b.desktopImage}" style="width:100px; height:45px; object-fit:cover; border:1px solid #333;" alt=""></td>
                <td><b>${b.title}</b><br><small style="color:#777;">${b.subtitle}</small></td>
                <td><code>${b.ctaText}</code> ➔ ${b.ctaUrl}</td>
                <td>${b.schedule || 'Permanent'}</td>
                <td>${b.order}</td>
                <td><span class="status-pill status-${b.isActive ? 'active' : 'inactive'}">${b.isActive ? 'Active' : 'Disabled'}</span></td>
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

  function renderAdminFlashSales(container) {
    const sales = DB.getFlashSales();
    const deals = DB.getLimitedDeals();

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
              <th>UNITS CLAIMED</th>
              <th>REVENUE</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            ${sales.map(s => `
              <tr>
                <td><b>${s.name}</b></td>
                <td><b style="color:var(--red);">${s.discountPercent}% OFF</b></td>
                <td>${s.startTime.replace('T', ' ')}<br><small style="color:#777;">to ${s.endTime.replace('T', ' ')}</small></td>
                <td><strong>${s.itemsSold} items</strong></td>
                <td><b>${money(s.totalSalesRevenue)}</b></td>
                <td><span class="status-pill status-${s.isActive ? 'active' : 'inactive'}">${s.isActive ? 'LIVE' : 'Ended'}</span></td>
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
              <th>CLAIMED</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            ${deals.map(d => {
              const p = DB.getProduct(d.productId);
              return `
                <tr>
                  <td><b>${p ? p.name : 'Product #' + d.productId}</b></td>
                  <td><b style="color:#4ade80;">${money(d.dealPrice)}</b></td>
                  <td><span style="color:#777; text-decoration:line-through;">${money(d.originalPrice)}</span></td>
                  <td>${d.endTime.replace('T', ' ')}</td>
                  <td>${d.stockClaimed}% of quota</td>
                  <td><span class="status-pill status-active">${d.status}</span></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    $('#createFlashSaleBtn').onclick = () => openFlashSaleModal();
    $('#createDealBtn').onclick = () => openDealModal();
  }

  function renderAdminCoupons(container) {
    const coupons = DB.getCoupons();
    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">DISCOUNT CAMPAIGNS</p>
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
              <th>USAGE STATS</th>
              <th>EXPIRY DATE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            ${coupons.map(c => `
              <tr>
                <td><strong style="color:var(--red); font-size:14px; letter-spacing:1px;">${c.code}</strong></td>
                <td><b>${c.type === 'percentage' ? c.value + '%' : money(c.value)} OFF</b></td>
                <td>${money(c.minOrder)}</td>
                <td>${c.usedCount} / ${c.usageLimit} redemptions</td>
                <td>${c.expiryDate}</td>
                <td><span class="status-pill status-${c.isActive ? 'active' : 'inactive'}">${c.isActive ? 'Active' : 'Disabled'}</span></td>
                <td>
                  <div class="action-btns">
                    <button class="table-btn danger" data-del-coupon="${c.id}">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // 6. Business Analytics (Sales & Growth)
  function renderAdminAnalyticsBusiness(container) {
    const data = DB.getAnalytics().business;

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">FINANCIAL INTELLIGENCE</p>
          <h1>BUSINESS & SALES <em>ANALYTICS</em></h1>
        </div>
        <button class="btn btn-secondary" id="exportBusinessReportBtn">EXPORT FINANCIAL REPORT (CSV) ↗</button>
      </div>

      <div class="demo-data-notice">
        <span>⚠</span>
        <span><strong>Live Demonstration Data:</strong> Financial analytics reflect simulated store metrics. Real metrics update automatically when connected to your live backend database.</span>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">GROSS REVENUE</span>
          <span class="stat-value">${money(data.totalRevenue)}</span>
          <span class="stat-subtext text-positive">↑ 22.4% YoY</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">AVERAGE ORDER VALUE</span>
          <span class="stat-value">${money(data.averageOrderValue)}</span>
          <span class="stat-subtext text-positive">Highest in Furniture & Lighting</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">GROSS MARGIN</span>
          <span class="stat-value">${data.grossProfitMargin}%</span>
          <span class="stat-subtext">Net margin after fulfillment</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">TOTAL VOLUME</span>
          <span class="stat-value">${data.totalSalesCount} units</span>
          <span class="stat-subtext">Across 5 primary categories</span>
        </div>
      </div>

      <!-- Category Revenue Breakdown -->
      <div class="chart-box" style="margin-top:20px;">
        <h3 style="font:800 22px var(--display); margin:0 0 16px;">CATEGORY-WISE REVENUE BREAKDOWN</h3>
        <div style="display:flex; flex-direction:column; gap:14px;">
          ${data.categoryBreakdown.map(cat => `
            <div>
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:6px;">
                <span><strong>${cat.name}</strong> (${money(cat.revenue)})</span>
                <span style="font-weight:700;">${cat.percent}%</span>
              </div>
              <div style="height:10px; background:#222; border-radius:3px; overflow:hidden;">
                <div style="height:100%; width:${cat.percent}%; background:${cat.color};"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // 7. Website Visitor Analytics
  function renderAdminAnalyticsVisitors(container) {
    const v = DB.getAnalytics().visitors;

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">TRAFFIC & BEHAVIOR</p>
          <h1>WEBSITE VISITOR <em>ANALYTICS</em></h1>
        </div>
      </div>

      <div class="demo-data-notice">
        <span>ℹ</span>
        <span><strong>Integration Architecture:</strong> Ready for real visitor tracking via Google Analytics 4 (GA4), Cloudflare Web Analytics, or Plausible. Tracking script hooks into <code>settings.general</code>.</span>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">TOTAL VISITORS</span>
          <span class="stat-value">${v.totalVisitors.toLocaleString()}</span>
          <span class="stat-subtext">${v.uniqueVisitors.toLocaleString()} unique</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">PAGE VIEWS</span>
          <span class="stat-value">${v.pageViews.toLocaleString()}</span>
          <span class="stat-subtext">${(v.pageViews / v.sessions).toFixed(1)} views / session</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">AVG SESSION DURATION</span>
          <span class="stat-value">${v.avgSessionDuration}</span>
          <span class="stat-subtext">Engaged browsing time</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">BOUNCE RATE</span>
          <span class="stat-value">${v.bounceRate}</span>
          <span class="stat-subtext text-positive">Well below 45% benchmark</span>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:25px; margin-top:20px;">
        <!-- Devices Breakdown -->
        <div class="chart-box">
          <h3 style="font:800 20px var(--display); margin:0 0 16px;">DEVICE DISTRIBUTION</h3>
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${v.devices.map(d => `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px;">
                  <span>${d.type}</span>
                  <b>${d.percent}%</b>
                </div>
                <div style="height:8px; background:#222; overflow:hidden;">
                  <div style="height:100%; width:${d.percent}%; background:${d.color};"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Traffic Sources -->
        <div class="chart-box">
          <h3 style="font:800 20px var(--display); margin:0 0 16px;">TRAFFIC ACQUISITION SOURCES</h3>
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${v.trafficSources.map(s => `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:5px;">
                  <span>${s.source}</span>
                  <b>${s.percent}%</b>
                </div>
                <div style="height:8px; background:#222; overflow:hidden;">
                  <div style="height:100%; width:${s.percent}%; background:${s.color};"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Top Pages Table -->
      <div style="margin-top:25px;">
        <h3 style="font:800 20px var(--display); margin:0 0 12px;">MOST VISITED PAGES</h3>
        <div class="data-table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>PAGE PATH</th>
                <th>PAGE TITLE</th>
                <th>TOTAL VIEWS</th>
              </tr>
            </thead>
            <tbody>
              ${v.topPages.map(tp => `
                <tr>
                  <td><code>${tp.path}</code></td>
                  <td>${tp.title}</td>
                  <td><strong>${tp.views.toLocaleString()}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // 8. Customer Analytics & CLV
  function renderAdminAnalyticsCustomers(container) {
    const c = DB.getAnalytics().customerAnalytics;

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">RETENTION & COHORTS</p>
          <h1>CUSTOMER <em>ANALYTICS</em></h1>
        </div>
      </div>

      <div class="stat-cards-grid">
        <div class="stat-card accent-red">
          <span class="stat-label">CUSTOMER LIFETIME VALUE</span>
          <span class="stat-value">₹${c.clv.toLocaleString('en-IN')}</span>
          <span class="stat-subtext text-positive">↑ ₹1,200 from last cohort</span>
        </div>
        <div class="stat-card accent-green">
          <span class="stat-label">REPEAT PURCHASE RATE</span>
          <span class="stat-value">${c.repeatPurchaseRate}</span>
          <span class="stat-subtext">465 returning collectors</span>
        </div>
        <div class="stat-card accent-blue">
          <span class="stat-label">NEW CLIENTS (THIS MONTH)</span>
          <span class="stat-value">${c.newCustomersCount}</span>
          <span class="stat-subtext text-positive">+24% onboarding pace</span>
        </div>
        <div class="stat-card accent-amber">
          <span class="stat-label">AVG CUSTOMER SPEND</span>
          <span class="stat-value">₹${c.averageCustomerSpend.toLocaleString('en-IN')}</span>
          <span class="stat-subtext">Across active buyers</span>
        </div>
      </div>

      <h3 style="font:800 22px var(--display); margin:30px 0 14px;">CUSTOMER SEGMENTATION COHORTS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>SEGMENT COHORT</th>
              <th>CUSTOMER COUNT</th>
              <th>% OF USER BASE</th>
              <th>AVERAGE SPEND</th>
            </tr>
          </thead>
          <tbody>
            ${c.segmentation.map(s => `
              <tr>
                <td><b>${s.segment}</b></td>
                <td><strong>${s.count} clients</strong></td>
                <td>${s.percent}</td>
                <td><b style="color:#4ade80;">${s.avgSpend}</b></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // 9. Reviews & Testimonials Moderation
  function renderAdminReviews(container) {
    const reviews = DB.getReviews();

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">TRUST & VERIFICATION</p>
          <h1>REVIEWS & <em>TESTIMONIALS</em></h1>
        </div>
      </div>

      <div class="admin-tabs-bar" id="reviewFilterTabs">
        <button class="admin-tab active" data-rev-filter="all">All Reviews (${reviews.length})</button>
        <button class="admin-tab" data-rev-filter="Pending">Pending Moderation (${reviews.filter(r => r.status === 'Pending').length})</button>
        <button class="admin-tab" data-rev-filter="Approved">Approved (${reviews.filter(r => r.status === 'Approved').length})</button>
        <button class="admin-tab" data-rev-filter="Rejected">Rejected</button>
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
        const filtered = filter === 'all' ? DB.getReviews() : DB.getReviews().filter(r => r.status === filter);
        $('#adminReviewsTableBody').innerHTML = filtered.map(r => createReviewRowHTML(r)).join('');
      };
    });
  }

  function createReviewRowHTML(r) {
    return `
      <tr>
        <td><b>${r.productName}</b></td>
        <td>${r.customerName}</td>
        <td><span class="stars" style="font-size:11px;">${'★'.repeat(r.rating)}</span></td>
        <td>
          <b>${r.title}</b><br>
          <small style="color:#aaa;">"${r.comment}"</small>
        </td>
        <td>${r.date}</td>
        <td><span class="status-pill status-${r.status.toLowerCase()}">${r.status}</span></td>
        <td>
          <div class="action-btns">
            ${r.status !== 'Approved' ? `<button class="table-btn" data-approve-rev="${r.id}">Approve</button>` : ''}
            ${r.status !== 'Rejected' ? `<button class="table-btn danger" data-reject-rev="${r.id}">Reject</button>` : ''}
            <button class="table-btn danger" data-del-rev="${r.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }

  // 10. Roles, RBAC & Security
  function renderAdminSecurity(container) {
    const roles = DB.data.adminRoles;
    const users = DB.data.adminUsersList;
    const logs = DB.getAuditLogs();
    const logins = DB.getLoginHistory();

    container.innerHTML = `
      <div class="admin-page-header">
        <div>
          <p class="eyebrow red-text">AUTHENTICATION & COMPLIANCE</p>
          <h1>SECURITY & <em>ACCESS CONTROL</em></h1>
        </div>
        <button class="btn btn-red" id="addOperatorBtn">＋ ADD OPERATOR</button>
      </div>

      <div class="demo-data-notice" style="border-color:#1e3a8a; background:#0c1322; color:#93c5fd;">
        <span>🛡</span>
        <span><strong>Backend Security Architecture:</strong> Production APIs enforce JWT token bearer validation, password hashing via argon2/bcrypt, role-based middleware filters on all CRUD endpoints, and automated rate-limiting.</span>
      </div>

      <!-- Roles Summary -->
      <h3 style="font:800 22px var(--display); margin:20px 0 12px;">ADMIN ROLES & PERMISSIONS</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>ROLE NAME</th>
              <th>ACTIVE USERS</th>
              <th>ACCESS LEVEL & DESCRIPTION</th>
            </tr>
          </thead>
          <tbody>
            ${roles.map(r => `
              <tr>
                <td><strong style="color:#fff;">${r.name}</strong></td>
                <td><strong>${r.usersCount} Assigned</strong></td>
                <td>${r.description}</td>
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
              <th>LAST LOGIN</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td><b>${u.name}</b></td>
                <td><code>${u.email}</code></td>
                <td><span style="color:var(--red); font-weight:700;">${u.role}</span></td>
                <td><span class="status-pill status-${u.status === 'Active' ? 'active' : 'inactive'}">${u.status}</span></td>
                <td>${u.lastLogin}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <!-- Audit Logs Table -->
      <h3 style="font:800 22px var(--display); margin:30px 0 12px;">LIVE AUDIT LOG & ACTIVITY TRAIL</h3>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>TIMESTAMP</th>
              <th>OPERATOR</th>
              <th>ROLE</th>
              <th>ACTION CARRIED OUT</th>
              <th>IP ADDRESS</th>
            </tr>
          </thead>
          <tbody>
            ${logs.slice(0, 8).map(l => `
              <tr>
                <td>${l.timestamp}</td>
                <td><b>${l.user}</b></td>
                <td><span style="font-size:10px; color:#aaa;">${l.role}</span></td>
                <td>${l.action}</td>
                <td><code>${l.ip}</code></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    $('#addOperatorBtn').onclick = () => openAdminUserModal();
  }

  // 11. Website & Store Settings
  function renderAdminSettings(container) {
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

    $('#saveAllSettingsBtn').onclick = () => {
      const updated = {
        storeName: $('#setStoreName').value,
        tagline: $('#setTagline').value,
        supportEmail: $('#setSupportEmail').value,
        supportPhone: $('#setSupportPhone').value,
        gstin: $('#setGstin').value,
        address: $('#setAddress').value,
        freeShippingThreshold: Number($('#setFreeShip').value),
        standardShippingFee: Number($('#setStdShip').value),
        expressShippingFee: Number($('#setExpShip').value),
        taxPercentage: Number($('#setTax').value),
        gateways: {
          razorpay: $('#setGwRazorpay').checked,
          cod: $('#setGwCod').checked,
          stripe: $('#setGwStripe').checked
        }
      };
      DB.saveSettings(updated);
      toast('Store settings updated and saved successfully!');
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
          <span class="product-category">${p.category}</span>
          <h3 data-view-product="${p.id}" style="cursor:pointer;">${p.name}</h3>
          <div class="price-row">
            <span class="price">${money(p.price)}</span>
            <span class="old-price">${money(p.old)}</span>
            <span class="discount">${p.discount}% OFF</span>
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
        const id = Number(wishEl.getAttribute('data-wish-toggle'));
        toggleWishlist(id);
        return;
      }

      // Quick add to cart
      const quickAddEl = e.target.closest('[data-quick-add]');
      if (quickAddEl) {
        e.stopPropagation();
        const id = Number(quickAddEl.getAttribute('data-quick-add'));
        addToCart(id);
        return;
      }

      // Cart qty delta inside cart line
      const deltaEl = e.target.closest('[data-cart-delta]');
      if (deltaEl) {
        const id = Number(deltaEl.getAttribute('data-cart-id'));
        const size = deltaEl.getAttribute('data-cart-size');
        const delta = Number(deltaEl.getAttribute('data-cart-delta'));
        updateCartLineQty(id, size, delta);
        return;
      }

      // Cart line remove
      const removeEl = e.target.closest('[data-cart-remove]');
      if (removeEl) {
        const id = Number(removeEl.getAttribute('data-cart-remove'));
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
        const prodId = Number(editProdBtn.getAttribute('data-edit-prod'));
        openProductFormModal(prodId);
        return;
      }

      // Admin delete product
      const delProdBtn = e.target.closest('[data-del-prod]');
      if (delProdBtn) {
        const prodId = Number(delProdBtn.getAttribute('data-del-prod'));
        confirmAction('Delete Product?', 'This product will be permanently removed from your catalog.', () => {
          DB.deleteProduct(prodId);
          toast('Product deleted.');
          renderAdminProducts($('#adminContent'));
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

      // Admin delete category
      const delCatBtn = e.target.closest('[data-del-cat]');
      if (delCatBtn) {
        const catId = delCatBtn.getAttribute('data-del-cat');
        confirmAction('Delete Category?', 'Deleting this category does not delete its products.', () => {
          DB.deleteCategory(catId);
          toast('Category deleted.');
          renderAdminCategories($('#adminContent'));
        });
        return;
      }

      // Admin edit banner
      const editBannerBtn = e.target.closest('[data-edit-banner]');
      if (editBannerBtn) {
        const bId = Number(editBannerBtn.getAttribute('data-edit-banner'));
        openBannerFormModal(bId);
        return;
      }

      // Admin delete banner
      const delBannerBtn = e.target.closest('[data-del-banner]');
      if (delBannerBtn) {
        const bId = Number(delBannerBtn.getAttribute('data-del-banner'));
        confirmAction('Delete Banner?', 'This promotional banner will be removed.', () => {
          DB.data.banners = DB.data.banners.filter(b => b.id !== bId);
          DB.save();
          toast('Banner deleted.');
          renderAdminBanners($('#adminContent'));
        });
        return;
      }

      // Admin review approval
      const appRevBtn = e.target.closest('[data-approve-rev]');
      if (appRevBtn) {
        const id = Number(appRevBtn.getAttribute('data-approve-rev'));
        DB.updateReviewStatus(id, 'Approved');
        toast('Review approved and live on public site.');
        renderAdminReviews($('#adminContent'));
        return;
      }

      // Admin review reject
      const rejRevBtn = e.target.closest('[data-reject-rev]');
      if (rejRevBtn) {
        const id = Number(rejRevBtn.getAttribute('data-reject-rev'));
        DB.updateReviewStatus(id, 'Rejected');
        toast('Review rejected.');
        renderAdminReviews($('#adminContent'));
        return;
      }

      // Admin review delete
      const delRevBtn = e.target.closest('[data-del-rev]');
      if (delRevBtn) {
        const id = Number(delRevBtn.getAttribute('data-del-rev'));
        DB.deleteReview(id);
        toast('Review removed.');
        renderAdminReviews($('#adminContent'));
        return;
      }

      // Admin customer inspect
      const inspectCust = e.target.closest('[data-inspect-cust]');
      if (inspectCust) {
        const id = Number(inspectCust.getAttribute('data-inspect-cust'));
        openCustomerDetailsModal(id);
        return;
      }

      // Set default address
      const defAddrBtn = e.target.closest('[data-default-addr]');
      if (defAddrBtn) {
        const id = Number(defAddrBtn.getAttribute('data-default-addr'));
        DB.data.addresses.forEach(a => a.isDefault = (a.id === id));
        DB.save();
        toast('Default address updated.');
        renderAccountPage('addresses');
        return;
      }

      // Delete address
      const delAddrBtn = e.target.closest('[data-del-addr]');
      if (delAddrBtn) {
        const id = Number(delAddrBtn.getAttribute('data-del-addr'));
        confirmAction('Delete Address?', 'This saved address will be removed.', () => {
          DB.data.addresses = DB.data.addresses.filter(a => a.id !== id);
          if (DB.data.addresses.length && !DB.data.addresses.some(a => a.isDefault)) {
            DB.data.addresses[0].isDefault = true;
          }
          DB.save();
          toast('Address removed.');
          renderAccountPage('addresses');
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
      const id = Number(pathParts[1]) || 101;
      addToCart(id, State.selectedDetailSize, State.selectedDetailColor, State.detailQty);
    };

    // Product Detail Buy Now
    $('#detailBuyNowBtn').onclick = () => {
      const pathParts = State.currentRoute.split('/');
      const id = Number(pathParts[1]) || 101;
      addToCart(id, State.selectedDetailSize, State.selectedDetailColor, State.detailQty, false);
      navigateTo('#/checkout');
    };

    // Product Detail Wishlist button
    $('#detailWishBtn').onclick = () => {
      const pathParts = State.currentRoute.split('/');
      const id = Number(pathParts[1]) || 101;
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
    $('#writeReviewForm').onsubmit = e => {
      e.preventDefault();
      const pathParts = State.currentRoute.split('/');
      const id = Number(pathParts[1]) || 101;
      const p = DB.getProduct(id);

      const rev = {
        productId: id,
        productName: p ? p.name : 'Decor',
        customerName: $('#revName').value,
        title: $('#revTitle').value,
        comment: $('#revComment').value,
        rating: State.newReviewRating || 5
      };

      DB.saveReview(rev);
      toast('Thank you! Your review has been submitted for moderation.');
      $('#writeReviewForm').reset();
      $('#writeReviewCard').style.display = 'none';
    };

    // Coupon code apply on Cart page
    $('#applyCartCouponBtn').onclick = () => {
      const input = $('#cartCouponInput');
      const msg = $('#couponMessage');
      const code = (input.value || '').trim().toUpperCase();

      if (!code) {
        msg.textContent = 'Please enter a valid coupon code.';
        msg.style.color = '#ef4444';
        return;
      }

      const coupon = DB.getCoupons().find(c => c.code === code && c.isActive);
      if (!coupon) {
        msg.textContent = 'Invalid or expired promo code.';
        msg.style.color = '#ef4444';
        return;
      }

      const subtotal = State.cart.reduce((sum, line) => {
        const p = DB.getProduct(line.id);
        return sum + (p ? p.price * line.qty : 0);
      }, 0);

      if (subtotal < coupon.minOrder) {
        msg.textContent = `Coupon valid only on orders above ₹${coupon.minOrder}.`;
        msg.style.color = '#ef4444';
        return;
      }

      State.appliedCoupon = coupon;
      persistState();
      msg.textContent = `Coupon ${coupon.code} applied successfully!`;
      msg.style.color = '#4ade80';
      calculateAndUpdateCart();
    };

    // Checkout Form Submit
    $('#fullCheckoutForm').onsubmit = e => {
      e.preventDefault();
      if (!State.cart.length) {
        toast('Your cart is empty.');
        return;
      }

      const { subtotal, discount, shipping, grandTotal } = calculateAndUpdateCart();
      const orderId = 'DD-' + Math.floor(10000 + Math.random() * 90000);

      const newOrder = {
        id: orderId,
        orderDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
        customer: {
          id: State.user.id || 101,
          name: $('#chkName').value,
          email: $('#chkEmail').value,
          phone: $('#chkPhone').value,
          address: `${$('#chkAddress').value}, ${$('#chkCity').value}, ${$('#chkState').value} - ${$('#chkPincode').value}`
        },
        items: State.cart.map(line => {
          const p = DB.getProduct(line.id);
          return {
            id: line.id,
            name: p.name,
            size: line.size,
            color: line.color,
            price: p.price,
            qty: line.qty,
            image: p.image
          };
        }),
        subtotal,
        discount,
        couponCode: State.appliedCoupon ? State.appliedCoupon.code : '',
        shipping,
        total: grandTotal,
        paymentMethod: 'UPI / Direct Gateway',
        paymentStatus: 'Paid',
        orderStatus: 'Confirmed',
        tracking: {
          courier: 'BlueDart Air Express',
          awb: 'DZN-' + orderId.replace('DD-', ''),
          currentStage: 2,
          stages: [
            { name: 'Order Placed', time: 'Just now', done: true, desc: 'Payment verified.' },
            { name: 'Confirmed & Packing', time: 'In progress', done: true, desc: 'Dispatched to warehouse.' },
            { name: 'In Transit', time: 'Expected tomorrow', done: false, desc: 'Pending hub receipt.' },
            { name: 'Out for Delivery', time: '3-5 Business Days', done: false, desc: 'Pending courier dispatch.' },
            { name: 'Delivered', time: 'Expected 3-5 days', done: false, desc: 'Pending receipt.' }
          ]
        }
      };

      // Create in mock DB
      DB.createOrder(newOrder);

      // Clear cart
      State.cart = [];
      State.appliedCoupon = null;
      persistState();

      toast(`Order #${orderId} verified and placed!`);
      navigateTo(`#/order-confirmation/${orderId}`);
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
    $('#contactForm').onsubmit = e => {
      e.preventDefault();
      toast('Your inquiry has reached the Dream Decore Concierge team.');
      $('#contactForm').reset();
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
    $('#adminHeaderLogoutBtn').onclick = () => {
      navigateTo('#/');
      toast('Signed out from Admin Console.');
    };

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

  function renderAdminNotifications() {
    const drop = $('#adminNoticeDropdown');
    const orders = DB.getOrders();
    const lowStock = DB.getProducts().filter(p => p.stock <= 5);
    const pendingRev = DB.getReviews().filter(r => r.status === 'Pending');

    drop.innerHTML = `
      <div style="padding:12px 16px; border-bottom:1px solid #282828; display:flex; justify-content:space-between; align-items:center;">
        <b style="font-size:12px; font-weight:800; letter-spacing:1px;">NOTIFICATIONS</b>
        <small style="color:var(--red); font-weight:700;">Live Feed</small>
      </div>
      <div class="notice-item" onclick="window.location.hash='#/admin/orders'">
        <div class="notice-dot green"></div>
        <div>
          <b>New Order #${orders[0] ? orders[0].id : 'DD-40121'}</b><br>
          <small style="color:#888;">${orders[0] ? orders[0].customer.name : 'Customer'} ordered ${money(orders[0] ? orders[0].total : 9498)}</small>
        </div>
      </div>
      ${lowStock.length ? `
        <div class="notice-item" onclick="window.location.hash='#/admin/products'">
          <div class="notice-dot amber"></div>
          <div>
            <b>Low Stock Alert (${lowStock.length} items)</b><br>
            <small style="color:#888;">${lowStock[0].name} has only ${lowStock[0].stock} units left.</small>
          </div>
        </div>
      ` : ''}
      ${pendingRev.length ? `
        <div class="notice-item" onclick="window.location.hash='#/admin/reviews'">
          <div class="notice-dot blue"></div>
          <div>
            <b>${pendingRev.length} Review Waiting for Moderation</b><br>
            <small style="color:#888;">By ${pendingRev[0].customerName} for ${pendingRev[0].productName}</small>
          </div>
        </div>
      ` : ''}
      <div class="notice-item">
        <div class="notice-dot green"></div>
        <div>
          <b>Carrier Dispatch Synchronized</b><br>
          <small style="color:#888;">BlueDart & Delhivery AWB webhooks operational</small>
        </div>
      </div>
    `;
  }

  function renderAdminSearchResults(q) {
    const resContainer = $('#adminSearchResults');
    const prods = DB.getProducts().filter(p => (p.name + ' ' + p.sku).toLowerCase().includes(q)).slice(0, 3);
    const orders = DB.getOrders().filter(o => (o.id + ' ' + o.customer.name + ' ' + o.customer.phone).toLowerCase().includes(q)).slice(0, 3);
    const custs = DB.getCustomers().filter(c => (c.name + ' ' + c.email + ' ' + c.city).toLowerCase().includes(q)).slice(0, 3);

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
            <span><strong>${p.name}</strong> <small style="color:#777;">(${p.sku})</small></span>
            <b>${money(p.price)}</b>
          </div>
        `;
      });
    }

    if (orders.length) {
      html += `<div class="search-result-group-title">Orders (${orders.length})</div>`;
      orders.forEach(o => {
        html += `
          <div class="search-result-item" onclick="window.location.hash='#/admin/orders'; document.getElementById('adminSearchResults').classList.remove('show');">
            <span><strong>#${o.id}</strong> — ${o.customer.name}</span>
            <span class="status-pill status-${o.orderStatus.toLowerCase()}" style="font-size:8px;">${o.orderStatus}</span>
          </div>
        `;
      });
    }

    if (custs.length) {
      html += `<div class="search-result-group-title">Customers (${custs.length})</div>`;
      custs.forEach(c => {
        html += `
          <div class="search-result-item" onclick="window.location.hash='#/admin/customers'; document.getElementById('adminSearchResults').classList.remove('show');">
            <span><strong>${c.name}</strong> <small style="color:#777;">${c.city}</small></span>
            <span style="color:#4ade80; font-size:10px;">${money(c.totalSpent)}</span>
          </div>
        `;
      });
    }

    resContainer.innerHTML = html;
    resContainer.classList.add('show');
  }

  // Flash Sale Modal
  function openFlashSaleModal() {
    $('#flashSaleFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">CREATE <em>FLASH SALE</em></h2>
      <form id="flashSaleForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>EVENT NAME *</label>
          <input id="fsName" required value="Midnight Speed Rush">
        </div>
        <div class="form-group">
          <label>DISCOUNT PERCENTAGE (%) *</label>
          <input id="fsDiscount" type="number" required value="30">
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
        <label style="display:flex; align-items:center; gap:8px; margin-top:6px; cursor:pointer; font-size:12px;">
          <input type="checkbox" id="fsActive" checked> Launch flash sale immediately
        </label>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">ACTIVATE FLASH SALE ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#flashSaleForm').onsubmit = e => {
      e.preventDefault();
      const fs = {
        id: Date.now(),
        name: $('#fsName').value,
        discountPercent: Number($('#fsDiscount').value),
        startTime: $('#fsStart').value,
        endTime: $('#fsEnd').value,
        isActive: $('#fsActive').checked,
        itemsSold: 0,
        totalSalesRevenue: 0
      };
      DB.data.flashSales.unshift(fs);
      DB.save();
      closeAllModalsAndDrawers();
      toast(`Flash sale "${fs.name}" launched!`);
      renderAdminFlashSales($('#adminContent'));
    };

    openModal('#modalFlashSaleForm');
  }

  // Deal Modal
  function openDealModal() {
    const prods = DB.getProducts();
    $('#dealFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">ADD <em>LIMITED DEAL</em></h2>
      <form id="dealForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>CHOOSE PRODUCT *</label>
          <select id="dealProdId">
            ${prods.map(p => `<option value="${p.id}">${p.name} (Current: ${money(p.price)})</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>SPECIAL DEAL PRICE (₹) *</label>
          <input id="dealPrice" type="number" required value="4999">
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

    $('#dealForm').onsubmit = e => {
      e.preventDefault();
      const pId = Number($('#dealProdId').value);
      const prod = DB.getProduct(pId);
      const deal = {
        id: Date.now(),
        productId: pId,
        dealPrice: Number($('#dealPrice').value),
        originalPrice: prod ? prod.price : 6999,
        endTime: $('#dealEnd').value,
        status: 'Active',
        stockClaimed: 0
      };
      DB.data.limitedDeals.unshift(deal);
      DB.save();
      closeAllModalsAndDrawers();
      toast('Limited-time deal created.');
      renderAdminFlashSales($('#adminContent'));
    };

    openModal('#modalDealForm');
  }

  // Admin Operator Modal
  function openAdminUserModal() {
    $('#adminUserFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">ADD <em>AUTHORIZED OPERATOR</em></h2>
      <form id="adminUserForm" style="display:flex; flex-direction:column; gap:12px;">
        <div class="form-group">
          <label>OPERATOR FULL NAME *</label>
          <input id="opName" required placeholder="e.g. Ramesh Kumar">
        </div>
        <div class="form-group">
          <label>OFFICIAL EMAIL ADDRESS *</label>
          <input id="opEmail" type="email" required placeholder="curator@dreamdecore.in">
        </div>
        <div class="form-group">
          <label>ASSIGNED ROLE</label>
          <select id="opRole">
            <option value="Store Manager">Store Manager (Catalog & Fulfillment)</option>
            <option value="Support Agent">Support Agent (Orders & Reviews)</option>
            <option value="Super Admin">Super Admin (Unrestricted Access)</option>
          </select>
        </div>
        <div class="form-group">
          <label>TEMPORARY PASSWORD *</label>
          <input id="opPass" type="password" required value="DecoreSecure#2026">
        </div>
        <div style="display:flex; gap:10px; margin-top:14px;">
          <button class="btn btn-red" type="submit">AUTHORIZE OPERATOR ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    $('#adminUserForm').onsubmit = e => {
      e.preventDefault();
      const op = {
        id: Date.now(),
        name: $('#opName').value,
        email: $('#opEmail').value,
        role: $('#opRole').value,
        status: 'Active',
        lastLogin: 'Never'
      };
      DB.data.adminUsersList.push(op);
      DB.logAudit(`Authorized new operator: ${op.name} (${op.role})`);
      DB.save();
      closeAllModalsAndDrawers();
      toast(`Operator ${op.name} authorized with ${op.role} permissions.`);
      renderAdminSecurity($('#adminContent'));
    };

    openModal('#modalAdminUserForm');
  }

  // =========================================================================
  // ACTIONS: CART & WISHLIST
  // =========================================================================
  function addToCart(productId, size = 'M', color = 'Standard', qty = 1, showToast = true) {
    const product = DB.getProduct(productId);
    if (!product) return;

    const existingIndex = State.cart.findIndex(item => item.id === productId && item.size === size);
    if (existingIndex !== -1) {
      State.cart[existingIndex].qty += qty;
    } else {
      State.cart.push({ id: productId, size, color, qty });
    }

    persistState();
    if (showToast) toast(`${product.name} added to cart`);
  }

  function updateCartLineQty(id, size, delta) {
    const idx = State.cart.findIndex(i => i.id === id && i.size === size);
    if (idx !== -1) {
      State.cart[idx].qty += delta;
      if (State.cart[idx].qty <= 0) {
        State.cart.splice(idx, 1);
      }
      persistState();
      renderCartPage();
    }
  }

  function removeCartLine(id, size) {
    State.cart = State.cart.filter(i => !(i.id === id && i.size === size));
    persistState();
    renderCartPage();
    toast('Item removed from cart');
  }

  function toggleWishlist(productId) {
    const p = DB.getProduct(productId);
    if (!p) return;

    if (State.wishlist.includes(productId)) {
      State.wishlist = State.wishlist.filter(id => id !== productId);
      toast(`${p.name} removed from wishlist`);
    } else {
      State.wishlist.push(productId);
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

  function bindImageUploadControl(inputId, fileInputId, previewId, maxDim = 900) {
    const urlInput = $(inputId);
    const fileInput = $(fileInputId);
    const previewImg = $(previewId);
    if (!urlInput || !fileInput || !previewImg) return;

    urlInput.addEventListener('input', e => {
      const val = e.target.value.trim();
      if (val) previewImg.src = val;
    });

    fileInput.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          urlInput.value = dataUrl;
          previewImg.src = dataUrl;
          toast('Image uploaded from computer.');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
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

  // Product Add / Edit Modal
  function openProductFormModal(productId = null) {
    const isEdit = !!productId;
    const prod = isEdit ? DB.getProduct(productId) : {
      name: '',
      category: 'Lighting',
      sku: 'DD-NEW-' + Math.floor(100 + Math.random() * 900),
      price: 5999,
      old: 7999,
      discount: 25,
      stock: 15,
      status: 'Active',
      isFeatured: false,
      tag: 'NEW DROP',
      description: '',
      image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=900&q=85',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Matte Black', 'Racing Red']
    };

    $('#productFormModalContent').innerHTML = `
      <h2 style="font:800 32px var(--display); margin:0 0 20px;">${isEdit ? 'EDIT' : 'ADD NEW'} <em>PRODUCT</em></h2>
      <form id="adminProductForm" style="display:flex; flex-direction:column; gap:16px;">
        <div class="form-grid-2">
          <div class="form-group">
            <label>PRODUCT NAME *</label>
            <input id="pFormName" required value="${prod.name}">
          </div>
          <div class="form-group">
            <label>CATEGORY *</label>
            <select id="pFormCat" required>
              ${DB.getCategories().map(c => `<option value="${c.id}" ${c.id === prod.category ? 'selected' : ''}>${c.name}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>PRICE (₹) *</label>
            <input id="pFormPrice" type="number" required value="${prod.price}">
          </div>
          <div class="form-group">
            <label>ORIGINAL PRICE (₹)</label>
            <input id="pFormOld" type="number" value="${prod.old}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>STOCK QUANTITY *</label>
            <input id="pFormStock" type="number" required value="${prod.stock}">
          </div>
          <div class="form-group">
            <label>SKU IDENTIFIER</label>
            <input id="pFormSku" value="${prod.sku}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>SIZES / DIMENSIONS (COMMA-SEPARATED)</label>
            <input id="pFormSizes" placeholder="e.g. S, M, L, XL or 123cm" value="${(prod.sizes || []).join(', ')}">
          </div>
          <div class="form-group">
            <label>COLORS (COMMA-SEPARATED)</label>
            <input id="pFormColors" placeholder="e.g. Matte Black, Champagne Gold" value="${(prod.colors || []).join(', ')}">
          </div>
        </div>

        <div class="form-group" style="background:rgba(255,255,255,0.03); border:1px solid #2b2b2b; border-radius:6px; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <label style="margin:0;">VARIANT INVENTORY (SIZE + COLOR + QUANTITY)</label>
            <button type="button" id="addVariantRowBtn" class="btn btn-secondary" style="padding:6px 12px; font-size:10px;">+ ADD VARIANT</button>
          </div>
          <div id="pFormVariantsList" style="display:flex; flex-direction:column; gap:8px;"></div>
          <small style="color:#888; font-size:11px; margin-top:6px; display:block;">Example: Row 1 → Size: S, Color: Black, Qty: 15 | Row 2 → Size: M, Color: White, Qty: 13</small>
        </div>

        <div class="form-group">
          <label>PRODUCT IMAGE (URL OR UPLOAD FROM COMPUTER) *</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="pFormImgPreview" src="${prod.image}" alt="Preview" style="width:54px; height:54px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="pFormImg" required placeholder="Paste image URL or upload from computer..." value="${prod.image}" style="flex:1;">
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
              <option value="Active" ${prod.status === 'Active' ? 'selected' : ''}>Active (Visible on public store)</option>
              <option value="Draft" ${prod.status === 'Draft' ? 'selected' : ''}>Draft (Hidden)</option>
            </select>
          </div>
          <div class="form-group">
            <label>FEATURE ON HOMEPAGE?</label>
            <label style="display:flex; align-items:center; gap:8px; margin-top:8px; cursor:pointer;">
              <input type="checkbox" id="pFormFeatured" ${prod.isFeatured ? 'checked' : ''}> Feature in Atelier Signatures
            </label>
          </div>
        </div>

        <div style="display:flex; gap:10px; margin-top:15px;">
          <button class="btn btn-red" type="submit">${isEdit ? 'SAVE PRODUCT CHANGES' : 'CREATE PRODUCT'} ↗</button>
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
    const addVariantRow = (v = { size: '', color: '', stock: 0 }) => {
      const row = document.createElement('div');
      row.className = 'variant-row';
      row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 90px 36px; gap:8px; align-items:center;';
      row.innerHTML = `
        <input type="text" class="v-size" placeholder="Size (e.g. S, XL, 123cm)" value="${v.size || ''}">
        <input type="text" class="v-color" placeholder="Color (e.g. Black)" value="${v.color || ''}">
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
    $('#addVariantRowBtn').addEventListener('click', () => addVariantRow({ size: '', color: '', stock: 0 }));
    bindImageUploadControl('#pFormImg', '#pFormImgFile', '#pFormImgPreview', 900);

    $('#adminProductForm').onsubmit = e => {
      e.preventDefault();
      const variantRows = $$('.variant-row', variantsListEl)
        .map(r => ({
          size: $('.v-size', r).value.trim(),
          color: $('.v-color', r).value.trim(),
          stock: Math.max(0, Number($('.v-stock', r).value || 0))
        }))
        .filter(v => v.size || v.color);

      const parsedSizes = $('#pFormSizes').value.split(',').map(s => s.trim()).filter(Boolean);
      const parsedColors = $('#pFormColors').value.split(',').map(c => c.trim()).filter(Boolean);
      const mergedSizes = variantRows.length
        ? [...new Set([...variantRows.map(v => v.size).filter(Boolean), ...parsedSizes])]
        : parsedSizes;
      const mergedColors = variantRows.length
        ? [...new Set([...variantRows.map(v => v.color).filter(Boolean), ...parsedColors])]
        : parsedColors;
      const totalStock = variantRows.length
        ? variantRows.reduce((sum, v) => sum + v.stock, 0)
        : Number($('#pFormStock').value);

      const updated = {
        id: isEdit ? prod.id : undefined,
        name: $('#pFormName').value,
        category: $('#pFormCat').value,
        price: Number($('#pFormPrice').value),
        old: Number($('#pFormOld').value) || Number($('#pFormPrice').value) * 1.25,
        discount: Math.round((1 - Number($('#pFormPrice').value) / (Number($('#pFormOld').value) || Number($('#pFormPrice').value))) * 100),
        stock: totalStock,
        sku: $('#pFormSku').value,
        image: $('#pFormImg').value,
        description: $('#pFormDesc').value,
        status: $('#pFormStatus').value,
        isFeatured: $('#pFormFeatured').checked,
        variants: variantRows,
        sizes: mergedSizes.length ? mergedSizes : ['Standard'],
        colors: mergedColors.length ? mergedColors : ['Default'],
        rating: prod.rating || 4.8,
        ratingCount: prod.ratingCount || 10
      };

      DB.saveProduct(updated);
      closeAllModalsAndDrawers();
      toast(isEdit ? 'Product updated.' : 'Product created.');
      renderAdminProducts($('#adminContent'));
    };

    openModal('#modalProductForm');
  }

  // Category Add / Edit Modal
  function openCategoryFormModal(catId = null) {
    const isEdit = !!catId;
    const cat = isEdit ? DB.getCategories().find(c => c.id === catId) : {
      name: '',
      icon: '🛡',
      image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=600&q=80',
      description: '',
      subcategories: ['Standard']
    };

    $('#categoryFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'EDIT' : 'ADD'} <em>CATEGORY</em></h2>
      <form id="adminCatForm" style="display:flex; flex-direction:column; gap:14px;">
        <div class="form-group">
          <label>CATEGORY NAME *</label>
          <input id="catName" required value="${cat.name}" placeholder="e.g. Armor & Protectors">
        </div>
        <div class="form-group">
          <label>ICON SYMBOL</label>
          <input id="catIcon" value="${cat.icon}" placeholder="e.g. 🛡 or ◒">
        </div>
        <div class="form-group">
          <label>BANNER IMAGE (URL OR UPLOAD FROM COMPUTER)</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="catImgPreview" src="${cat.image}" alt="Preview" style="width:48px; height:48px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="catImg" placeholder="Paste image URL or upload from computer..." value="${cat.image}" style="flex:1;">
            <label for="catImgFile" class="btn btn-secondary" style="padding:10px 14px; font-size:10px; white-space:nowrap; cursor:pointer; margin:0;">UPLOAD IMAGE</label>
            <input type="file" id="catImgFile" accept="image/*" style="display:none;">
          </div>
        </div>
        <div class="form-group">
          <label>DESCRIPTION</label>
          <textarea id="catDesc" rows="2" placeholder="Brief overview of gear in this category...">${cat.description || ''}</textarea>
        </div>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn-red" type="submit">${isEdit ? 'SAVE CHANGES' : 'CREATE CATEGORY'} ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    bindImageUploadControl('#catImg', '#catImgFile', '#catImgPreview', 700);

    $('#adminCatForm').onsubmit = e => {
      e.preventDefault();
      const updated = {
        id: isEdit ? cat.id : $('#catName').value.replace(/\s+/g, ''),
        name: $('#catName').value,
        icon: $('#catIcon').value,
        image: $('#catImg').value,
        description: $('#catDesc').value,
        slug: $('#catName').value.toLowerCase().replace(/\s+/g, '-'),
        subcategories: cat.subcategories || ['General Spec'],
        status: 'Active'
      };
      DB.saveCategory(updated);
      closeAllModalsAndDrawers();
      toast(isEdit ? 'Category updated.' : 'Category added.');
      renderAdminCategories($('#adminContent'));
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

    $('#adminCouponForm').onsubmit = e => {
      e.preventDefault();
      const cp = {
        code: $('#cpCode').value.toUpperCase(),
        type: $('#cpType').value,
        value: Number($('#cpVal').value),
        minOrder: Number($('#cpMin').value),
        maxDiscount: Number($('#cpMax').value),
        expiryDate: $('#cpExp').value,
        usageLimit: 250,
        isActive: true
      };
      DB.saveCoupon(cp);
      closeAllModalsAndDrawers();
      toast(`Coupon ${cp.code} created.`);
      renderAdminCoupons($('#adminContent'));
    };

    openModal('#modalCouponForm');
  }

  // Banner Add / Edit Modal
  function openBannerFormModal(bId = null) {
    const isEdit = !!bId;
    const b = isEdit ? DB.getBanners().find(x => x.id === bId) : {
      title: '',
      subtitle: '',
      desktopImage: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=2000&q=90',
      mobileImage: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=90',
      ctaText: 'EXPLORE NOW ↗',
      ctaUrl: '#/shop',
      order: 3,
      isActive: true
    };

    $('#bannerFormModalContent').innerHTML = `
      <h2 style="font:800 28px var(--display); margin:0 0 16px;">${isEdit ? 'EDIT' : 'NEW PROMO'} <em>BANNER</em></h2>
      <form id="adminBannerForm" style="display:flex; flex-direction:column; gap:14px;">
        <div class="form-group">
          <label>BANNER HEADLINE *</label>
          <input id="bnTitle" required value="${b.title}" placeholder="e.g. MONSOON EXPEDITION GEAR">
        </div>
        <div class="form-group">
          <label>SUBTITLE</label>
          <input id="bnSub" value="${b.subtitle}" placeholder="e.g. Hand-finished smoked walnut & brushed brass">
        </div>
        <div class="form-group">
          <label>DESKTOP IMAGE (URL OR UPLOAD FROM COMPUTER) *</label>
          <div style="display:flex; gap:10px; align-items:center;">
            <img id="bnImgPreview" src="${b.desktopImage}" alt="Preview" style="width:64px; height:44px; object-fit:cover; border-radius:6px; border:1px solid #333; flex-shrink:0; background:#111;">
            <input id="bnImg" required placeholder="Paste image URL or upload from computer..." value="${b.desktopImage}" style="flex:1;">
            <label for="bnImgFile" class="btn btn-secondary" style="padding:10px 14px; font-size:10px; white-space:nowrap; cursor:pointer; margin:0;">UPLOAD IMAGE</label>
            <input type="file" id="bnImgFile" accept="image/*" style="display:none;">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>BUTTON TEXT</label>
            <input id="bnCta" value="${b.ctaText}">
          </div>
          <div class="form-group">
            <label>DESTINATION URL</label>
            <input id="bnUrl" value="${b.ctaUrl}">
          </div>
        </div>
        <div style="display:flex; gap:10px; margin-top:10px;">
          <button class="btn btn-red" type="submit">SAVE BANNER ↗</button>
          <button class="btn btn-secondary" type="button" data-close>CANCEL</button>
        </div>
      </form>
    `;

    bindImageUploadControl('#bnImg', '#bnImgFile', '#bnImgPreview', 1400);

    $('#adminBannerForm').onsubmit = e => {
      e.preventDefault();
      const updated = {
        id: isEdit ? b.id : Date.now(),
        title: $('#bnTitle').value,
        subtitle: $('#bnSub').value,
        desktopImage: $('#bnImg').value,
        mobileImage: $('#bnImg').value,
        ctaText: $('#bnCta').value,
        ctaUrl: $('#bnUrl').value,
        order: b.order || 1,
        isActive: true
      };

      if (isEdit) {
        const idx = DB.data.banners.findIndex(x => x.id === b.id);
        if (idx !== -1) DB.data.banners[idx] = updated;
      } else {
        DB.data.banners.push(updated);
      }

      DB.save();
      closeAllModalsAndDrawers();
      toast(isEdit ? 'Banner updated.' : 'Banner added to rotation.');
      renderAdminBanners($('#adminContent'));
    };

    openModal('#modalBannerForm');
  }

  // Admin Order Inspection & Status Updater Modal
  function openAdminOrderModal(orderId) {
    const order = DB.getOrder(orderId);
    if (!order) return;

    $('#orderDetailsModalContent').innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:16px; margin-bottom:20px;">
        <div>
          <span class="status-pill status-${order.orderStatus.toLowerCase()}">${order.orderStatus.toUpperCase()}</span>
          <h2 style="font:800 32px var(--display); margin:6px 0 0;">ORDER #${order.id}</h2>
          <small style="color:#888;">Placed on ${order.orderDate}</small>
        </div>
        <button class="btn btn-secondary" data-print-invoice="${order.id}">PRINT TAX INVOICE 🖨</button>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; font-size:12px; margin-bottom:25px;">
        <div style="background:#191919; border:1px solid #333; padding:18px;">
          <h4 style="font:800 16px var(--display); margin:0 0 10px;">CUSTOMER & SHIPPING</h4>
          <b>${order.customer.name}</b><br>
          <span>Email: ${order.customer.email}</span><br>
          <span>Phone: ${order.customer.phone}</span><br>
          <p style="color:#aaa; margin:8px 0 0;">${order.customer.address}</p>
        </div>

        <div style="background:#191919; border:1px solid #333; padding:18px;">
          <h4 style="font:800 16px var(--display); margin:0 0 10px;">PAYMENT & LOGISTICS</h4>
          <span>Payment Mode: <strong>${order.paymentMethod}</strong></span><br>
          <span>Payment Status: <strong class="status-pill status-${order.paymentStatus.includes('Paid') ? 'paid' : 'pending'}">${order.paymentStatus}</strong></span><br>
          <span>Carrier: <strong>${order.tracking ? order.tracking.courier : 'BlueDart'}</strong></span><br>
          <span>AWB: <strong>${order.tracking ? order.tracking.awb : '-'}</strong></span>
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
                <td><b>${i.name}</b></td>
                <td>${i.size}</td>
                <td>${money(i.price)}</td>
                <td>${i.qty}</td>
                <td><b>${money(i.price * i.qty)}</b></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="background:#141414; border:1px solid var(--line); padding:20px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:6px;">UPDATE FULFILLMENT STATUS</label>
          <select id="updateStatusSelect" style="background:#222; border:1px solid #444; color:#fff; padding:8px 14px; font-weight:700;">
            <option value="Pending" ${order.orderStatus === 'Pending' ? 'selected' : ''}>Pending Verification</option>
            <option value="Confirmed" ${order.orderStatus === 'Confirmed' ? 'selected' : ''}>Confirmed & Packing</option>
            <option value="Processing" ${order.orderStatus === 'Processing' ? 'selected' : ''}>Processing</option>
            <option value="Shipped" ${order.orderStatus === 'Shipped' ? 'selected' : ''}>Shipped / In Transit</option>
            <option value="Delivered" ${order.orderStatus === 'Delivered' ? 'selected' : ''}>Delivered</option>
            <option value="Cancelled" ${order.orderStatus === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </div>
        <button class="btn btn-red" id="saveOrderStatusBtn">SAVE STATUS ↗</button>
      </div>
    `;

    $('#saveOrderStatusBtn').onclick = () => {
      const newStatus = $('#updateStatusSelect').value;
      DB.updateOrderStatus(order.id, newStatus);
      closeAllModalsAndDrawers();
      toast(`Order #${order.id} status updated to ${newStatus}.`);
      if (State.activeAdminPage === 'orders') renderAdminOrders($('#adminContent'));
    };

    openModal('#modalOrderDetails');
  }

  // Customer Details Modal
  function openCustomerDetailsModal(customerId) {
    const c = DB.getCustomers().find(cust => cust.id === customerId);
    if (!c) return;

    $('#customerDetailsModalContent').innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; border-bottom:1px solid #282828; padding-bottom:16px; margin-bottom:20px;">
        <div>
          <span class="status-pill status-active">${c.tag}</span>
          <h2 style="font:800 32px var(--display); margin:6px 0 0;">${c.name.toUpperCase()}</h2>
          <small style="color:#888;">${c.city}, ${c.state} • ${c.phone}</small>
        </div>
        <div style="text-align:right;">
          <b style="font-size:24px; color:#fff; display:block;">${money(c.totalSpent)}</b>
          <small style="color:#888;">Lifetime Spend</small>
        </div>
      </div>

      <div class="stat-cards-grid" style="grid-template-columns:repeat(3, 1fr); margin-bottom:20px;">
        <div class="stat-card">
          <span class="stat-label">TOTAL ORDERS</span>
          <span class="stat-value">${c.ordersCount}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">AVERAGE BASKET</span>
          <span class="stat-value">${money(Math.round(c.totalSpent / c.ordersCount))}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">REPEAT CLIENT</span>
          <span class="stat-value" style="color:#22c55e;">${c.isRepeat ? 'YES' : 'FIRST ORDER'}</span>
        </div>
      </div>

      <h4 style="font:800 18px var(--display); margin:0 0 10px;">ORDER HISTORY</h4>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>ORDER ID</th><th>DATE</th><th>TOTAL</th><th>STATUS</th></tr>
          </thead>
          <tbody>
            ${DB.getOrders().filter(o => o.customer.name === c.name || o.customer.id === c.id).map(o => `
              <tr>
                <td><strong>#${o.id}</strong></td>
                <td>${o.orderDate}</td>
                <td><b>${money(o.total)}</b></td>
                <td><span class="status-pill status-${o.orderStatus.toLowerCase()}">${o.orderStatus}</span></td>
              </tr>
            `).join('') || '<tr><td colspan="4" style="text-align:center; color:#888;">No recent archived orders</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    openModal('#modalCustomerDetails');
  }

  // Tax Invoice Generation & Modal
  function openInvoiceModal(orderId) {
    const order = DB.getOrder(orderId);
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
  function exportOrdersToCSV() {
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
    updateHeaderCounts();
    setupEventListeners();
    handleRoute();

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
