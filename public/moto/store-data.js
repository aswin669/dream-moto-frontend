// Dream Moto Centralized State and Mock Database
// Persists in localStorage under 'dream_moto_db_v1' with complete seed fallback

const DEFAULT_DB = {
  settings: {
    storeName: "Dream Moto",
    tagline: "Ride Beyond Limits — Premium Motorcycle Gear",
    supportEmail: "support@dreammoto.in",
    supportPhone: "+91 98450 12345",
    currency: "INR",
    currencySymbol: "₹",
    freeShippingThreshold: 999,
    standardShippingFee: 99,
    expressShippingFee: 199,
    taxPercentage: 18,
    gstin: "29AADCD1234F1Z5",
    address: "Dream Moto Flagship, 42 Rider Highway, Koramangala, Bangalore - 560034",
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
      lowStockLimit: 5
    },
    socialLinks: {
      instagram: "https://www.instagram.com/dream_.moto/",
      youtube: "https://youtube.com/@dreammoto",
      twitter: "https://twitter.com/dreammoto",
      facebook: "https://facebook.com/dreammoto"
    }
  },

  currentUser: {
    id: 101,
    name: "Arjun Sharma",
    email: "arjun.rider@gmail.com",
    phone: "+91 98765 43210",
    role: "customer",
    avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
    joinedDate: "2025-08-15"
  },

  adminUser: {
    id: 1,
    name: "Vikram Singhania",
    email: "admin@dreammoto.in",
    role: "Super Admin",
    avatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=150&q=80",
    lastLogin: "2026-10-31 21:15"
  },

  adminRoles: [
    { id: 1, name: "Super Admin", usersCount: 2, description: "Full access to all modules, financial data, and system settings", permissions: ["all"] },
    { id: 2, name: "Store Manager", usersCount: 3, description: "Product catalog, inventory, order processing, and promotions", permissions: ["catalog", "orders", "marketing", "customers"] },
    { id: 3, name: "Support Agent", usersCount: 4, description: "Order tracking, customer inquiries, and review moderation", permissions: ["orders_read", "customers_read", "reviews_moderate"] }
  ],

  adminUsersList: [
    { id: 1, name: "Vikram Singhania", email: "admin@dreammoto.in", role: "Super Admin", status: "Active", lastLogin: "Just now" },
    { id: 2, name: "Sneha Rao", email: "sneha.ops@dreammoto.in", role: "Store Manager", status: "Active", lastLogin: "2 hours ago" },
    { id: 3, name: "Kabir Khan", email: "kabir.support@dreammoto.in", role: "Support Agent", status: "Active", lastLogin: "Yesterday" },
    { id: 4, name: "Rohit Verma", email: "rohit.catalog@dreammoto.in", role: "Store Manager", status: "Inactive", lastLogin: "5 days ago" }
  ],

  addresses: [
    {
      id: 1,
      userId: 101,
      name: "Arjun Sharma",
      phone: "+91 98765 43210",
      line1: "Flat 402, Skyline Residency, 10th Main",
      line2: "Indiranagar",
      city: "Bangalore",
      state: "Karnataka",
      pincode: "560038",
      type: "Home",
      isDefault: true
    },
    {
      id: 2,
      userId: 101,
      name: "Arjun Sharma (Office)",
      phone: "+91 98765 43210",
      line1: "Floor 3, Tech Park Phase 2, Outer Ring Road",
      line2: "Bellandur",
      city: "Bangalore",
      state: "Karnataka",
      pincode: "560103",
      type: "Work",
      isDefault: false
    }
  ],

  categories: [
    {
      id: "Helmets",
      name: "Helmets",
      slug: "helmets",
      icon: "◒",
      image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=600&q=80",
      description: "ECE 22.06 & DOT certified full-face, adventure and modular helmets.",
      subcategories: ["Full Face", "Modular", "Carbon Sport", "Dual-Sport Adventure"],
      itemCount: 4,
      status: "Active"
    },
    {
      id: "Jackets",
      name: "Jackets",
      slug: "jackets",
      icon: "♧",
      image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=600&q=80",
      description: "Abrasion-resistant Cordura, breathable air-mesh and full leather jackets with CE armor.",
      subcategories: ["Mesh Summer", "All-Weather Touring", "Leather Racing"],
      itemCount: 3,
      status: "Active"
    },
    {
      id: "Gloves",
      name: "Gloves",
      slug: "gloves",
      icon: "✣",
      image: "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=600&q=80",
      description: "Touchscreen compatible short-cuff, carbon knuckle and waterproof gauntlets.",
      subcategories: ["Short Urban", "Full Gauntlet", "Waterproof Winter"],
      itemCount: 3,
      status: "Active"
    },
    {
      id: "Boots",
      name: "Boots",
      slug: "boots",
      icon: "◩",
      image: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=600&q=80",
      description: "Touring, track-spec ankle support and casual reinforced riding boots.",
      subcategories: ["Touring High", "Track Race", "Urban Sneaker"],
      itemCount: 3,
      status: "Active"
    },
    {
      id: "Accessories",
      name: "Accessories",
      slug: "accessories",
      icon: "⚙",
      image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80",
      description: "Luggage, action camera mounts, anti-theft alarms, and chain maintenance gear.",
      subcategories: ["Luggage & Tank Bags", "Camera Mounts", "Security & Locks", "Maintenance"],
      itemCount: 3,
      status: "Active"
    }
  ],

  products: [
    {
      id: 1,
      name: "Apex Street Full-Face Helmet",
      category: "Helmets",
      subcategory: "Full Face",
      sku: "DM-HLM-001",
      price: 7999,
      old: 9999,
      discount: 20,
      stock: 18,
      status: "Active",
      isFeatured: true,
      rating: 4.8,
      ratingCount: 34,
      tag: "BEST SELLER",
      image: "https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=900&q=85",
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85",
        "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85"
      ],
      description: "A road-ready full-face helmet engineered for aggressive airflow, whisper-quiet aerodynamics, and day-long touring comfort. Features an optical class-1 scratch-resistant visor with quick-release mechanism.",
      specs: {
        "Safety Standard": "ECE 22.06 & DOT Certified",
        "Shell Material": "Aerodynamic Polycarbonate Composite",
        "Weight": "1450g ± 50g",
        "Visor": "Pinlock 70 Ready, Anti-Scratch UV400",
        "Closure": "Double D-Ring Titanium Buckle",
        "Ventilation": "Dual chin vents, crown intake, rear exhaust"
      },
      sizes: ["S", "M", "L", "XL"],
      colors: ["Matte Black", "Racing Red", "Stealth Grey"]
    },
    {
      id: 2,
      name: "Racer Pro Cordura Riding Jacket",
      category: "Jackets",
      subcategory: "Mesh Summer",
      sku: "DM-JKT-002",
      price: 5499,
      old: 6999,
      discount: 21,
      stock: 14,
      status: "Active",
      isFeatured: true,
      rating: 4.9,
      ratingCount: 28,
      tag: "RIDER PICK",
      image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
        "https://images.unsplash.com/photo-1520975958225-5c6c7f4c6f0f?auto=format&fit=crop&w=900&q=85"
      ],
      description: "A high-flow aerodynamic summer textile jacket equipped with CE Level 2 viscoelastic armor at the elbows and shoulders. Thermal removable wind vest included for brisk morning rides.",
      specs: {
        "Outer Shell": "600D Cordura with 3D Air Mesh",
        "Armor": "CE Level 2 Elbows & Shoulders, Level 1 Back",
        "Reflective": "3M Scotchlite 360° Night Strips",
        "Fit Adjusters": "Bicep, forearm, waist cinches",
        "Pockets": "2 Waterproof external, 1 inner phone pocket"
      },
      sizes: ["S", "M", "L", "XL", "XXL"],
      colors: ["Night Black", "Hi-Vis Red", "Slate Gray"]
    },
    {
      id: 3,
      name: "Torque Carbon Knuckle Gloves",
      category: "Gloves",
      subcategory: "Full Gauntlet",
      sku: "DM-GLV-003",
      price: 2499,
      old: 3499,
      discount: 29,
      stock: 22,
      status: "Active",
      isFeatured: true,
      rating: 4.7,
      ratingCount: 19,
      tag: "29% OFF",
      image: "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=900&q=85",
        "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Premium goat-leather palm gloves with molded carbon knuckle shielding and TPR finger protectors. Touchscreen conductive threading on index finger and thumb.",
      specs: {
        "Material": "Full Grain Goat Leather + Mesh",
        "Knuckle Armor": "100% Genuine Molded Carbon Fiber",
        "Palm Protection": "SuperFabric scaphoid slider",
        "Closure": "Dual Velcro wrist and gauntlet seal",
        "Touchscreen": "Smart-touch thumb and index finger"
      },
      sizes: ["S", "M", "L", "XL"],
      colors: ["Stealth Black", "Carbon Red"]
    },
    {
      id: 4,
      name: "Rally Touring Waterproof Boots",
      category: "Boots",
      subcategory: "Touring High",
      sku: "DM-BOT-004",
      price: 9999,
      old: 11999,
      discount: 17,
      stock: 8,
      status: "Active",
      isFeatured: true,
      rating: 4.9,
      ratingCount: 42,
      tag: "PREMIUM",
      image: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=900&q=85"
      ],
      description: "All-terrain touring boots built to endure cross-country expeditions. Features a 100% breathable waterproof inner membrane and vulcanized oil-resistant grip outsole.",
      specs: {
        "Membrane": "HydroShield 10,000mm Waterproof",
        "Shin & Ankle": "TPU reinforced contoured plates",
        "Sole": "Vibram anti-twist lugged rubber",
        "Closure": "Heavy-duty dual alloy ratchets & Velcro",
        "Height": "11.5 inches mid-calf"
      },
      sizes: ["7", "8", "9", "10", "11"],
      colors: ["Black / Gunmetal", "Desert Sand"]
    },
    {
      id: 5,
      name: "Trail Action Camera Chin Mount Kit",
      category: "Accessories",
      subcategory: "Camera Mounts",
      sku: "DM-ACC-005",
      price: 1499,
      old: 1999,
      discount: 25,
      stock: 35,
      status: "Active",
      isFeatured: false,
      rating: 4.6,
      ratingCount: 15,
      tag: "NEW DROP",
      image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85"
      ],
      description: "CNC aircraft-grade aluminum helmet chin mount kit compatible with all GoPro, DJI Osmo Action, and Insta360 cameras. Vibration-dampened silicone strap.",
      specs: {
        "Compatibility": "GoPro Hero 8-13, DJI, Insta360 Ace Pro",
        "Material": "Anodized CNC Aluminum & Food-grade Silicone",
        "Mount Angle": "180° Pitch & 360° Yaw Micro-Adjustment",
        "Weight": "65 grams"
      },
      sizes: ["Universal Fit"],
      colors: ["Anodized Red", "Matte Black"]
    },
    {
      id: 6,
      name: "Carbon Sport Pro Track Helmet",
      category: "Helmets",
      subcategory: "Carbon Sport",
      sku: "DM-HLM-006",
      price: 14499,
      old: 17999,
      discount: 19,
      stock: 4,
      status: "Active",
      isFeatured: true,
      rating: 5.0,
      ratingCount: 18,
      tag: "TRACK READY",
      image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Pure carbon fiber racing helmet tailored for high-speed stability and track day dominance. Includes an extra dark smoke visor and tear-off posts.",
      specs: {
        "Certification": "FIM Racing Homologated & ECE 22.06",
        "Shell": "3K Multi-Axial Raw Carbon Fiber",
        "Weight": "1250g ultra-light",
        "Visor": "Class 1 Optical with Tear-off Pins & Pinlock 120",
        "Lock": "Titanium Double D-Ring"
      },
      sizes: ["S", "M", "L", "XL"],
      colors: ["Raw Gloss Carbon", "Raw Matte Carbon"]
    },
    {
      id: 7,
      name: "Urban Moto Summer Mesh Gloves",
      category: "Gloves",
      subcategory: "Short Urban",
      sku: "DM-GLV-007",
      price: 1899,
      old: 2499,
      discount: 24,
      stock: 29,
      status: "Active",
      isFeatured: false,
      rating: 4.5,
      ratingCount: 11,
      tag: "SUMMER SPEC",
      image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Featherlight short-cuff gloves constructed from hyper-breathable honeycomb mesh with concealed TPR knuckle inserts and silicone grip fingertips.",
      specs: {
        "Ventilation": "Full Air Mesh Top Panel",
        "Palm": "Clarino synthetic leather with gel vibration pads",
        "Closure": "Neoprene cuff with micro-Velcro pull",
        "Weight": "85g per pair"
      },
      sizes: ["S", "M", "L", "XL"],
      colors: ["Racing Red / Black", "Stealth Charcoal"]
    },
    {
      id: 8,
      name: "Enduro 4-Season All-Weather Jacket",
      category: "Jackets",
      subcategory: "All-Weather Touring",
      sku: "DM-JKT-008",
      price: 7499,
      old: 9499,
      discount: 21,
      stock: 6,
      status: "Active",
      isFeatured: false,
      rating: 4.8,
      ratingCount: 22,
      tag: "LIMITED",
      image: "https://images.unsplash.com/photo-1520975958225-5c6c7f4c6f0f?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1520975958225-5c6c7f4c6f0f?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Dual-layer modular adventure touring jacket. Outfitted with zip-down chest airflow panels, Reissa waterproof drop liner, and 120g thermal quilted vest.",
      specs: {
        "Fabric": "Duratek-7 High Density Ballistic Nylon",
        "Waterproofing": "12,000mm Reissa Breathable Membrane",
        "Thermal": "Removable 120g Thermolite Core",
        "Pockets": "7 Pockets including Rear Cargo Map Pocket"
      },
      sizes: ["M", "L", "XL", "XXL"],
      colors: ["Military Khaki", "Asphalt Black"]
    },
    {
      id: 9,
      name: "Dual-Sport Adventure Peak Helmet",
      category: "Helmets",
      subcategory: "Dual-Sport Adventure",
      sku: "DM-HLM-009",
      price: 8499,
      old: 10999,
      discount: 22,
      stock: 12,
      status: "Active",
      isFeatured: false,
      rating: 4.7,
      ratingCount: 16,
      tag: "ADV SPEC",
      image: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Versatile helmet featuring an aerodynamic removable sun peak, internal retractable UV sun visor, and goggle strap retention channel.",
      specs: {
        "Certification": "ECE 22.06 & ISI Approved",
        "Sun Visor": "Internal drop-down 80% tinted smoke",
        "Peak": "Aerodynamic channeled wind-tested peak",
        "Weight": "1580g"
      },
      sizes: ["S", "M", "L", "XL"],
      colors: ["Adventure Yellow / Black", "Matte Titanium"]
    },
    {
      id: 10,
      name: "Magnetic Tank Bag (18L Expandable)",
      category: "Accessories",
      subcategory: "Luggage & Tank Bags",
      sku: "DM-ACC-010",
      price: 2899,
      old: 3599,
      discount: 19,
      stock: 20,
      status: "Active",
      isFeatured: true,
      rating: 4.9,
      ratingCount: 31,
      tag: "HOT",
      image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Expandable 12L to 18L tank bag with 6 neodymium rare-earth magnets, anti-scratch non-slip base, transparent touchscreen phone navigation window, and fluo rain cover.",
      specs: {
        "Capacity": "12 Litres (expands to 18 Litres)",
        "Magnets": "6 High-power NdFeB sealed magnets",
        "Rain Cover": "Fluorescent neon with reflective logo included",
        "Phone Pocket": "Fits screens up to 6.8 inches with audio port"
      },
      sizes: ["One Size"],
      colors: ["Carbon Black"]
    },
    {
      id: 11,
      name: "110dB Alarm Disc Lock with 7mm Pin",
      category: "Accessories",
      subcategory: "Security & Locks",
      sku: "DM-ACC-011",
      price: 2199,
      old: 2799,
      discount: 21,
      stock: 45,
      status: "Active",
      isFeatured: false,
      rating: 4.7,
      ratingCount: 54,
      tag: "SECURITY",
      image: "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=900&q=85"
      ],
      description: "Heavy-duty hardened alloy disc lock armed with a movement and vibration-activated 110-decibel siren. 100% waterproof electronics and bright orange reminder cord.",
      specs: {
        "Alarm": "110dB ear-piercing siren",
        "Pin Diameter": "7mm hardened carbide steel",
        "Battery": "6x LR44 included (6-8 months life)",
        "Keys": "3 High-security laser-cut keys"
      },
      sizes: ["Universal Disc Fit"],
      colors: ["Fluo Yellow", "Racing Red"]
    },
    {
      id: 12,
      name: "Track Pro Full Leather Armor Suit",
      category: "Jackets",
      subcategory: "Leather Racing",
      sku: "DM-JKT-012",
      price: 22999,
      old: 27999,
      discount: 18,
      stock: 3,
      status: "Active",
      isFeatured: true,
      rating: 5.0,
      ratingCount: 14,
      tag: "FLAGSHIP",
      image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85",
      gallery: [
        "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85"
      ],
      description: "1.3mm race-grade drum-dyed bovine leather suit with aerodynamic speed hump, replaceable dual-density knee & elbow sliders, and Kevlar stretch panels.",
      specs: {
        "Leather": "1.3mm Premium Bovine Leather",
        "Armor": "CE Level 2 certified Betac Italy protectors",
        "Aerodynamics": "Perforated race speed hump with hydration pouch readiness",
        "Sliders": "Dual TPU + Magnesium alloy knee sliders"
      },
      sizes: ["M", "L", "XL"],
      colors: ["Apex Red / Black", "Stealth Carbon Black"]
    }
  ],

  orders: [
    {
      id: "DM-98421",
      orderDate: "2026-10-31 16:20",
      customer: {
        id: 101,
        name: "Arjun Sharma",
        email: "arjun.rider@gmail.com",
        phone: "+91 98765 43210",
        address: "Flat 402, Skyline Residency, Indiranagar, Bangalore, Karnataka - 560038"
      },
      items: [
        {
          id: 1,
          name: "Apex Street Full-Face Helmet",
          size: "L",
          color: "Matte Black",
          price: 7999,
          qty: 1,
          image: "https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=900&q=85"
        },
        {
          id: 3,
          name: "Torque Carbon Knuckle Gloves",
          size: "M",
          color: "Stealth Black",
          price: 2499,
          qty: 1,
          image: "https://images.unsplash.com/photo-1584735175315-9d5df23860e6?auto=format&fit=crop&w=900&q=85"
        }
      ],
      subtotal: 10498,
      discount: 1000,
      couponCode: "DREAM10",
      shipping: 0,
      total: 9498,
      paymentMethod: "UPI / QR",
      paymentStatus: "Paid",
      orderStatus: "Processing",
      tracking: {
        courier: "BlueDart Express",
        awb: "BLU-88421094",
        currentStage: 3,
        stages: [
          { name: "Order Placed", time: "31 Oct, 04:20 PM", done: true, desc: "Order confirmed and verified." },
          { name: "Packed & Labelled", time: "31 Oct, 06:15 PM", done: true, desc: "Dispatched from Dream Moto Hub, Bangalore." },
          { name: "In Transit", time: "31 Oct, 09:30 PM", done: true, desc: "Package departed local sorting facility." },
          { name: "Out for Delivery", time: "Expected 02 Nov", done: false, desc: "Assigned to delivery rider." },
          { name: "Delivered", time: "Expected 02 Nov", done: false, desc: "Signed and delivered to address." }
        ]
      }
    },
    {
      id: "DM-98390",
      orderDate: "2026-10-30 11:45",
      customer: {
        id: 102,
        name: "Pooja Hegde",
        email: "pooja.rides@outlook.com",
        phone: "+91 97412 88990",
        address: "B-12, Green Glen Layout, Bellandur, Bangalore - 560103"
      },
      items: [
        {
          id: 2,
          name: "Racer Pro Cordura Riding Jacket",
          size: "S",
          color: "Hi-Vis Red",
          price: 5499,
          qty: 1,
          image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85"
        }
      ],
      subtotal: 5499,
      discount: 0,
      couponCode: "",
      shipping: 0,
      total: 5499,
      paymentMethod: "Credit Card",
      paymentStatus: "Paid",
      orderStatus: "Shipped",
      tracking: {
        courier: "Delhivery Surface",
        awb: "DLV-99382101",
        currentStage: 3,
        stages: [
          { name: "Order Placed", time: "30 Oct, 11:45 AM", done: true, desc: "Order confirmed." },
          { name: "Packed & Labelled", time: "30 Oct, 02:00 PM", done: true, desc: "Ready for courier pickup." },
          { name: "In Transit", time: "31 Oct, 08:00 AM", done: true, desc: "Arrived at Bangalore Hub." },
          { name: "Out for Delivery", time: "Expected Tomorrow", done: false, desc: "Pending local courier dispatch." },
          { name: "Delivered", time: "Expected Tomorrow", done: false, desc: "Pending receipt." }
        ]
      }
    },
    {
      id: "DM-98214",
      orderDate: "2026-10-28 14:10",
      customer: {
        id: 103,
        name: "Rohan Kulkarni",
        email: "rohan.adv@yahoo.com",
        phone: "+91 98234 11223",
        address: "Plot 45, Kothrud Hills, Pune, Maharashtra - 411038"
      },
      items: [
        {
          id: 4,
          name: "Rally Touring Waterproof Boots",
          size: "9",
          color: "Black / Gunmetal",
          price: 9999,
          qty: 1,
          image: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=900&q=85"
        }
      ],
      subtotal: 9999,
      discount: 500,
      couponCode: "WELCOME500",
      shipping: 0,
      total: 9499,
      paymentMethod: "Net Banking",
      paymentStatus: "Paid",
      orderStatus: "Delivered",
      tracking: {
        courier: "BlueDart Air",
        awb: "BLU-77219904",
        currentStage: 5,
        stages: [
          { name: "Order Placed", time: "28 Oct, 02:10 PM", done: true, desc: "Order confirmed." },
          { name: "Packed & Labelled", time: "28 Oct, 05:00 PM", done: true, desc: "Dispatched from warehouse." },
          { name: "In Transit", time: "29 Oct, 04:00 AM", done: true, desc: "Departed hub." },
          { name: "Out for Delivery", time: "30 Oct, 09:30 AM", done: true, desc: "Rider out for delivery." },
          { name: "Delivered", time: "30 Oct, 01:15 PM", done: true, desc: "Delivered to Rohan Kulkarni." }
        ]
      }
    },
    {
      id: "DM-98105",
      orderDate: "2026-10-25 18:30",
      customer: {
        id: 104,
        name: "Meera Nair",
        email: "meera.moto@gmail.com",
        phone: "+91 94471 22334",
        address: "7A, Marine Drive Highs, Kochi, Kerala - 682011"
      },
      items: [
        {
          id: 5,
          name: "Trail Action Camera Chin Mount Kit",
          size: "Universal Fit",
          color: "Anodized Red",
          price: 1499,
          qty: 2,
          image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85"
        }
      ],
      subtotal: 2998,
      discount: 0,
      couponCode: "",
      shipping: 0,
      total: 2998,
      paymentMethod: "Cash on Delivery",
      paymentStatus: "Pending (COD)",
      orderStatus: "Pending",
      tracking: {
        courier: "Delhivery Surface",
        awb: "DLV-66512390",
        currentStage: 1,
        stages: [
          { name: "Order Placed", time: "25 Oct, 06:30 PM", done: true, desc: "Awaiting store verification." },
          { name: "Packed & Labelled", time: "-", done: false, desc: "Not packed yet." },
          { name: "In Transit", time: "-", done: false, desc: "Pending dispatch." },
          { name: "Out for Delivery", time: "-", done: false, desc: "Pending." },
          { name: "Delivered", time: "-", done: false, desc: "Pending." }
        ]
      }
    }
  ],

  customers: [
    {
      id: 101,
      name: "Arjun Sharma",
      email: "arjun.rider@gmail.com",
      phone: "+91 98765 43210",
      city: "Bangalore",
      state: "Karnataka",
      ordersCount: 4,
      totalSpent: 34890,
      status: "Active",
      tag: "VIP Rider",
      isRepeat: true,
      lastOrderDate: "2026-10-31"
    },
    {
      id: 102,
      name: "Pooja Hegde",
      email: "pooja.rides@outlook.com",
      phone: "+91 97412 88990",
      city: "Bangalore",
      state: "Karnataka",
      ordersCount: 2,
      totalSpent: 12498,
      status: "Active",
      tag: "Repeat",
      isRepeat: true,
      lastOrderDate: "2026-10-30"
    },
    {
      id: 103,
      name: "Rohan Kulkarni",
      email: "rohan.adv@yahoo.com",
      phone: "+91 98234 11223",
      city: "Pune",
      state: "Maharashtra",
      ordersCount: 3,
      totalSpent: 26500,
      status: "Active",
      tag: "Touring Pro",
      isRepeat: true,
      lastOrderDate: "2026-10-28"
    },
    {
      id: 104,
      name: "Meera Nair",
      email: "meera.moto@gmail.com",
      phone: "+91 94471 22334",
      city: "Kochi",
      state: "Kerala",
      ordersCount: 1,
      totalSpent: 2998,
      status: "Active",
      tag: "New",
      isRepeat: false,
      lastOrderDate: "2026-10-25"
    },
    {
      id: 105,
      name: "Devendra Patel",
      email: "dev.patel@motoride.org",
      phone: "+91 98250 99887",
      city: "Ahmedabad",
      state: "Gujarat",
      ordersCount: 5,
      totalSpent: 48900,
      status: "Active",
      tag: "VIP Rider",
      isRepeat: true,
      lastOrderDate: "2026-10-18"
    }
  ],

  banners: [
    {
      id: 1,
      title: "OWN THE ROAD",
      subtitle: "ENGINEERED FOR EVERY RIDE • ECE 22.06 CERTIFIED",
      ctaText: "SHOP THE COLLECTION ↗",
      ctaUrl: "#/shop",
      desktopImage: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=2000&q=90",
      mobileImage: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=90",
      order: 1,
      isActive: true,
      schedule: "Permanent"
    },
    {
      id: 2,
      title: "RACE READY APEX EDIT",
      subtitle: "CARBON FIBER HELMETS & TRACK SUITS",
      ctaText: "EXPLORE TRACK GEAR ↗",
      ctaUrl: "#/shop?category=Helmets",
      desktopImage: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=2000&q=90",
      mobileImage: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=90",
      order: 2,
      isActive: true,
      schedule: "Nov 1 - Nov 30"
    }
  ],

  flashSales: [
    {
      id: 1,
      name: "Weekend Speed Drop",
      discountPercent: 25,
      productIds: [1, 3, 5],
      startTime: "2026-10-30T00:00:00",
      endTime: "2026-11-03T23:59:59",
      isActive: true,
      itemsSold: 42,
      totalSalesRevenue: 284500
    }
  ],

  limitedDeals: [
    {
      id: 1,
      productId: 6,
      dealPrice: 13999,
      originalPrice: 17999,
      endTime: "2026-11-02T18:00:00",
      status: "Active",
      stockClaimed: 78
    },
    {
      id: 2,
      productId: 10,
      dealPrice: 2499,
      originalPrice: 3599,
      endTime: "2026-11-04T12:00:00",
      status: "Active",
      stockClaimed: 62
    }
  ],

  coupons: [
    {
      id: 1,
      code: "RIDE10",
      type: "percentage",
      value: 10,
      minOrder: 1500,
      maxDiscount: 1500,
      usageLimit: 500,
      usedCount: 142,
      expiryDate: "2026-12-31",
      isActive: true
    },
    {
      id: 2,
      code: "DREAM1000",
      type: "fixed",
      value: 1000,
      minOrder: 8000,
      maxDiscount: 1000,
      usageLimit: 100,
      usedCount: 38,
      expiryDate: "2026-11-15",
      isActive: true
    },
    {
      id: 3,
      code: "FIRST500",
      type: "fixed",
      value: 500,
      minOrder: 3000,
      maxDiscount: 500,
      usageLimit: 1000,
      usedCount: 420,
      expiryDate: "2026-12-31",
      isActive: true
    }
  ],

  reviews: [
    {
      id: 1,
      productId: 1,
      productName: "Apex Street Full-Face Helmet",
      customerName: "Vikas Reddy",
      rating: 5,
      date: "2026-10-24",
      title: "Extremely quiet at triple digit speeds",
      comment: "Took this helmet on a 600km Bangalore-Ooty ride. Aerodynamics are phenomenal, wind noise is very low, and the visor clarity is top notch.",
      status: "Approved",
      isFeatured: true
    },
    {
      id: 2,
      productId: 2,
      productName: "Racer Pro Cordura Riding Jacket",
      customerName: "Ananya Deshmukh",
      rating: 5,
      date: "2026-10-20",
      title: "Perfect airflow in hot city traffic",
      comment: "The mesh panels let tons of air in while the CE armor feels sturdy and stays firmly in place. Fit is snug and true to size.",
      status: "Approved",
      isFeatured: true
    },
    {
      id: 3,
      productId: 3,
      productName: "Torque Carbon Knuckle Gloves",
      customerName: "Karthik Raja",
      rating: 4,
      date: "2026-10-18",
      title: "Good tactile feel, stiff break-in for 2 days",
      comment: "Real carbon knuckle protectors. At first the leather was slightly stiff, but after two days of commuting it molded to my hands nicely.",
      status: "Approved",
      isFeatured: false
    },
    {
      id: 4,
      productId: 4,
      productName: "Rally Touring Waterproof Boots",
      customerName: "Gaurav Sen",
      rating: 5,
      date: "2026-10-31",
      title: "Tested in heavy western ghats rain!",
      comment: "Completely dry feet after riding 3 hours in torrential downpour. Stiff ankle support prevents rolling on rocky terrain.",
      status: "Pending",
      isFeatured: false
    }
  ],

  testimonials: [
    {
      id: 1,
      author: "Aditya Roy",
      role: "Track & Touring Enthusiast",
      city: "Bangalore",
      rating: 5,
      text: "Dream Moto's gear is legit race spec without the ridiculous foreign import markups. The Apex Street helmet saved my chin on a gravel low-side.",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80"
    },
    {
      id: 2,
      author: "Priya Sundaram",
      role: "Cross-Country ADV Rider",
      city: "Mumbai",
      rating: 5,
      text: "Ordered the full jacket and waterproof boot setup for my Spiti ride. Zero water ingress, solid armor, and fast delivery in under 48 hours.",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80"
    },
    {
      id: 3,
      author: "Siddharth Jain",
      role: "Weekend Trackday Rider",
      city: "Chennai",
      rating: 5,
      text: "The carbon sport helmet weighs barely anything and fits like a bespoke glove. Customer support helped me swap sizes within 24 hours.",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80"
    }
  ],

  auditLogs: [
    { id: 1, timestamp: "2026-10-31 22:10", user: "Vikram Singhania", role: "Super Admin", action: "Updated Order #DM-98421 to Processing", ip: "192.168.1.45" },
    { id: 2, timestamp: "2026-10-31 20:30", user: "Sneha Rao", role: "Store Manager", action: "Created Coupon code 'RIDE10' (10% off)", ip: "192.168.1.18" },
    { id: 3, timestamp: "2026-10-31 18:15", user: "Vikram Singhania", role: "Super Admin", action: "Approved Review #2 by Ananya Deshmukh", ip: "192.168.1.45" },
    { id: 4, timestamp: "2026-10-31 14:05", user: "Kabir Khan", role: "Support Agent", action: "Checked delivery tracking for #DM-98390", ip: "192.168.1.92" },
    { id: 5, timestamp: "2026-10-30 19:40", user: "Sneha Rao", role: "Store Manager", action: "Restocked SKU DM-HLM-001 (+10 units)", ip: "192.168.1.18" }
  ],

  loginHistory: [
    { id: 1, timestamp: "2026-10-31 21:15", user: "admin@dreammoto.in", status: "Success", ip: "192.168.1.45", browser: "Chrome 130 / Windows 11" },
    { id: 2, timestamp: "2026-10-31 17:40", user: "sneha.ops@dreammoto.in", status: "Success", ip: "192.168.1.18", browser: "Edge 129 / macOS" },
    { id: 3, timestamp: "2026-10-31 12:02", user: "admin@dreammoto.in", status: "Success", ip: "192.168.1.45", browser: "Chrome 130 / Windows 11" },
    { id: 4, timestamp: "2026-10-30 09:12", user: "unknown_user@test.com", status: "Failed (Bad Password)", ip: "45.112.92.10", browser: "Firefox 131 / Linux" }
  ],

  // Analytics demo datasets clearly marked as demonstration metrics
  analytics: {
    business: {
      totalRevenue: 842600,
      totalSalesCount: 148,
      totalOrdersCount: 142,
      averageOrderValue: 5933,
      grossProfitMargin: 38.5,
      dailySales: [
        { label: "Mon", revenue: 98000, orders: 18 },
        { label: "Tue", revenue: 114000, orders: 21 },
        { label: "Wed", revenue: 86000, orders: 15 },
        { label: "Thu", revenue: 132000, orders: 24 },
        { label: "Fri", revenue: 158000, orders: 28 },
        { label: "Sat", revenue: 182000, orders: 32 },
        { label: "Sun", revenue: 72600, orders: 10 }
      ],
      monthlyRevenue: [
        { label: "May", revenue: 490000 },
        { label: "Jun", revenue: 580000 },
        { label: "Jul", revenue: 640000 },
        { label: "Aug", revenue: 710000 },
        { label: "Sep", revenue: 790000 },
        { label: "Oct", revenue: 842600 }
      ],
      categoryBreakdown: [
        { name: "Helmets", percent: 42, revenue: 353892, color: "#e50914" },
        { name: "Jackets", percent: 28, revenue: 235928, color: "#f97316" },
        { name: "Boots", percent: 16, revenue: 134816, color: "#eab308" },
        { name: "Gloves", percent: 9, revenue: 75834, color: "#06b6d4" },
        { name: "Accessories", percent: 5, revenue: 42130, color: "#8b5cf6" }
      ]
    },
    visitors: {
      totalVisitors: 48920,
      uniqueVisitors: 36410,
      returningVisitors: 12510,
      pageViews: 142800,
      sessions: 52140,
      avgSessionDuration: "3m 48s",
      bounceRate: "36.2%",
      devices: [
        { type: "Desktop", percent: 56, color: "#e50914" },
        { type: "Mobile", percent: 39, color: "#3b82f6" },
        { type: "Tablet", percent: 5, color: "#10b981" }
      ],
      trafficSources: [
        { source: "Direct Traffic", percent: 41, color: "#e50914" },
        { source: "Organic Search", percent: 32, color: "#22c55e" },
        { source: "Instagram / Social", percent: 19, color: "#ec4899" },
        { source: "Referrals & Forums", percent: 8, color: "#eab308" }
      ],
      topLocations: [
        { name: "Bangalore, India", visitors: "18,420 (37.6%)" },
        { name: "Mumbai, India", visitors: "11,200 (22.9%)" },
        { name: "Delhi NCR, India", visitors: "8,940 (18.3%)" },
        { name: "Pune, India", visitors: "5,410 (11.1%)" },
        { name: "Chennai, India", visitors: "3,120 (6.4%)" },
        { name: "International / Others", visitors: "1,830 (3.7%)" }
      ],
      topPages: [
        { path: "/", title: "Dream Moto — Home", views: 54100 },
        { path: "/shop", title: "All Gear Collection", views: 41200 },
        { path: "/product/1", title: "Apex Street Helmet", views: 22800 },
        { path: "/categories", title: "Browse Categories", views: 14600 },
        { path: "/cart", title: "Shopping Cart", views: 9800 }
      ]
    },
    customerAnalytics: {
      totalCustomersCount: 1240,
      newCustomersCount: 380,
      returningCustomersCount: 860,
      repeatPurchaseRate: "34.6%",
      clv: 14850,
      averageCustomerSpend: 6240,
      segmentation: [
        { segment: "VIP Riders (3+ orders)", count: 215, percent: "17%", avgSpend: "₹24,500" },
        { segment: "Repeat Buyers (2 orders)", count: 345, percent: "28%", avgSpend: "₹11,200" },
        { segment: "First-Time Customers", count: 480, percent: "39%", avgSpend: "₹5,400" },
        { segment: "Inactive / At-Risk (>90d)", count: 200, percent: "16%", avgSpend: "₹4,100" }
      ]
    }
  }
};

