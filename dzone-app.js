// D-ZONE Parent Website Interactive Controller
(function () {
  'use strict';

  const BESTSELLERS = [
    {
      id: 'dz-1',
      brand: 'DREAM MOTO',
      storeUrl: './dream-moto-store/#/product/1',
      name: 'Motor cycle helmet holder',
      price: 1249,
      oldPrice: 1599,
      discount: 20,
      image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-2',
      brand: 'DREAMS DECORE',
      storeUrl: './dream-decore/#/product/109',
      name: 'Utilities organizer',
      price: 1249,
      oldPrice: 1599,
      discount: 20,
      image: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-3',
      brand: 'DREAM MOTO',
      storeUrl: './dream-moto-store/#/product/2',
      name: 'Leather Jacket',
      price: 1249,
      oldPrice: 1599,
      discount: 20,
      image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-4',
      brand: 'DREAMS DECORE',
      storeUrl: './dream-decore/#/product/107',
      name: 'Flower pot',
      price: 1249,
      oldPrice: 1599,
      discount: 20,
      image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-5',
      brand: 'DREAM MOTO',
      storeUrl: './dream-moto-store/#/product/1',
      name: 'Apex Street Full-Face Helmet',
      price: 7999,
      oldPrice: 9999,
      discount: 20,
      image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-6',
      brand: 'DREAMS DECORE',
      storeUrl: './dream-decore/#/product/101',
      name: 'Veloce Architectural Arc Lamp',
      price: 12499,
      oldPrice: 15999,
      discount: 22,
      image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-7',
      brand: 'DREAM MOTO',
      storeUrl: './dream-moto-store/#/product/3',
      name: 'Torque Carbon Knuckle Gloves',
      price: 2499,
      oldPrice: 3199,
      discount: 22,
      image: 'https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=800&q=85'
    },
    {
      id: 'dz-8',
      brand: 'DREAMS DECORE',
      storeUrl: './dream-decore/#/product/103',
      name: 'Pit-Lane Helmet & Gear Rack',
      price: 6999,
      oldPrice: 8999,
      discount: 22,
      image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=85'
    }
  ];

  const TESTIMONIALS = [
    {
      quote: '"Great product quality with thoughtful design. D-Zone offers practical solutions that make everyday life easier. Truly impressed!"',
      name: 'Rahul .M - Customer',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80'
    },
    {
      quote: '"Excellent quality and attention to detail. The product is well-designed, durable, and offers great value for money."',
      name: 'Arjun Sai - Business Partner',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80'
    },
    {
      quote: '"Working with D-Zone has been a great experience. Their commitment to quality, reliability, and customer satisfaction stands out."',
      name: 'Priya Roy - Customer',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'
    },
    {
      quote: '"Dream Plastics molded organizers and Dream Moto gear under one parent house saves our retail stores huge procurement overhead."',
      name: 'Karan Mehta - Distributor',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
    }
  ];

  let showAllProducts = false;
  let testimonialOffset = 0;
  let wishlist = JSON.parse(localStorage.getItem('dzone_wishlist_v1') || '[]');
  let cart = JSON.parse(localStorage.getItem('dzone_cart_v1') || '[]');

  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  function toast(msg) {
    const t = $('#dzToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  function saveState() {
    localStorage.setItem('dzone_wishlist_v1', JSON.stringify(wishlist));
    localStorage.setItem('dzone_cart_v1', JSON.stringify(cart));
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    if ($('#dzCartCount')) $('#dzCartCount').textContent = count;
    if ($('#dzDrawerCount')) $('#dzDrawerCount').textContent = count;
    if ($('#dzCartTrigger')) $('#dzCartTrigger').classList.toggle('visible', count > 0);
  }

  function renderProducts() {
    const grid = $('#dzBestsellersGrid');
    if (!grid) return;

    const list = showAllProducts ? BESTSELLERS : BESTSELLERS.slice(0, 4);
    grid.innerHTML = list.map(p => {
      const saved = wishlist.includes(p.id);
      return `
        <article class="dz-product-card">
          <div class="dz-prod-media">
            <a href="${p.storeUrl}">
              <img src="${p.image}" alt="${p.name}" loading="lazy">
            </a>
            <button type="button" class="dz-wish-btn ${saved ? 'saved' : ''}" data-dz-wish="${p.id}" aria-label="Save ${p.name} to wishlist">
              ${saved ? '♥' : '♡'}
            </button>
          </div>
          <div class="dz-prod-body">
            <span class="dz-prod-brand">${p.brand}</span>
            <h3 class="dz-prod-title"><a href="${p.storeUrl}">${p.name}</a></h3>
            <div class="dz-prod-price-row">
              <span class="dz-price">${money(p.price)}</span>
              <span class="dz-old-price">${money(p.oldPrice)}</span>
              <span class="dz-discount-pill">${p.discount}% OFF</span>
            </div>
            <button type="button" class="dz-add-cart-btn" data-dz-add="${p.id}">Add to Cart</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderTestimonials() {
    const grid = $('#dzTestimonialsGrid');
    if (!grid) return;

    const items = [];
    for (let i = 0; i < 3; i++) {
      items.push(TESTIMONIALS[(testimonialOffset + i) % TESTIMONIALS.length]);
    }

    grid.innerHTML = items.map(t => `
      <article class="dz-voice-card">
        <div>
          <div class="dz-stars">★★★★★</div>
          <p class="dz-voice-quote">${t.quote}</p>
        </div>
        <div class="dz-voice-author">
          <img src="${t.avatar}" alt="${t.name}">
          <span>${t.name}</span>
        </div>
      </article>
    `).join('');
  }

  function renderCartDrawer() {
    const body = $('#dzCartItems');
    const foot = $('#dzCartFoot');
    if (!body || !foot) return;

    if (!cart.length) {
      body.innerHTML = `<div style="text-align:center; padding:60px 10px; color:#888;">Your D-Zone bag is empty.<br>Add bestsellers or explore Dream Moto &amp; Decore Dreams.</div>`;
      foot.innerHTML = `<a href="#featured" class="dz-btn-primary" style="width:100%; justify-content:center;" data-dz-close>Browse Bestsellers ↗</a>`;
      return;
    }

    let total = 0;
    body.innerHTML = cart.map(line => {
      const p = BESTSELLERS.find(item => item.id === line.id);
      if (!p) return '';
      total += p.price * line.qty;
      return `
        <div class="dz-cart-item">
          <img src="${p.image}" alt="${p.name}">
          <div>
            <small style="color:#ff5b64; font-size:9px; font-weight:700;">${p.brand}</small>
            <div style="font-size:13px; font-weight:600; margin-top:2px;">${p.name}</div>
            <div style="font-size:12px; color:#aaa; margin-top:2px;">${money(p.price)}</div>
            <div class="dz-qty-bar">
              <button type="button" data-dz-qty="-1" data-id="${p.id}">−</button>
              <span style="font-size:12px; min-width:18px; text-align:center;">${line.qty}</span>
              <button type="button" data-dz-qty="1" data-id="${p.id}">+</button>
            </div>
          </div>
          <button type="button" class="dz-close-btn" data-dz-remove="${p.id}" style="font-size:14px; color:#888;" title="Remove">✕</button>
        </div>
      `;
    }).join('');

    foot.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-weight:800; font-size:16px; margin-bottom:14px;">
        <span>Subtotal</span>
        <span>${money(total)}</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <a href="./dream-moto-store/#/checkout" class="dz-btn-primary" style="justify-content:center;">Moto Checkout ↗</a>
        <a href="./dream-decore/#/checkout" class="dz-btn-ghost" style="justify-content:center;">Decore Checkout ↗</a>
      </div>
    `;
  }

  function closeAllOverlays() {
    $('#dzOverlay').classList.remove('show');
    $('#dzCartDrawer').classList.remove('open');
    $('#dzModal').classList.remove('show');
  }

  function openModal(html) {
    $('#dzModalBody').innerHTML = html;
    $('#dzOverlay').classList.add('show');
    $('#dzModal').classList.add('show');
  }

  function openEnquiryModal(subjectTitle = 'Business & B2B Enquiry') {
    openModal(`
      <div style="padding-top:6px;">
        <small style="color:#ff4d57; font-size:10px; font-weight:800; letter-spacing:1.5px;">D-ZONE CONCIERGE &amp; B2B</small>
        <h2 style="margin:6px 0 8px; font-size:24px;">${subjectTitle}</h2>
        <p style="color:#aaa; font-size:12.5px; margin:0 0 18px;">Reach our central team for retail distribution, Dream Plastics OEM manufacturing, bulk orders, or customer support.</p>
        <form id="dzEnquiryForm">
          <div class="dz-form-field">
            <label>DIVISION / TOPIC</label>
            <select id="dzEnqTopic">
              <option>Distribution &amp; Retail Partnership</option>
              <option>Dream Plastics OEM / Bulk Manufacturing</option>
              <option>Dream Moto Accessories</option>
              <option>Decore Dreams Lifestyle Products</option>
              <option>General Customer Support</option>
            </select>
          </div>
          <div class="dz-form-field">
            <label>YOUR NAME *</label>
            <input required placeholder="e.g. Rahul Sharma">
          </div>
          <div class="dz-form-field">
            <label>WORK EMAIL / PHONE *</label>
            <input required placeholder="name@company.com or +91 98xxx xxxxx">
          </div>
          <div class="dz-form-field">
            <label>MESSAGE *</label>
            <textarea rows="3" required placeholder="Share order quantity, city, or requirement details..."></textarea>
          </div>
          <button type="submit" class="dz-btn-primary" style="width:100%; justify-content:center; border:0;">Submit Request ↗</button>
        </form>
      </div>
    `);

    $('#dzEnquiryForm').onsubmit = e => {
      e.preventDefault();
      closeAllOverlays();
      toast('Enquiry submitted! Our D-Zone B2B & Concierge team will contact you within 24 hours.');
    };
  }

  function openStoryModal() {
    openModal(`
      <div>
        <small style="color:#ff4d57; font-size:10px; font-weight:800; letter-spacing:1.5px;">THE D-ZONE STORY</small>
        <h2 style="margin:6px 0 12px; font-size:24px;">Everyday Products for a Better Lifestyle</h2>
        <img src="assets/manufacturing-dream-plastics.png" alt="Dream Plastics Manufacturing" style="width:100%; height:200px; object-fit:cover; border-radius:8px; margin-bottom:14px;">
        <p style="color:#ccc; font-size:13px; line-height:1.65; margin:0 0 14px;">
          Founded as a multi-category Indian consumer brand, <strong>D-Zone</strong> unites in-house precision polymer engineering at <strong>Dream Plastics</strong> with two dedicated direct-to-consumer brands: <strong>Dream Moto</strong> and <strong>Decore Dreams</strong>.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <a href="./dream-moto-store/" class="dz-btn-primary">Explore Dream Moto ↗</a>
          <a href="./dream-decore/" class="dz-btn-ghost">Explore Decore Dreams ↗</a>
        </div>
      </div>
    `);
  }

  function openInfoModal(type) {
    const content = type === 'warranty'
      ? {
          title: 'D-Zone Product Warranty',
          body: 'All D-Zone, Dream Moto, and Decore Dreams products manufactured via Dream Plastics carry a 12-month standard manufacturing defect warranty across India.'
        }
      : {
          title: 'Product Care Guide',
          body: 'Clean polymer organizers and ABS motorcycle holders with a damp microfiber cloth and mild neutral soap. Avoid abrasive solvents on ceramic glazes and helmet visors.'
        };
    openModal(`
      <div>
        <small style="color:#ff4d57; font-size:10px; font-weight:800; letter-spacing:1.5px;">D-ZONE SUPPORT</small>
        <h2 style="margin:6px 0 12px; font-size:22px;">${content.title}</h2>
        <p style="color:#ccc; font-size:13px; line-height:1.7; margin:0 0 18px;">${content.body}</p>
        <button type="button" class="dz-btn-primary" data-dz-close style="border:0;">Got It</button>
      </div>
    `);
  }

  function init() {
    saveState();
    renderProducts();
    renderTestimonials();

    // Global delegated clicks
    document.addEventListener('click', e => {
      if (e.target.id === 'dzOverlay' || e.target.closest('[data-dz-close]')) {
        closeAllOverlays();
        return;
      }

      const wishBtn = e.target.closest('[data-dz-wish]');
      if (wishBtn) {
        const id = wishBtn.getAttribute('data-dz-wish');
        if (wishlist.includes(id)) {
          wishlist = wishlist.filter(x => x !== id);
          toast('Removed from D-Zone Wishlist.');
        } else {
          wishlist.push(id);
          toast('Saved to D-Zone Wishlist ♥');
        }
        saveState();
        renderProducts();
        return;
      }

      const addBtn = e.target.closest('[data-dz-add]');
      if (addBtn) {
        const id = addBtn.getAttribute('data-dz-add');
        const existing = cart.find(c => c.id === id);
        if (existing) existing.qty += 1;
        else cart.push({ id, qty: 1 });
        saveState();
        const prod = BESTSELLERS.find(p => p.id === id);
        toast(`Added "${prod ? prod.name : 'Item'}" to D-Zone Cart`);
        return;
      }

      const qtyBtn = e.target.closest('[data-dz-qty]');
      if (qtyBtn) {
        const id = qtyBtn.getAttribute('data-id');
        const delta = Number(qtyBtn.getAttribute('data-dz-qty'));
        const line = cart.find(c => c.id === id);
        if (line) {
          line.qty += delta;
          if (line.qty <= 0) cart = cart.filter(c => c.id !== id);
          saveState();
          renderCartDrawer();
        }
        return;
      }

      const remBtn = e.target.closest('[data-dz-remove]');
      if (remBtn) {
        const id = remBtn.getAttribute('data-dz-remove');
        cart = cart.filter(c => c.id !== id);
        saveState();
        renderCartDrawer();
        return;
      }

      const enqTrigger = e.target.closest('[data-open-enquiry]');
      if (enqTrigger) {
        e.preventDefault();
        openEnquiryModal(enqTrigger.getAttribute('data-open-enquiry'));
        return;
      }

      const infoTrigger = e.target.closest('[data-open-info]');
      if (infoTrigger) {
        e.preventDefault();
        openInfoModal(infoTrigger.getAttribute('data-open-info'));
        return;
      }
    });

    $('#dzCartTrigger').onclick = () => {
      renderCartDrawer();
      $('#dzOverlay').classList.add('show');
      $('#dzCartDrawer').classList.add('open');
    };

    $('#dzViewAllProductsBtn').onclick = () => {
      showAllProducts = !showAllProducts;
      $('#dzViewAllText').textContent = showAllProducts ? 'Show Top 4' : 'View All Products';
      renderProducts();
    };

    $('#storeCardAll').onclick = () => {
      showAllProducts = true;
      $('#dzViewAllText').textContent = 'Show Top 4';
      renderProducts();
    };

    $('#watchStoryBtn').onclick = openStoryModal;
    $('#openAboutStoryBtn').onclick = openStoryModal;

    $('#revPrevBtn').onclick = () => {
      testimonialOffset = (testimonialOffset - 1 + TESTIMONIALS.length) % TESTIMONIALS.length;
      renderTestimonials();
    };
    $('#revNextBtn').onclick = () => {
      testimonialOffset = (testimonialOffset + 1) % TESTIMONIALS.length;
      renderTestimonials();
    };

    $('#dzMobileToggle').onclick = () => {
      $('#dzNav').classList.toggle('open');
    };

    $('#dzNewsletterForm').onsubmit = e => {
      e.preventDefault();
      toast('Subscribed to D-Zone launches & offers!');
      $('#dzNewsletterForm').reset();
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
