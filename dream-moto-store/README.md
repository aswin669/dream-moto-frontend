# Dream Moto — Full Storefront & Admin Dashboard Architecture

A high-performance, dark racing-style motorcycle gear e-commerce web application with customer storefront and a complete A–Z administrative operations panel.

---

## 🚀 Live Access & Quick Start

1. **Local Server**:
   ```bash
   node dream-moto-store/server.js
   ```
   Access the store at: **`http://localhost:3000`**

2. **Direct Browser Access**:
   Double click or open `index.html` directly in any modern browser.

3. **Admin Dashboard Switcher**:
   Click the **`ADMIN PANEL ↗`** badge in the top announcement bar or header, or navigate directly to:
   **`http://localhost:3000/#/admin`**

---

## 🏍️ Customer Storefront Screens & Features

| Screen / Feature | Route / Identifier | Description |
|---|---|---|
| **Home Page** | `#/` | Dynamic hero with brand tagline, quick category selector strip, featured essentials grid, limited-time flash sale countdown timer banner, verified rider testimonials, value propositions, and rider's club newsletter. |
| **Shop / All Products** | `#/shop` | Full catalog grid with multi-faceted filtering: category selector, minimum/maximum price range inputs, minimum rating filter (4★, 4.5★), in-stock only toggle, sorting (Featured, Price Low-High, Price High-Low, Rating, Name A-Z), and active filter removal pills. |
| **Product Categories** | `#/categories` | Dedicated visual category browser displaying Helmets, Jackets, Gloves, Boots, and Accessories with high-resolution imagery, subcategory tags, product count, and one-click direct shop exploration. |
| **Product Details** | `#/product/:id` | Breadcrumbs, high-resolution interactive gallery with thumbnail previews, optical certification tags, rating stars with review counters, size & color variant chips, real-time stock indicator, quantity adjuster, Add to Cart, Buy Now, and Wishlist toggles. |
| **Specifications & Reviews** | `#/product/:id#reviews` | Technical specifications table (ECE 22.06 standards, shell composition, weight, armor rating), 5-star customer review breakdown bar chart, verified customer feedback, and an interactive review submission form. |
| **Wishlist** | `#/wishlist` | Dedicated saved-gear list with one-click Add to Cart, product removal, and full list clearance. |
| **Shopping Cart** | `#/cart` | Full cart view with variant info, live quantity controls, item removal, working promo code engine (`RIDE10`, `DREAM1000`, `FIRST500`), free shipping progress calculation, and itemized subtotal breakdown. |
| **Checkout Flow** | `#/checkout` | 5-step express checkout: customer contact info, delivery address entry, shipping method selection (Standard free above ₹999 vs Express 24h air), payment selection (UPI / QR, Card, Net Banking, COD), and order summary. |
| **Order Confirmation** | `#/order-confirmation/:id` | Verified payment receipt, generated Order ID (`DM-XXXXX`), customer delivery summary, itemized receipt, estimated arrival dates, and direct link to live tracking. |
| **Live Order Tracking** | `#/track` or `#/track/:id` | Real-time carrier tracking engine. Enter any order ID to inspect the 5-stage interactive timeline (Placed ➔ Confirmed & Packed ➔ In Transit ➔ Out for Delivery ➔ Delivered) with carrier name and AWB number. |
| **Customer Account** | `#/account` | Customer hub containing Order History, Profile Editor, Address Book Manager (add/edit/delete default addresses), and Saved Wishlist. |
| **Company & Policy Pages** | `#/about`, `#/contact`, `#/faq`, `#/privacy`, `#/terms`, `#/returns`, `#/shipping` | Comprehensive content including our track heritage, contact form, FAQ accordion, 7-day return policy, and domestic shipping guidelines. |

---

## 🛡️ Admin Dashboard — Complete A–Z Screens

Navigate to `#/admin` to manage the entire store operations:

### 1. Overview Dashboard (`#/admin/dashboard`)
- **Key Metric Stat Cards**: Total Revenue, Total Orders, Total Products, Total Customers, Pending Orders, Completed Orders, Low Stock Alerts, Average Order Value (AOV).
- **Interactive Sales Trend Chart**: SVG chart toggleable between Daily sales and Monthly revenue trends.
- **Recent Orders Table**: Real-time order stream with customer contact, total amount, payment status, and quick inspection trigger.
- **Best-Selling Products**: Leaderboard ranking products by volume and revenue.

### 2. Product Management (`#/admin/products`)
- Full data table with thumbnail, SKU, category, price, discount, stock units, and active status.
- **Add & Edit Product Modal**: Create or modify title, category, pricing, stock levels, SKU, description, specs, image URLs, and homepage feature toggle.
- **Delete Product**: Modal confirmation dialog preventing accidental deletion.

### 3. Category Management (`#/admin/categories`)
- Category directory showing slug, icon symbol, subcategories, associated products count, and status.
- Add category form with banner image URL, description, and subcategories.

