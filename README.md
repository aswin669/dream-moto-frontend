# D-Zone, Dream Moto and Decore Dreams

Three online stores run from one backend and one admin panel:

| Store | Address (production) | Local |
| --- | --- | --- |
| D-Zone (parent store) | `/` | http://localhost:3001/ |
| Dream Moto (riding gear) | `/dream-moto-store` | http://localhost:3001/dream-moto-store |
| Decore Dreams (home decor) | `/dream-decore` | http://localhost:3001/dream-decore |
| Admin panel | `/admin` | http://localhost:3001/admin |
| Partner (influencer) programme | `/affiliate` | http://localhost:3001/affiliate |

The three stores share one product list and one stock count. A product can be shown on one, two or all three stores. Orders from all stores land in one admin.

**Contents**
1. [How it fits together](#1-how-it-fits-together)
2. [Setting up on your computer](#2-setting-up-on-your-computer)
3. [Deploying](#3-deploying)
4. [First login and admin users](#4-first-login-and-admin-users)
5. [Store settings](#5-store-settings)
6. [Categories and subcategories](#6-categories-and-subcategories)
7. [Products](#7-products)
8. [Stock (inventory)](#8-stock-inventory)
9. [How a customer places an order](#9-how-a-customer-places-an-order)
10. [Handling orders in the admin](#10-handling-orders-in-the-admin)
11. [Payments (Razorpay)](#11-payments-razorpay)
12. [Delivery (Shiprocket)](#12-delivery-shiprocket)
13. [Customers, deals, influencers and reports](#13-customers-deals-influencers-and-reports)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. How it fits together

```
dream-moto-frontend  (this repo, Next.js)       dzone-backend  (Fastify + Prisma)
  ├─ D-Zone store                ──────────►      REST API  /api/...
  ├─ Dream Moto store                               │
  ├─ Decore Dreams store                            ▼
  ├─ Admin panel                                  PostgreSQL (Neon in production)
  └─ Partner programme pages                      Razorpay · Shiprocket · Cloudinary · SMTP
```

| Part | Repo | Hosted on |
| --- | --- | --- |
| Website and admin | `dream-moto-frontend` (this repo) | Vercel |
| API | `dzone-backend-sg` (Singapore) | Render (`https://dzone-backend-sg.onrender.com`) |
| Database | — | Neon PostgreSQL |

Store codes used everywhere (API, settings, permissions): `d-zone`, `dream-moto`, `dream-decore`.

Technical guides for each part of the system are in `dzone-backend/docs/04-implementation-guides/`. The full API list is in `dzone-backend/docs/API_REFERENCE.md`.

---

## 2. Setting up on your computer

### What you need
- **Node.js 20 or newer** and **pnpm** (`npm install -g pnpm`) for the backend. The frontend uses npm.
- **PostgreSQL 15 or newer**. The easiest way is Docker Desktop.
- Git.

### 2.1 Backend

```bash
git clone https://github.com/aswin669/dzone-backend.git
cd dzone-backend
pnpm install
cp .env.example .env
```

**Start a local database** (Docker):

```bash
docker run -d --name dzone-postgres -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=dzone_dev postgres:16
```

**Edit `.env`.** The defaults work for local use. The ones that matter:

| Variable | Local value | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/dzone_dev?schema=public` | Never point this at the production database while developing. |
| `JWT_SECRET` | any long random string | |
| `PORT` | `4000` | |
| `PUBLIC_BASE_URL` | `http://localhost:4000` | Used for links to uploaded images. |
| `CORS_ORIGIN` | `*` locally | In production, the website address, e.g. `https://your-site.vercel.app`. |
| `FRONTEND_URL` | `http://localhost:3001` | Used in emails (password reset and similar). |
| `CLOUDINARY_*` | optional | Without them, uploaded images are saved in the `uploads/` folder. |
| `SMTP_*` | optional | Without them, emails are not sent (they are logged as skipped). |
| `RAZORPAY_*` | optional | Online payments stay off until set. See [section 11](#11-payments-razorpay). |
| `SHIPROCKET_*` | optional | Courier booking stays manual until set. See [section 12](#12-delivery-shiprocket). |

Every variable is explained in `.env.example`.

**Create the tables and demo data:**

```bash
pnpm exec prisma migrate deploy   # creates all tables
pnpm prisma:seed                  # roles, admin users, demo categories and products
pnpm dev                          # API on http://localhost:4000
```

Check it: http://localhost:4000/health shows `{"status":"ok"}`.

The seed creates these logins. The admin panel cannot change a password yet, so on any shared or production database set your own with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before seeding.

| Who | Email | Password |
| --- | --- | --- |
| Super admin (everything) | `admin@dzone.local` | `Admin@123456` |
| Store manager | `manager@dzone.local` | `Manager@123456` |

You can choose the super admin's email and password by setting `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before running the seed.

> **Do not run the seed against the production database** unless you mean to: it creates the logins above with known passwords. To make the first admin on production, run it once with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` set to your own values, then delete the demo manager and demo data in the admin.

### 2.2 Frontend (this repo)

```bash
git clone https://github.com/aswin669/dream-moto-frontend.git
cd dream-moto-frontend
npm install
```

Create `.env.local`:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
# The public website address, no trailing slash. Used for canonical links, the
# sitemap and search-engine structured data. Optional in `npm run dev` (falls back
# to http://localhost:3001); `npm run build` fails without it.
NEXT_PUBLIC_SITE_URL=http://localhost:3001
# Optional, only for the captcha on the partner application form:
# NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
```

```bash
npm run dev          # http://localhost:3001
```

> **Note:** the Dream Moto and Decore Dreams stores are plain JavaScript files (`public/moto/app.js` and `public/decore/app.js`). They have the API address written in them (`const API_BASE_URL = 'https://dzone-backend-sg.onrender.com'`) and do not read `.env.local`. To test those two stores against your local backend, change that line in both files to `http://localhost:4000` while you work, and change it back before committing. The admin, the D-Zone store and the partner pages use `.env.local`.

### 2.3 Tests (backend)

```bash
pnpm docker:test:up      # separate test database on port 5433
pnpm test:e2e            # all end-to-end tests
pnpm docker:test:down
```

Frontend checks: `npx tsc --noEmit -p .` and `npm run build`.

---

## 3. Deploying

Both apps deploy automatically when you push to the `main` branch.

| App | What happens on push to `main` |
| --- | --- |
| Backend (Render) | Installs, builds, then on start runs `prisma migrate deploy` (applies new database changes to production) and starts the API. If a migration fails, the new version does not start. |
| Frontend (Vercel) | Builds and publishes the website. |

**Safe order for a release:**
1. Back up the Neon database (or create a Neon branch) if the release changes the database.
2. Push the backend first and wait until it is live (`/health` answers).
3. Then push the frontend.

Production settings are entered in each host's dashboard, never committed:
- **Render:** service `dzone-backend` → **Environment**. After changing values, choose **Save and deploy**.
- **Vercel:** project → **Settings → Environment Variables** (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`), then redeploy. Set `NEXT_PUBLIC_SITE_URL` to the production address (e.g. `https://your-domain.com`) for **both Production and Preview**: builds fail without it, and preview pages then point search engines at the real site.

The Render free plan sleeps when idle. The first request after a pause takes about a minute, and payment and courier webhooks arrive late. A paid instance is recommended once you take real orders.

---

## 4. First login and admin users

1. Open `/admin` and sign in with the super admin login.
2. The **store switcher** at the top chooses which store you are looking at: one store, or all stores together. Lists, reports and new items follow it.
3. Passwords cannot be changed in the admin yet. To replace a login, create a new admin user (below) and set the old one to **Inactive**.

### Adding admin users and roles
**Settings → RBAC tab.**

- **Roles** are sets of permissions, such as `catalog.read`, `catalog.write`, `orders.update` and `orders.refund`. "Super Admin" has everything.
- **Users** each have one role and, optionally, **allowed stores**. A user limited to `dream-decore` sees only Decore Dreams products, orders and customers, and gets "not allowed" for the others. Leave allowed stores empty for access to all stores.
- The RBAC tab also shows the **audit log** (who changed what) and **login history**.

Example: a packing person for Dream Moto gets a role with `orders.read` and `orders.update`, and allowed stores = `dream-moto`.

---

## 5. Store settings

**Settings → Store tab.** Pick the store with the selector at the top, change values, and click **Save**. Each store has its own settings.

| Setting | What it does |
| --- | --- |
| Store name, tagline | Shown on the store and on invoices. |
| Free shipping threshold | Orders at or above this amount pay no delivery fee. Defaults: D-Zone and Dream Moto ₹999, Decore ₹2,499. |
| Standard shipping fee | Delivery fee below the threshold. Defaults: ₹99, and ₹199 for Decore. |
| Tax %, GSTIN | Printed on invoices. |
| Payment options | Which methods the store offers. |
| Default courier package | Weight and box size used for courier booking when a product has none. Default: 500 g in a 20 × 15 × 10 cm box. |
| Social links | Shown in the store footer. |

---

## 6. Categories and subcategories

**Admin → Categories.**

Categories organise products on each store (for example *Helmets*, *Riding Jackets*, *Lamps*). A category can have **subcategories** (for example *Helmets → Full Face, Modular*).

### Add a category
1. Click **Add category**.
2. Fill in:
   - **Name**, such as `Helmets`. The **slug** (`helmets`) is filled in for you; it is the category's address on the store.
   - **Storefronts:** tick the stores this category appears on.
   - **Status:** *Active* to show it; *Inactive* to hide it while you prepare it.
   - **Visible on storefront:** untick to keep it out of the store menus.
   - **Sort order:** smaller numbers show first.
   - Optional: icon, image, banner image, description and SEO title.
3. Click **Save**.

### Add a subcategory
In the category list, click **Add subcategory** (the + button) on the parent category row. Fill in a name and save. Subcategories appear under their parent in the list and use the parent's storefronts.

### Edit or delete
- Use the row's edit button to change any field.
- **A category that still has products cannot be deleted.** Move those products to another category first (a product counts if it is filed under the category on any store). Deleting an empty category also deletes its subcategories.
- Each store has its own categories. Tick only the store the category belongs to (for example a D-Zone category ticks D-Zone only).

---

## 7. Products

**Admin → Products.**

### Add a product
Click **Add product** and fill in the form.

**Where it shows**
- **Storefront visibility:** tick each store that should sell it (D-Zone, Dream Moto, Decore Dreams). Stock is shared: selling one on any store reduces the same count.
- **Category** and **subcategory, per store:** each ticked store gets its own category and subcategory pickers, listing only that store's categories. The same product can sit in *Helmets* on Dream Moto and in *Gifts* on D-Zone. A product shows on a store only when you tick that store.

**Basics**
- **Name**. The **slug** (the product's address) and **SKU** (your stock code) are filled in for you; you can change them. SKUs must be unique.
- **Price** and **Old price**. The old price is shown crossed out as a discount; leave it empty for no discount.
- **Status:** *Active* (on sale), *Draft* (hidden, still being prepared) or *Archived* (retired).
- **Badge tag**, such as `NEW` or `HOT`, and the **Featured**, **Bestseller** and **New arrival** switches, which decide the store's home-page sections.

**Images:** up to 4. The first is the main image. Upload files or paste image links.

**Details**
- Description, sizes and colours (separated by commas), and specifications as rows of name and value (such as `Material | Carbon fibre`).
- Weight and dimensions, shown to customers.
- **Shipping (courier):** packed weight in grams and box length, width and height in cm. Used to book the courier. Leave empty to use the store's default package.
- SEO title and description.

**Stock**
- A simple product has one **stock** number.
- **Variants** are for products sold in several sizes or colours. Add one row per combination (size, colour, its own SKU, optional own price, stock). The product's total stock is then the sum of the variants.

Click **Save**. The product appears on the ticked stores right away if its status is Active.

### Other product tools
- **Search and filter** by store, category and status.
- **Edit** a product to change anything. **Archive** it to stop selling without losing its order history.
- **Bulk storefronts:** tick several products and add them to, or remove them from, a store in one go.

---

## 8. Stock (inventory)

**Admin → Inventory.** There are three tabs.

| Tab | Use it to |
| --- | --- |
| **Stock** | See low-stock and out-of-stock products (the threshold is adjustable), and adjust stock. Every adjustment asks for a reason, such as *received*, *damaged* or *correction*. |
| **Ledger** | See every stock movement: orders, cancellations, refunds with restock, and manual changes, with who made them and when. |
| **Reconcile** | Check that stored stock matches the ledger and fix differences. |

Stock changes automatically when:
- **an order is placed:** stock goes down. An order can't be placed if stock is short.
- **an order is cancelled** (by the customer, by an admin, or because an online payment never arrived): stock goes back up.
- **a refund marks items as returned to stock:** stock goes back up.

---

## 9. How a customer places an order

1. **Browse** a store and click **Add to cart**. Signed-in customers keep their cart across devices; guests' carts are kept in the browser.
2. Open the cart and click **Checkout**.
3. Fill in name, email, phone, address and **pincode**.
   - As the pincode is typed, the store says whether it delivers there and roughly how fast (once Shiprocket is connected).
   - **Cash on delivery** is turned off for pincodes where couriers don't collect cash.
4. Optional: enter a **coupon code**. A link from an influencer (`?ref=CODE`) is remembered and credited automatically.
5. Choose **Online** (card, UPI or netbanking through Razorpay) or **Cash on delivery**, and click **Place order**.
   - **Online:** the Razorpay window opens. After paying, the order shows as paid. If the customer closes the window, the order waits, and **Pay now** on the order lets them pay later. Unpaid online orders are cancelled after 60 minutes and their stock released.
   - **COD:** the order is confirmed immediately and paid on delivery.
6. The customer gets an **order number** (one series per store: `DZ-…` for D-Zone, `DM-…` for Dream Moto, `DD-…` for Decore Dreams). A cart with products from several stores becomes one order per store under one checkout.
7. **Tracking:** the store's **Track order** page, or **My account → Orders**, shows the status, courier, AWB, a link to the courier's tracking page, and five stages: placed → packed → in transit → out for delivery → delivered.

Delivery fee: the store's standard fee, or free at or above the threshold ([section 5](#5-store-settings)).

---

## 10. Handling orders in the admin

**Admin → Orders.** Filter by store, status and payment, search by order number or customer, and **Export CSV** for a date range. Click **View** to open an order.

### Order statuses

```
PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED
                 └──────────────→ CANCELLED (any time before the courier has it)
```

| Status | Meaning |
| --- | --- |
| Pending | Online order waiting for payment. |
| Confirmed | Placed (COD) or paid (online); ready to pack. |
| Processing | Packed, courier booked. |
| Shipped | With the courier. |
| Delivered | Received by the customer. Influencer commission starts its waiting period. |
| Cancelled | Stock returned; a paid order gets a refund queued. |

### Daily routine
1. Open **Confirmed** orders.
2. **Book the courier** in the order's **Shipment** panel ([section 12](#12-delivery-shiprocket)). Or tick several orders in the list and click **Ship selected**.
   - Without Shiprocket, type the courier and AWB under **Fulfilment** and set the status by hand.
3. Print the **label**, pack and hand over the parcel.
4. With Shiprocket, the order moves to **Shipped** and **Delivered** on its own as the courier scans it. COD orders become **Paid** on delivery.

### Inside an order
- **Customer and address**, the items, and totals (subtotal, discount, delivery, total).
- **Invoice PDF:** the first download gives the order its invoice number (one series per store).
- **Fulfilment:** change status, payment status, courier, AWB and tracking stage by hand. Choosing **Cancelled** asks for a reason, returns all stock, and queues a refund if the order was paid.
- **Refunds:**
  1. **Issue refund:** enter the amount, the reason, and optionally which units go back to stock.
  2. **Process:** pay it out through Razorpay (for online payments) or record a manual payout (bank transfer, UPI or cash) with a reference.
  3. The refund shows Razorpay's result. If it says **refund failed**, pay the customer manually.
- **Timeline:** every status change, payment and refund, and who did it.

---

## 11. Payments (Razorpay)

Online payments are off until the three Razorpay keys are set on the backend.

**Set up**
1. In the Razorpay dashboard (**Test Mode** first), go to **Account & Settings → API Keys → Generate Key**.
2. Go to **Account & Settings → Webhooks → Add**:
   - URL: `https://dzone-backend-sg.onrender.com/api/payments/razorpay/webhook`
   - Secret: a long random string you make up.
   - Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `refund.failed`.
3. In Render → **Environment**, add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`, then **Save and deploy**.
4. Check: `https://dzone-backend-sg.onrender.com/api/payments/config` shows `"enabled":true`.

**Test** (Test Mode, no real money)
- UPI `success@razorpay` (pays) and `failure@razorpay` (fails).
- Card `5267 3181 8797 5449` or `4111 1111 1111 1111`, any future date and any CVV.

Then check that orders turn **Paid**, that failed payments can be retried with **Pay now**, and that refunds from the admin appear in Razorpay.

**Go live**
1. Once Razorpay has activated your account, switch the dashboard to **Live Mode**.
2. Generate live keys and create a **separate live webhook** with a new secret.
3. Make sure **Payment capture** is set to automatic in Live Mode.
4. Replace the three values in Render and **Save and deploy**.
5. Make a small real payment and refund it.

If a webhook is missed, the backend asks Razorpay about unpaid payments every 10 minutes and records them anyway.

---

## 12. Delivery (Shiprocket)

Courier booking is manual until the Shiprocket settings are on the backend.

**Set up**
1. In Shiprocket: complete KYC, add and verify the **pickup address** (note its nickname exactly), recharge the **wallet**, and set up COD remittance.
2. Go to **Settings → Additional Settings → API Users → Add New API User**. Use an email different from your main login (a Gmail alias such as `you+api@gmail.com` works), select **all modules**, and leave **Allowed IPs** empty. The password is emailed to that address.
3. In Render → **Environment**, add these, then **Save and deploy**:

   | Key | Value |
   | --- | --- |
   | `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD` | the API user |
   | `SHIPROCKET_PICKUP_LOCATION` | pickup address nickname, exactly as in Shiprocket |
   | `SHIPROCKET_PICKUP_PINCODE` | pickup address pincode |
   | `SHIPROCKET_WEBHOOK_TOKEN` | a long random string you make up |

4. In Shiprocket, go to **Settings → Additional Settings → Webhooks**:
   - URL: `https://dzone-backend-sg.onrender.com/api/logistics/tracking-hook`
   - Token: the same value as `SHIPROCKET_WEBHOOK_TOKEN`.
5. Check: `https://dzone-backend-sg.onrender.com/api/shipping/serviceability?pincode=560001` shows `"checked":true`.

**Booking a parcel** (order → **Shipment** panel)

| Button | What it does |
| --- | --- |
| **Create shipment** | Sends the order to Shiprocket with the package weight and box size (suggested from the products; you can change them), and lists couriers with price and days. COD orders only list couriers that collect cash. |
| **Book courier** | Uses the selected courier (the recommended one is preselected). Gets the AWB, schedules pickup and creates the label. The order becomes **Processing**. Your Shiprocket wallet is charged. |
| **Label / Manifest / Shiprocket invoice** | Opens the PDF. |
| **Cancel booking** | Only before pickup. The order stays as it is and can be booked again. |
| **Refresh tracking** | Gets the latest courier status now. |

- **Bulk:** in the orders list, tick orders (Confirmed or Processing, not yet booked, COD or paid), click **Ship selected**, and get one combined label.
- **Tracking** updates arrive by webhook. Parcels with no update for 6 hours are re-checked every hour.
- **Returns (RTO):** if the courier returns a parcel, admins get a notification. When it arrives, check the goods and cancel the order, which returns the stock and refunds a paid order.
- Shiprocket has no test mode: test by booking a real parcel and cancelling it before pickup.

---

## 13. Customers, deals, influencers and reports

| Admin page | What it's for |
| --- | --- |
| **Customers** | Registered customers, their orders and total spent. |
| **Flash Sales & Deals** | Timed sales with a discount on selected products, per store. |
| **Influencers → Applications** | People apply at `/affiliate/apply`. Review the application, ask for more information, approve (this creates the influencer with a referral code) or reject. Applicants are emailed at each step. |
| **Influencers → Influencers, Referral Tracking** | Each influencer's link (`?ref=CODE`), clicks and orders. |
| **Influencers → Coupon Codes** | Discount **coupons** (percentage or fixed amount, minimum order, usage limits, dates). A coupon can be linked to an influencer so its orders earn them commission. |
| **Influencers → Commissions** | Commission per referred order. It waits until the order has been delivered for the return window (`AFFILIATE_LOCK_DAYS`, default 7 days), then can be approved. Cancelled or refunded orders reverse it. |
| **Influencers → Payouts** | Pay approved commissions and record the payment reference. |
| **Reports / Dashboard** | Sales, orders, best sellers and store comparison, for one store or all. |

---

## 14. Troubleshooting

| Problem | What to check |
| --- | --- |
| Admin says "session expired" or keeps asking to sign in | Sign in again. If it keeps happening in production, `JWT_SECRET` may have changed on Render (it signs everyone out). |
| "Not allowed for this storefront" | The admin user's **allowed stores** don't include that store (Settings → RBAC). |
| Product doesn't show on a store | Status must be **Active**, that store must be ticked under storefront visibility, and its category must be Active and visible on that store. |
| "Insufficient stock" at checkout | Stock (or that variant's stock) is lower than the quantity. Adjust it in Inventory. |
| Images don't upload in production | Set the `CLOUDINARY_*` variables on Render. Render's disk is wiped on each deploy, so local `uploads/` don't survive there. |
| Emails aren't sent | Set the `SMTP_*` variables. For Gmail, use an **app password**, not your normal password. |
| Online payment button says unavailable | The Razorpay keys aren't set, or are mistyped, on Render. |
| Paid in Razorpay but the order still says Pending | The webhook URL or secret is wrong. The backend's 10-minute check should still mark it paid. |
| Shipment panel says Shiprocket is not connected | One of the `SHIPROCKET_*` variables is missing on Render. |
| Website shows errors after a release | Check that the backend deploy finished on Render (`/health`) before the frontend went live. |
| First page load is very slow | The Render free plan was asleep. It wakes in about a minute. |

For anything else, check the backend logs in Render (service → **Logs**) and the guides in `dzone-backend/docs/04-implementation-guides/`.

---

## D-Zone shop

On the D-Zone home page, the **All Products in One Place** banner, the **Shop on D-Zone** button and the **Shop** menu link open the D-Zone shop. Only products you ticked for D-Zone, and filed under a D-Zone category, appear there. It uses the same cart and checkout as the rest of D-Zone.

The shop opens on a marketplace-style page. Each part fills itself from the admin:

| In the shop | Comes from |
| --- | --- |
| Banner carousel | Banners for the D-Zone store, under **Marketing → Flash Sales & Deals**. Until you add one, three built-in D-Zone slides show (riding gear, home essentials, lighting and decor) and open the product list. |
| **Shop by category** | D-Zone categories that have at least one product, in their sort order. The tile shows the category image, or its icon. |
| **Today's best deals** | Products whose price is below their old price, biggest saving first. |
| **Top picks for you** | Products marked **Featured**; the best rated when none are. |
| **Shop by price** | Up to four "Under ₹N" tiles, picked to suit your prices. |
| **Best of …** rows | The three D-Zone categories with the most products. |
| **Bestsellers** / **New arrivals** | Products marked **Bestseller** / **New arrival** (the newest products when none are marked). |

Changes show within a minute. Picking a category, searching, a price tile or **View all** switches to the product list: categories and price on the left, sorting, and product details with **Add to Cart**. **All** in the category strip goes back to the marketplace page. The main-site footer is at the bottom.

The backend serves the marketplace page in one call: `GET /api/home?store=d-zone`.
