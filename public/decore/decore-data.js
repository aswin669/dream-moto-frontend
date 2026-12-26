// Dream Decore Centralized State and Mock Database
// Persists in localStorage under 'dream_decore_db_v1' with complete seed fallback

// Wrapped so the file can load again in the same tab (leaving a store and coming back).
(function () {
'use strict';

const DEFAULT_DECORE_DB = {
  settings: {
    storeName: "Dream Decore",
    parentBrand: "Dzone",
    tagline: "Architectural Living & Studio Decor — Curated by Dzone",
    supportEmail: "concierge@dreamdecore.in",
    supportPhone: "+91 98450 67890",
    currency: "INR",
    currencySymbol: "₹",
    freeShippingThreshold: 2499,
    standardShippingFee: 199,
    expressShippingFee: 499,
    taxPercentage: 18,
    gstin: "29AADCD9876M1Z2",
    address: "Dzone Design Studio & Dream Decore Gallery, Indiranagar 100ft Rd, Bangalore - 560038",
    gateways: {
      razorpay: true,
      upi: true,
      cod: true,
      stripe: false
    },
    notifications: {
      orderEmail: true,
      orderSms: true,
      lowStockAlert: true,
      lowStockLimit: 4
    },
    socialLinks: {
      instagram: "https://www.instagram.com/",
      youtube: "https://youtube.com/",
      twitter: "https://twitter.com/",
      facebook: "https://facebook.com/"
    }
  },

  currentUser: {
    id: 201,
    name: "Meera Nair",
    email: "meera.interiors@gmail.com",
    phone: "+91 98801 44556",
    role: "customer",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80",
    joinedDate: "2026-01-18"
  },

  adminUser: null,

  adminRoles: [
    { id: 1, name: "Super Admin", usersCount: 2, description: "Full access to Dream Decore catalog, studio orders, analytics, and Dzone settings", permissions: ["all"] },
    { id: 2, name: "Studio Curator", usersCount: 2, description: "Product catalog, bespoke finishes, stock, and promotional campaigns", permissions: ["catalog", "orders", "marketing"] },
    { id: 3, name: "Client Concierge", usersCount: 3, description: "White-glove delivery tracking, client support, and review moderation", permissions: ["orders_read", "customers_read", "reviews_moderate"] }
  ],

  adminUsersList: [
    { id: 1, name: "Ananya Deshmukh", email: "studio@dreamdecore.in", role: "Super Admin", status: "Active", lastLogin: "Just now" },
    { id: 2, name: "Raghav Menon", email: "raghav.curator@dreamdecore.in", role: "Studio Curator", status: "Active", lastLogin: "1 hour ago" },
    { id: 3, name: "Tara Kapoor", email: "tara.care@dreamdecore.in", role: "Client Concierge", status: "Active", lastLogin: "Yesterday" }
  ],

  addresses: [
    {
      id: 1,
      userId: 201,
      name: "Meera Nair",
      phone: "+91 98801 44556",
      line1: "Villa 14, Palm Meadows Phase 2",
      line2: "Whitefield Main Road",
      city: "Bangalore",
      state: "Karnataka",
      pincode: "560066",
      type: "Home",
      isDefault: true
    },
    {
      id: 2,
      userId: 201,
      name: "Meera Nair — Design Studio",
      phone: "+91 98801 44556",
      line1: "Suite 301, Sovereign Loft, Lavelle Road",
      line2: "Shanthala Nagar",
      city: "Bangalore",
      state: "Karnataka",
      pincode: "560001",
      type: "Office",
      isDefault: false
    }
  ],

  categories: [],

  products: [],

  customers: [
    { id: 201, name: "Meera Nair", email: "meera.interiors@gmail.com", phone: "+91 98801 44556", city: "Bangalore", state: "Karnataka", ordersCount: 3, totalSpent: 44497, status: "Active", tag: "Trade VIP", isRepeat: true, lastOrderDate: "2026-12-06" },
    { id: 202, name: "Devansh Malhotra", email: "devansh.arch@studio.in", phone: "+91 98112 77889", city: "New Delhi", state: "Delhi NCR", ordersCount: 2, totalSpent: 34498, status: "Active", tag: "Repeat", isRepeat: true, lastOrderDate: "2026-12-03" },
    { id: 203, name: "Ishita Chatterjee", email: "ishita.c@outlook.com", phone: "+91 98300 55412", city: "Kolkata", state: "West Bengal", ordersCount: 1, totalSpent: 12499, status: "Active", tag: "New", isRepeat: false, lastOrderDate: "2026-11-28" },
    { id: 204, name: "Karanvir Gill", email: "karan.loft@gmail.com", phone: "+91 98155 22019", city: "Chandigarh", state: "Punjab", ordersCount: 4, totalSpent: 61200, status: "Active", tag: "Architect", isRepeat: true, lastOrderDate: "2026-11-21" }
  ],

  orders: [
    {
      id: "DD-40121",
      orderDate: "2026-12-06 15:40",
      customer: {
        id: 201,
        name: "Meera Nair",
        email: "meera.interiors@gmail.com",
        phone: "+91 98801 44556",
        address: "Villa 14, Palm Meadows Phase 2, Whitefield, Bangalore - 560066"
      },
      items: [
        { id: 101, name: "Veloce Architectural Arc Floor Lamp", size: "Standard 195cm", color: "Matte Black / Brass", price: 12499, qty: 1, image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85" },
        { id: 107, name: "Kuro Matte Basalt Ceramic Vase Trio", size: "3-Piece Trio", color: "Basalt Black", price: 3299, qty: 1, image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85" }
      ],
      subtotal: 15798,
      discount: 1500,
      couponCode: "DECORE15",
      shipping: 0,
      total: 14298,
      paymentMethod: "UPI / QR",
      paymentStatus: "Paid",
      orderStatus: "Processing",
      tracking: {
        courier: "Dzone White-Glove Express",
        awb: "DZN-40121-BLR",
        currentStage: 3,
        stages: [
          { name: "Order Placed", time: "06 Dec, 03:40 PM", done: true, desc: "Order verified by Dream Decore Concierge." },
          { name: "Quality Inspection & Crating", time: "06 Dec, 07:10 PM", done: true, desc: "Foam-crated at Bangalore Studio Hub." },
          { name: "In Transit", time: "07 Dec, 09:00 AM", done: true, desc: "Dispatched via White-Glove Van." },
          { name: "Out for Delivery", time: "Expected Tomorrow", done: false, desc: "Scheduled placement window." },
          { name: "Delivered", time: "Expected Tomorrow", done: false, desc: "Delivered & unboxed." }
        ]
      }
    },
    {
      id: "DD-40098",
      orderDate: "2026-12-03 11:20",
      customer: {
        id: 202,
        name: "Devansh Malhotra",
        email: "devansh.arch@studio.in",
        phone: "+91 98112 77889",
        address: "C-44, Defence Colony, New Delhi - 110024"
      },
      items: [
        { id: 103, name: "Pit-Lane Steel Helmet & Gear Display Rack", size: "Double Bay", color: "Textured Black / Oak", price: 6999, qty: 1, image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85" }
      ],
      subtotal: 6999,
      discount: 500,
      couponCode: "DZONE500",
      shipping: 0,
      total: 6499,
      paymentMethod: "Credit Card",
      paymentStatus: "Paid",
      orderStatus: "Delivered",
      tracking: {
        courier: "BlueDart Express",
        awb: "BLU-9910421",
        currentStage: 5,
        stages: [
          { name: "Order Placed", time: "03 Dec, 11:20 AM", done: true, desc: "Order confirmed." },
          { name: "Quality Inspection & Crating", time: "03 Dec, 04:00 PM", done: true, desc: "Packed at Studio Hub." },
          { name: "In Transit", time: "04 Dec, 08:30 AM", done: true, desc: "Arrived Delhi Hub." },
          { name: "Out for Delivery", time: "05 Dec, 10:15 AM", done: true, desc: "With delivery partner." },
          { name: "Delivered", time: "05 Dec, 02:45 PM", done: true, desc: "Signed by Devansh M." }
        ]
      }
    }
  ],

  coupons: [
    { id: 1, code: "DECORE15", type: "percentage", value: 15, minOrder: 5000, maxDiscount: 3000, usageLimit: 150, usedCount: 38, startDate: "2026-11-01", expiryDate: "2027-02-28", isActive: true },
    { id: 2, code: "DZONE500", type: "fixed", value: 500, minOrder: 2500, maxDiscount: 500, usageLimit: 500, usedCount: 112, startDate: "2026-10-01", expiryDate: "2027-06-30", isActive: true },
    { id: 3, code: "WELCOME10", type: "percentage", value: 10, minOrder: 1999, maxDiscount: 1500, usageLimit: 300, usedCount: 64, startDate: "2026-10-01", expiryDate: "2027-03-31", isActive: true }
  ],

  banners: [
    {
      id: 1,
      title: "ARCHITECTURAL LUXURY MEETS GARAGE STUDIO",
      subtitle: "CURATED BY DZONE DESIGN HOUSE",
      ctaText: "EXPLORE COLLECTION ↗",
      ctaUrl: "#/shop",
      desktopImage: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1800&q=85",
      mobileImage: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=85",
      order: 1,
      isActive: true,
      schedule: "Permanent"
    },
    {
      id: 2,
      title: "PIT-LANE GARAGE SHOWPIECES",
      subtitle: "SOLID OAK & LASER-CUT STEEL HELMET DISPLAYS",
      ctaText: "SHOP MOTO STUDIO ↗",
      ctaUrl: "#/shop",
      desktopImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1800&q=85",
      mobileImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=85",
      order: 2,
      isActive: true,
      schedule: "Dec 1 - Dec 31"
    }
  ],

  flashSales: [
    {
      id: 1,
      name: "Winter Atelier Studio Drop",
      discountPercent: 25,
      productIds: [101, 103, 106, 107],
      startTime: "2026-12-01T00:00:00",
      endTime: "2026-12-31T23:59:59",
      isActive: true,
      itemsSold: 31,
      totalSalesRevenue: 248000
    }
  ],

  limitedDeals: [
    { id: 1, productId: 101, dealPrice: 11499, originalPrice: 15999, endTime: "2026-12-20T23:59:00", status: "Active", stockClaimed: 74 },
    { id: 2, productId: 103, dealPrice: 6499, originalPrice: 8999, endTime: "2026-12-25T23:59:00", status: "Active", stockClaimed: 65 }
  ],

  reviews: [
    { id: 1, productId: 101, productName: "Veloce Architectural Arc Floor Lamp", customerName: "Meera Nair", rating: 5, title: "Museum-grade finish & solid marble base", comment: "The weight of the honed marble plinth and warm 2700K brass glow completely elevated our reading corner.", date: "2026-12-01", status: "Approved", isFeatured: true },
    { id: 2, productId: 103, productName: "Pit-Lane Steel Helmet & Gear Display Rack", customerName: "Devansh Malhotra", rating: 5, title: "Matches my Dream Moto helmets seamlessly", comment: "Finally a helmet & jacket wall mount that looks like high-end architectural furniture instead of cheap hardware.", date: "2026-12-05", status: "Approved", isFeatured: true },
    { id: 3, productId: 108, productName: "Acoustic Smoked Oak Slat Wall Panel (4-Pack)", customerName: "Ishita Chatterjee", rating: 5, title: "Instant studio acoustics", comment: "Zero echo in my home office now and the smoked oak grain is gorgeous.", date: "2026-12-06", status: "Pending", isFeatured: false }
  ],

  testimonials: [
    {
      id: 1,
      author: "Meera Nair",
      role: "Principal Interior Architect",
      city: "Bangalore",
      rating: 5,
      text: "Dream Decore bridges industrial craft and quiet luxury. Their solid marble lighting and acoustic oak panels are staples in our residential projects.",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
    },
    {
      id: 2,
      author: "Devansh Malhotra",
      role: "Superbike Collector & Loft Owner",
      city: "New Delhi",
      rating: 5,
      text: "Buying my helmets from Dream Moto and displaying them on Dream Decore's Pit-Lane Rack under Dzone makes my garage look like an Italian showroom.",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80"
    },
    {
      id: 3,
      author: "Karanvir Gill",
      role: "Creative Director",
      city: "Chandigarh",
      rating: 5,
      text: "White-glove crating arrived without a scratch. The smoked walnut console feels heirloom quality right out of the box.",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80"
    }
  ],

  auditLogs: [
    { id: 1, timestamp: "2026-12-07 18:10", user: "Ananya Deshmukh", role: "Super Admin", action: "Published Winter Atelier Flash Sale", ip: "192.168.1.24" },
    { id: 2, timestamp: "2026-12-06 16:40", user: "Raghav Menon", role: "Studio Curator", action: "Updated stock for DD-FRN-102 (+5 units)", ip: "192.168.1.33" }
  ],

  loginHistory: [
    { id: 1, timestamp: "2026-12-07 19:40", user: "studio@dreamdecore.in", status: "Success", ip: "192.168.1.24", browser: "Chrome 131 / Windows 11" },
    { id: 2, timestamp: "2026-12-06 10:15", user: "raghav.curator@dreamdecore.in", status: "Success", ip: "192.168.1.33", browser: "Safari / macOS" }
  ],

  analytics: {
    business: {
      totalRevenue: 1124500,
      totalSalesCount: 94,
      totalOrdersCount: 86,
      averageOrderValue: 13075,
      grossProfitMargin: 42.0,
      dailySales: [
        { label: "Mon", revenue: 118000, orders: 9 },
        { label: "Tue", revenue: 142000, orders: 11 },
        { label: "Wed", revenue: 126000, orders: 10 },
        { label: "Thu", revenue: 164000, orders: 13 },
        { label: "Fri", revenue: 215000, orders: 16 },
        { label: "Sat", revenue: 248000, orders: 19 },
        { label: "Sun", revenue: 111500, orders: 8 }
      ],
      monthlyRevenue: [
        { label: "Jul", revenue: 640000 },
        { label: "Aug", revenue: 720000 },
        { label: "Sep", revenue: 810000 },
        { label: "Oct", revenue: 940000 },
        { label: "Nov", revenue: 1050000 },
        { label: "Dec", revenue: 1124500 }
      ],
      categoryBreakdown: [
        { name: "Furniture", percent: 38, revenue: 427310, color: "#d4a853" },
        { name: "Lighting", percent: 29, revenue: 326105, color: "#f59e0b" },
        { name: "Garage Studio", percent: 17, revenue: 191165, color: "#e50914" },
        { name: "Wall Art", percent: 10, revenue: 112450, color: "#06b6d4" },
        { name: "Accents", percent: 6, revenue: 67470, color: "#8b5cf6" }
      ]
    },
    visitors: {
      totalVisitors: 31480,
      uniqueVisitors: 24120,
      returningVisitors: 7360,
      pageViews: 96400,
      sessions: 34200,
      avgSessionDuration: "4m 12s",
      bounceRate: "32.8%",
      devices: [
        { type: "Desktop", percent: 61, color: "#d4a853" },
        { type: "Mobile", percent: 33, color: "#3b82f6" },
        { type: "Tablet", percent: 6, color: "#10b981" }
      ],
      trafficSources: [
        { source: "Dzone Parent Referral", percent: 34, color: "#d4a853" },
        { source: "Organic Search", percent: 31, color: "#22c55e" },
        { source: "Instagram / Pinterest", percent: 23, color: "#ec4899" },
        { source: "Direct Traffic", percent: 12, color: "#3b82f6" }
      ],
      topLocations: [
        { name: "Bangalore, India", visitors: "11,240 (35.7%)" },
        { name: "New Delhi NCR, India", visitors: "7,820 (24.8%)" },
        { name: "Mumbai, India", visitors: "6,410 (20.4%)" },
        { name: "Chandigarh / Pune", visitors: "4,120 (13.1%)" },
        { name: "International / Others", visitors: "1,890 (6.0%)" }
      ],
      topPages: [
        { path: "/", title: "Dream Decore — Atelier Home", views: 34200 },
        { path: "/shop", title: "Full Interior Catalog", views: 26800 },
        { path: "/product/101", title: "Veloce Arc Floor Lamp", views: 14100 },
        { path: "/product/103", title: "Pit-Lane Helmet Rack", views: 11900 },
        { path: "/cart", title: "Shopping Bag", views: 6400 }
      ]
    },
    customerAnalytics: {
      totalCustomersCount: 680,
      newCustomersCount: 215,
      returningCustomersCount: 465,
      repeatPurchaseRate: "38.2%",
      clv: 28400,
      averageCustomerSpend: 14200,
      segmentation: [
        { segment: "Architect & Trade Partners", count: 112, percent: "16%", avgSpend: "₹48,500" },
        { segment: "Repeat Collectors (2+ orders)", count: 218, percent: "32%", avgSpend: "₹21,400" },
        { segment: "First-Time Homeowners", count: 274, percent: "41%", avgSpend: "₹11,200" },
        { segment: "Dormant (>90d)", count: 76, percent: "11%", avgSpend: "₹6,800" }
      ]
    }
  }
};

class DecoreDBManager {
  constructor() {
    this.KEY = "dream_decore_db_v1";
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) {
        this.save(DEFAULT_DECORE_DB);
        return JSON.parse(JSON.stringify(DEFAULT_DECORE_DB));
      }
      const parsed = JSON.parse(raw);
      parsed.categories = [];
      parsed.products = [];
      parsed.adminUser = null;
      return parsed;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_DECORE_DB));
    }
  }

  save(dataToSave) {
    if (dataToSave) this.data = dataToSave;
    localStorage.setItem(this.KEY, JSON.stringify(this.data));
  }

  reset() {
    this.data = JSON.parse(JSON.stringify(DEFAULT_DECORE_DB));
    this.save();
    return this.data;
  }

  get currentUser() { return this.data.currentUser; }
  get adminUser() { return this.data.adminUser; }
  get adminRoles() { return this.data.adminRoles; }
  get adminUsersList() { return this.data.adminUsersList; }
  get addresses() { return this.data.addresses; }
  get testimonials() { return this.data.testimonials; }

  getProducts() { return this.data.products; }
  getProduct(id) { return this.data.products.find(p => String(p.id) === String(id)); }
  getCategories() { return this.data.categories; }
  getOrders() { return this.data.orders; }
  getOrder(id) { return this.data.orders.find(o => o.id === id); }
  getCustomers() { return this.data.customers; }
  getCoupons() { return this.data.coupons; }
  getReviews() { return this.data.reviews; }
  getBanners() { return this.data.banners; }
  getFlashSales() { return this.data.flashSales; }
  getLimitedDeals() { return this.data.limitedDeals; }
  getSettings() { return this.data.settings; }
  getAuditLogs() { return this.data.auditLogs; }
  getLoginHistory() { return this.data.loginHistory; }
  getAnalytics() { return this.data.analytics; }

  saveProduct(prod) {
    if (prod.id) {
      const idx = this.data.products.findIndex(p => p.id === Number(prod.id));
      if (idx !== -1) {
        this.data.products[idx] = { ...this.data.products[idx], ...prod };
        this.logAudit(`Updated decor piece '${prod.name}' (${prod.sku})`);
      }
    } else {
      const newId = Math.max(100, ...this.data.products.map(p => p.id)) + 1;
      prod.id = newId;
      prod.rating = prod.rating || 5.0;
      prod.ratingCount = prod.ratingCount || 1;
      prod.gallery = prod.gallery || [prod.image];
      this.data.products.unshift(prod);
      this.logAudit(`Created decor piece '${prod.name}' (${prod.sku})`);
    }
    this.save();
  }

  deleteProduct(id) {
    const p = this.getProduct(id);
    this.data.products = this.data.products.filter(item => item.id !== Number(id));
    if (p) this.logAudit(`Deleted decor piece '${p.name}'`);
    this.save();
  }

  updateOrderStatus(orderId, newStatus) {
    const order = this.getOrder(orderId);
    if (order) {
      order.orderStatus = newStatus;
      const stageMap = { Pending: 1, Confirmed: 2, Processing: 3, Shipped: 4, Delivered: 5, Cancelled: 0 };
      if (order.tracking && order.tracking.stages) {
        const sIdx = stageMap[newStatus] || 1;
        order.tracking.currentStage = sIdx;
        order.tracking.stages.forEach((st, idx) => { st.done = idx < sIdx; });
      }
      if (newStatus === "Delivered") order.paymentStatus = "Paid";
      this.logAudit(`Updated Order #${orderId} status to '${newStatus}'`);
      this.save();
    }
  }

  createOrder(orderData) {
    this.data.orders.unshift(orderData);
    (orderData.items || []).forEach(item => {
      const p = this.getProduct(item.id);
      if (!p) return;
      if (Array.isArray(p.variants) && p.variants.length) {
        const v = p.variants.find(vr => vr.size === item.size && vr.color === item.color);
        if (v) v.stock = Math.max(0, Number(v.stock || 0) - item.qty);
        p.stock = p.variants.reduce((sum, vr) => sum + Math.max(0, Number(vr.stock || 0)), 0);
      } else {
        p.stock = Math.max(0, p.stock - item.qty);
      }
    });
    this.data.analytics.business.totalOrdersCount += 1;
    this.data.analytics.business.totalRevenue += orderData.total;
    this.logAudit(`New Order #${orderData.id} placed by ${orderData.customer.name}`);
    this.save();
    return orderData;
  }

  saveCategory(cat) {
    const idx = this.data.categories.findIndex(c => c.id === cat.id);
    if (idx !== -1) {
      this.data.categories[idx] = { ...this.data.categories[idx], ...cat };
      this.logAudit(`Updated category '${cat.name}'`);
    } else {
      cat.id = cat.id || cat.name;
      this.data.categories.push(cat);
      this.logAudit(`Created category '${cat.name}'`);
    }
    this.save();
  }

  deleteCategory(catId) {
    this.data.categories = this.data.categories.filter(c => c.id !== catId);
    this.logAudit(`Deleted category '${catId}'`);
    this.save();
  }

  saveCoupon(coupon) {
    if (coupon.id) {
      const idx = this.data.coupons.findIndex(c => c.id === Number(coupon.id));
      if (idx !== -1) this.data.coupons[idx] = { ...this.data.coupons[idx], ...coupon };
    } else {
      coupon.id = Date.now();
      coupon.usedCount = 0;
      this.data.coupons.unshift(coupon);
    }
    this.logAudit(`Saved coupon '${coupon.code}'`);
    this.save();
  }

  deleteCoupon(id) {
    this.data.coupons = this.data.coupons.filter(c => c.id !== Number(id));
    this.logAudit(`Removed coupon ID ${id}`);
    this.save();
  }

  saveReview(review) {
    review.id = Date.now();
    review.date = new Date().toISOString().split('T')[0];
    review.status = "Pending";
    this.data.reviews.unshift(review);
    this.save();
  }

  updateReviewStatus(id, status) {
    const r = this.data.reviews.find(item => item.id === Number(id));
    if (r) {
      r.status = status;
      this.logAudit(`${status} review #${id} by ${r.customerName}`);
      this.save();
    }
  }

  deleteReview(id) {
    this.data.reviews = this.data.reviews.filter(item => item.id !== Number(id));
    this.logAudit(`Deleted review #${id}`);
    this.save();
  }

  saveSettings(newSettings) {
    this.data.settings = { ...this.data.settings, ...newSettings };
    this.logAudit(`Updated Dream Decore settings`);
    this.save();
  }

  logAudit(action) {
    const entry = {
      id: Date.now(),
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      user: this.data.adminUser.name,
      role: this.data.adminUser.role,
      action,
      ip: "127.0.0.1"
    };
    this.data.auditLogs.unshift(entry);
    if (this.data.auditLogs.length > 50) this.data.auditLogs.pop();
  }
}

window.DB = new DecoreDBManager();

})();