### 4. Order Management & Invoices (`#/admin/orders`)
- Status filter tabs: All Orders, Pending, Confirmed, Processing, Shipped, Delivered.
- **Order Inspector**: View customer info, delivery address, payment mode, and line items.
- **Order Status Updater**: Update orders across stages (Pending ➔ Confirmed ➔ Processing ➔ Shipped ➔ Delivered).
- **Printable Tax Invoice Generator**: Generates clean, GST-compliant print-ready invoices (`INV-DM-XXXXX`) with store GSTIN, customer details, itemized HSN codes, tax breakdown, and company seal.

### 5. Customer Directory (`#/admin/customers`)
- Customer table with email, phone, location, order count, total lifetime spend, and loyalty tag (VIP Rider, Repeat, First-time).
- Customer Profile Modal with complete order history and average basket spend.

### 6. Marketing & Promotions
- **Banner Management (`#/admin/banners`)**: Schedule and toggle desktop & mobile promotional banners, CTA buttons, and destination links.
- **Flash Sales & Deals (`#/admin/flashSales`)**: Configure flash drops, discounts, countdown timers, and track claimed units.
- **Coupon Management (`#/admin/coupons`)**: Create promo codes with percentage or fixed discount, minimum order threshold, maximum discount cap, usage limits, and expiry dates.

### 7. Business & Sales Analytics (`#/admin/analyticsBusiness`)
- Gross revenue tracking, AOV, gross margin %, and category-wise revenue distribution.
- One-click **Export Financial Report (CSV)** for accounting and spreadsheet analysis.

### 8. Website Visitor Analytics (`#/admin/analyticsVisitors`)
- Visitor statistics: total visitors, unique visitors, page views, average session duration, bounce rate.
- Device breakdown (Desktop vs Mobile vs Tablet) and Traffic sources (Direct, Organic, Social, Referral).
- Top visited pages and geographical distribution across cities and states.

### 9. Customer Analytics (`#/admin/analyticsCustomers`)
- Customer Lifetime Value (CLV: ₹14,850), repeat purchase rate (34.6%), and cohort segmentation (VIP Loyalists, Repeat Buyers, First-Time Customers, At-Risk).

### 10. Reviews & Testimonials Moderation (`#/admin/reviews`)
- Filter customer submissions by status: Pending, Approved, Rejected.
- Moderate reviews with single-click Approve / Reject / Delete controls. Approved reviews instantly appear on the public product page.

### 11. Security, RBAC & Audit Trail (`#/admin/security`)
- Role-Based Access Control (Super Admin, Store Manager, Support Agent).
- Authorized operator management.
- Real-time audit logs recording every action, user, timestamp, and IP address.

### 12. System Settings (`#/admin/settings`)
- General store details (Brand name, support email, phone, GSTIN, warehouse address).
- Shipping & Tax rates (Free shipping minimum, standard shipping fee, express fee, GST %).
- Payment gateway toggles (Razorpay, COD, Stripe).

---

## 🔌 Backend & API Integration Architecture

When connecting Dream Moto to your production backend server (Node.js/Express, Python/FastAPI, Go, or Java/Spring), map the following RESTful / GraphQL endpoints:

### 1. Authentication & RBAC
- `POST /api/auth/login` — Customer and admin login (returns JWT bearer token).
- `POST /api/auth/register` — New customer registration.
- `GET /api/auth/me` — Verify session and retrieve user permissions.

### 2. Products & Inventory
- `GET /api/products` — List catalog with pagination, search, category, and price query parameters.
- `GET /api/products/:id` — Single product details with variants, inventory, and specs.
- `POST /api/admin/products` — Admin create product (enforces `catalog_write` permission).
- `PUT /api/admin/products/:id` — Admin update product.
- `DELETE /api/admin/products/:id` — Admin delete product.

### 3. Orders & Checkout
- `POST /api/orders` — Create order, reserve inventory, and initialize payment intent.
- `GET /api/orders/:id` — Retrieve order and real-time courier tracking stages.
- `PUT /api/admin/orders/:id/status` — Admin update fulfillment stage.

### 4. Payments Integration
- **Razorpay**: Initialize `RazorpayCheckout` with Order ID and API key. Listen to `order.paid` webhook to mark payment status as `Paid`.
- **UPI QR**: Dynamic UPI intent generation via VPA.
- **Stripe**: `POST /api/checkout/create-session` for international cards.

### 5. Third-Party Courier Tracking
- Webhooks from BlueDart / Delhivery / Shiprocket listening to `shipment.scanned` and `shipment.delivered` to update the tracking timeline automatically.

### 6. Analytics Integration
- Replace demo analytics in `store-data.js` by embedding your Google Analytics 4 tracking tag (`G-XXXXXXXXXX`) or Plausible script in `index.html`.