class DBManager {
  constructor() {
    this.KEY = "dream_moto_db_v1";
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) {
        this.save(DEFAULT_DB);
        return JSON.parse(JSON.stringify(DEFAULT_DB));
      }
      return JSON.parse(raw);
    } catch (e) {
      console.error("Failed to load local DB, resetting to defaults", e);
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
  }

  save(dataToSave) {
    if (dataToSave) this.data = dataToSave;
    localStorage.setItem(this.KEY, JSON.stringify(this.data));
  }

  reset() {
    this.data = JSON.parse(JSON.stringify(DEFAULT_DB));
    this.save();
    return this.data;
  }

  // Helper getters
  get currentUser() { return this.data.currentUser; }
  get adminUser() { return this.data.adminUser; }
  get adminRoles() { return this.data.adminRoles; }
  get adminUsersList() { return this.data.adminUsersList; }
  get addresses() { return this.data.addresses; }
  get testimonials() { return this.data.testimonials; }
  get products() { return this.data.products; }
  get categories() { return this.data.categories; }
  get orders() { return this.data.orders; }
  get customers() { return this.data.customers; }
  get coupons() { return this.data.coupons; }
  get reviews() { return this.data.reviews; }
  get banners() { return this.data.banners; }
  get flashSales() { return this.data.flashSales; }
  get limitedDeals() { return this.data.limitedDeals; }
  get settings() { return this.data.settings; }
  get analytics() { return this.data.analytics; }
  get auditLogs() { return this.data.auditLogs; }
  get loginHistory() { return this.data.loginHistory; }

  getCurrentUser() { return this.data.currentUser; }
  getAdminUser() { return this.data.adminUser; }
  getAdminUsers() { return this.data.adminUsersList; }
  getAdminRoles() { return this.data.adminRoles; }
  getAddresses() { return this.data.addresses; }
  getTestimonials() { return this.data.testimonials; }
  getProducts() { return this.data.products; }
  getProduct(id) { return this.data.products.find(p => p.id === Number(id)); }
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

  // Mutation helpers with automatic audit logging
  saveProduct(prod) {
    if (prod.id) {
      const idx = this.data.products.findIndex(p => p.id === Number(prod.id));
      if (idx !== -1) {
        this.data.products[idx] = { ...this.data.products[idx], ...prod };
        this.logAudit(`Updated Product: ${prod.name}`);
      }
    } else {
      prod.id = Date.now();
      this.data.products.unshift(prod);
      this.logAudit(`Created Product: ${prod.name}`);
    }
    this.save();
    return prod;
  }

  deleteProduct(id) {
    const p = this.getProduct(id);
    this.data.products = this.data.products.filter(item => item.id !== Number(id));
    this.logAudit(`Deleted Product: ${p ? p.name : id}`);
    this.save();
  }

  updateOrderStatus(orderId, newStatus) {
    const order = this.getOrder(orderId);
    if (order) {
      order.orderStatus = newStatus;
      // Also update tracking timeline if available
      if (order.tracking && order.tracking.stages) {
        if (newStatus === "Confirmed") order.tracking.currentStage = 2;
        if (newStatus === "Processing") order.tracking.currentStage = 2;
        if (newStatus === "Shipped") order.tracking.currentStage = 3;
        if (newStatus === "Delivered") {
          order.tracking.currentStage = 5;
          order.tracking.stages.forEach(s => s.done = true);
        }
      }
      this.logAudit(`Updated Order #${orderId} status to ${newStatus}`);
      this.save();
    }
    return order;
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
    this.logAudit(`New Order Placed: #${orderData.id} for ₹${orderData.total.toLocaleString("en-IN")}`);
    this.save();
    return orderData;
  }

  saveCategory(cat) {
    const idx = this.data.categories.findIndex(c => c.id === cat.id);
    if (idx !== -1) {
      this.data.categories[idx] = { ...this.data.categories[idx], ...cat };
      this.logAudit(`Updated Category: ${cat.name}`);
    } else {
      cat.id = cat.name.replace(/\s+/g, "");
      this.data.categories.push(cat);
      this.logAudit(`Created Category: ${cat.name}`);
    }
    this.save();
    return cat;
  }

  deleteCategory(catId) {
    this.data.categories = this.data.categories.filter(c => c.id !== catId);
    this.logAudit(`Deleted Category: ${catId}`);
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
      this.logAudit(`Created Coupon: ${coupon.code}`);
    }
    this.save();
    return coupon;
  }

  deleteCoupon(id) {
    this.data.coupons = this.data.coupons.filter(c => c.id !== Number(id));
    this.logAudit(`Deleted Coupon ID #${id}`);
    this.save();
  }

  saveReview(review) {
    if (review.id) {
      const idx = this.data.reviews.findIndex(r => r.id === Number(review.id));
      if (idx !== -1) this.data.reviews[idx] = { ...this.data.reviews[idx], ...review };
    } else {
      review.id = Date.now();
      review.date = new Date().toISOString().split("T")[0];
      review.status = "Pending";
      this.data.reviews.unshift(review);
    }
    this.save();
    return review;
  }

  updateReviewStatus(id, status) {
    const r = this.data.reviews.find(item => item.id === Number(id));
    if (r) {
      r.status = status;
      this.logAudit(`Moderated Review #${id} -> ${status}`);
      this.save();
    }
  }

  deleteReview(id) {
    this.data.reviews = this.data.reviews.filter(r => r.id !== Number(id));
    this.logAudit(`Deleted Review #${id}`);
    this.save();
  }

  saveSettings(newSettings) {
    this.data.settings = { ...this.data.settings, ...newSettings };
    this.logAudit(`Updated Website & Store Settings`);
    this.save();
  }

  logAudit(action) {
    const entry = {
      id: Date.now(),
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 16),
      user: this.data.adminUser.name,
      role: this.data.adminUser.role,
      action: action,
      ip: "127.0.0.1"
    };
    this.data.auditLogs.unshift(entry);
    if (this.data.auditLogs.length > 50) this.data.auditLogs.pop();
  }
}

window.DB = new DBManager();

