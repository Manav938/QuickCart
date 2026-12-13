# QuickCart — Complete Project Workflow & Architecture Documentation

**Project Name:** QuickCart  
**Tagline:** Shop smarter. Spend better.  
**Architecture:** Full-Stack MERN (MongoDB, Express.js, React, Node.js) with Real-Time Socket.IO Events  

---

## 1. Project Overview

**QuickCart** is a full-stack grocery e-commerce and budget-aware basket planning platform designed around transparent unit pricing, live local inventory validation, role-based store operations, and end-to-end order fulfillment.

The system serves three distinct user roles through dedicated interfaces:
1. **Customer** — Browses aisles, checks delivery availability by pincode, compares unit prices, plans budget-constrained baskets (**Smart Basket**), manages shopping lists and wishlists, checks out with online or cash payment, and tracks orders in real time.
2. **Admin (Store Manager)** — Manages products, categories, inventory stock levels, promotional coupons, incoming orders, delivery partner assignments, customer records, and live sales analytics.
3. **Delivery Partner** — Views assigned pickup and delivery orders, updates pickup and transit statuses, completes deliveries, and triggers real-time customer status updates.

### Implemented vs. Planned Functionality

| Capability | Status | Implementation Notes |
|---|---|---|
| Customer catalog, search, filters, sorting, unit pricing | Implemented | `/shop`, `/category/:slug`, `/product/:id` |
| Delivery location pincode availability check | Implemented | `ServiceArea` model + `GET /api/delivery/check` |
| Persistent Cart, Wishlist, Addresses, Shopping Lists | Implemented | Stored per user in MongoDB |
| Smart Basket budget-aware planner | Implemented | `POST /api/smart-basket/generate` + saved baskets |
| Monthly Spend Ledger & Cart Unit-Price Value Swaps | Implemented | `GET /api/account/budget-summary` + `/cart` swaps |
| Online Payment (UPI QR / Card / External Gateway Hook) & COD | Implemented | `POST /api/payments/create-session` & `/verify` |
| 6-Stage Order Lifecycle & Real-Time Socket.IO Tracking | Implemented | `Order` model + Socket.IO `order:updated` |
| Admin Dashboard, Product/Category/Coupon/Inventory CRUD, Analytics | Implemented | `/admin/*` protected by `requireAdmin` |
| Delivery Partner Assignment & Fulfillment Portal | Implemented | `/delivery` protected by `requireDelivery` |
| Automated Password Reset Email Delivery (SMTP) | Planned | Returns HTTP `501` locally; logged-in users change password via `/account/profile` |
| Live Map / GPS Rider Location Tracking | Planned | Not simulated; tracking uses verified server status transitions over Socket.IO |

---

## 2. Customer Workflow

Customers can browse the storefront as guests and sign in when saving items to MongoDB or placing an order.

### Step-by-Step Customer Flow

1. **Application Entry & Authentication**
   - Customer opens the React application (`/`).
   - Guest users can browse the homepage, search products, view product details, check delivery availability, and generate Smart Baskets.
   - To persist carts, wishlists, shopping lists, addresses, or place orders, the Customer registers (`/register` → `POST /api/auth/register`) or signs in (`/login` → `POST /api/auth/login`).
   - On authentication, a signed JWT token (`7d` expiry) is issued and stored in `localStorage` under `quickcart_token`.

2. **Location Selection & Delivery Availability**
   - Customer clicks **Select location** in the navigation bar ([Navbar.jsx](file:///client/src/components/Navbar.jsx)) and enters a pincode (or selects a serviceable area shortcut).
   - System sends `GET /api/delivery/check?pincode=...` to verify the pincode against active `ServiceArea` records in MongoDB.
   - During `/checkout`, the selected or newly entered address pincode is automatically checked for serviceability and estimated delivery window.

3. **Homepage & Product Browsing**
   - Homepage (`/`) loads active categories (`GET /api/categories`) and products (`GET /api/products?limit=100&sort=popular`).
   - Displays editorial sections: **Hero**, **Shop by Aisle (Category Cards)**, **This Week's Picks**, **Best Value** (sorted by lowest unit price), **Best Sellers**, **Everyday Essentials**, and **Smart Basket Promotion**.

4. **Categories, Search & Filtering**
   - Customer searches via the top search bar or `/shop` input (`search` query parameter matching name, brand, category, description, and tags).
   - Customer filters by category (`/category/:slug` or `/shop` aisle pills), brand, minimum/maximum price, minimum rating, in-stock availability, active discounts, and everyday essentials, and sorts by popularity, price ascending/descending, best unit price, highest rating, discount, or newest.

5. **Product Details, Availability, Ratings & Reviews**
   - Customer opens `/product/:id` (`GET /api/products/:id`).
   - System displays images, brand, package unit, normalized unit price (`₹ / 100g`, `₹ / 100ml`, or `₹ / pc`), MRP discount percentage, live stock count, origin, ingredients, nutrition, storage instructions, comparable category alternatives, and frequently-bought-together items derived from historical orders.
   - Signed-in customers can submit 1–5 star ratings and written reviews (`POST /api/products/:id/reviews`), which recalculate `Product.rating` and `Product.reviewCount`.

6. **Cart, Wishlist & Coupons**
   - **Wishlist**: Customer toggles the heart icon on any product card or detail page (`POST /api/account/wishlist/:productId`) and manages saved items on `/wishlist` or `/account/wishlist` with one-click **Move to cart**.
   - **Cart**: Customer adds single items (`PUT /api/account/cart/items`) or batches from Smart Basket / Shopping Lists (`POST /api/account/cart/batch`), adjusts quantities (validated against live `Product.stock`), or removes items (`DELETE /api/account/cart/items/:productId`).
   - **Coupons**: On `/cart` or `/checkout`, customer views active coupons (`GET /api/coupons/active`) and validates codes (`POST /api/coupons/validate`) against expiry, usage limits, and minimum subtotal.
   - **Delivery Fee**: Orders with post-coupon subtotal `< ₹500` carry a flat `₹15` delivery fee; orders `>= ₹500` receive free delivery.

7. **Checkout & Payment Processing**
   - Customer navigates to `/checkout`, selects a saved address or creates a new address (`POST /api/account/addresses`), adds optional delivery instructions, and chooses a payment method:
     - **UPI (Online)**: Initializes a signed server payment session (`POST /api/payments/create-session`), opens the **QuickCart Pay** modal ([PaymentModal.jsx](file:///client/src/components/PaymentModal.jsx)) displaying the UPI QR scanner, session timer, and optional UTR entry, then verifies the payment token on `POST /api/payments/verify`. *(If external gateway keys are configured in `server/.env`, the system uses the configured online checkout gateway with HMAC-SHA256 verification.)*
     - **Card (Online)**: Validates card fields inside the payment modal and completes HMAC-SHA256 verified order creation.
     - **Cash on Delivery**: Places the order directly via `POST /api/orders` with `paymentStatus: 'Pending'`.

8. **Order Confirmation, Real-Time Tracking, History & Cancellation**
   - System generates a unique `orderNumber` (`QC-YYYY-XXXXXXXX`), atomically decrements `Product.stock`, increments `salesCount`, records `stockHistory`, clears `User.cart`, and redirects to `/order-success/:id`.
   - Customer opens `/orders/:id` to view the 6-stage progress bar, timestamped `statusHistory`, assigned delivery partner details, and receipt summary. Socket.IO (`join:order`) delivers live status updates without page reloads.
   - Customer views past orders on `/account/orders` (`GET /api/orders/my`), can **Reorder** items in one batch, or **Cancel** an order (`POST /api/orders/:id/cancel`) while in `Order Placed`, `Confirmed`, or `Preparing` status—restoring product stock and setting `paymentStatus` to `'Refunded'` if already paid online.

```mermaid
flowchart TD
    A[Customer Opens Storefront] --> B[Check Delivery Pincode / Select Location]
    B --> C[Browse Home, Categories, Search & Filters]
    C --> D[View Product Detail, Unit Price & Stock]
    D --> E{Action}
    E -->|Save| F[Add to Wishlist / Shopping List]
    E -->|Plan Budget| G[Build Smart Basket]
    E -->|Buy| H[Add to MongoDB Cart]
    F --> H
    G --> H
    H --> I[Apply Coupon & Review Value Swaps in Cart]
    I --> J[Checkout: Select/Add Address + Payment Method]
    J -->|Online Payment| K[Create Signed Session & Verify Payment]
    J -->|Cash on Delivery| L[Create Order Directly]
    K --> M[Order Confirmed & Stock Decremented]
    L --> M
    M --> N[Track Live Status via Socket.IO / Cancel or Reorder]
```

---

## 3. Admin Workflow

Admin capabilities live under `/admin/*` and are protected on both the client (`<ProtectedRoute admin>`) and the server (`requireAuth` + `requireAdmin`, returning HTTP `403` for non-admin accounts).

### Step-by-Step Admin Flow

1. **Admin Authentication**
   - Admin signs in via `/login` (or `POST /api/admin/login`). Accounts with `role: 'admin'` are routed to `/admin`.
2. **Overview Dashboard (`/admin`)**
   - Fetches `GET /api/admin/stats` for real-time KPIs computed from MongoDB: total gross revenue (excluding cancelled orders), average order value, active/total SKU counts, low-stock (`1–5` units) and out-of-stock (`0` units) alerts, and recent orders.
3. **Product Management (`/admin/products`)**
   - Lists active and hidden products (`GET /api/products?includeInactive=true`).
   - Creates (`POST /api/products`), updates (`PUT /api/products/:id`), and deletes (`DELETE /api/products/:id`) products—including pricing, MRP, package unit/amount/measure, stock, origin, and flags (`isActive`, `isEssential`, `isFeatured`, `isBestSeller`).
4. **Category Management (`/admin/categories`)**
   - Lists categories with product counts (`GET /api/admin/categories`).
   - Creates (`POST /api/admin/categories`), updates (`PUT /api/admin/categories/:id`, cascading category renames to matching `Product` documents), and deletes (`DELETE /api/admin/categories/:id`) categories.
5. **Inventory & Stock Management (`/admin/inventory`)**
   - Views all SKUs sorted by lowest stock first (`GET /api/admin/inventory`), filters by **All**, **Low stock**, or **Out of stock**, and updates stock quantities (`PATCH /api/admin/inventory/:id`).
   - Every adjustment appends an entry to `Product.stockHistory` and broadcasts `inventory:updated` over Socket.IO.
6. **Order & Delivery Assignment Management (`/admin/orders`)**
   - Filters orders by status and searches by order number, customer name, or phone (`GET /api/admin/orders`).
   - Updates order status (`PATCH /api/admin/orders/:id/status`); cancelling an order replenishes stock and marks paid orders as `Refunded`.
   - Fetches available delivery partners (`GET /api/admin/delivery-partners`) and assigns a partner to an order (`PATCH /api/admin/orders/:id/assign`), advancing the order to `Ready for Pickup` if still in pre-pickup states and notifying listeners via Socket.IO.
7. **Coupon & Discount Management (`/admin/coupons`)**
   - Views all coupons (`GET /api/coupons`), creates flat or percentage coupons (`POST /api/coupons`), pauses/activates coupons (`PUT /api/coupons/:id`), and deletes coupons (`DELETE /api/coupons/:id`).
8. **Customer Records & Sales Analytics (`/admin/analytics`)**
   - Displays revenue by category, order status distribution, top-selling products, daily sales timeline (`salesOverTime`), and registered customer spending summaries (`GET /api/admin/customers`).
9. **Service Area Administration (API)**
   - Admin endpoints `POST /api/delivery/areas` and `DELETE /api/delivery/areas/:id` manage serviceable pincodes in MongoDB.

---

## 4. Delivery Partner Workflow

Delivery partner operations live under `/delivery` and are protected by `<ProtectedRoute delivery>` on the frontend and `requireAuth` + `requireDelivery` on the backend.

### Step-by-Step Delivery Partner Flow

1. **Delivery Partner Authentication**
   - Delivery partner logs in via `/login` (`POST /api/auth/login`) with a `role: 'delivery'` account and is redirected to `/delivery`.
2. **View Assigned Orders**
   - Dashboard calls `GET /api/delivery/orders`, returning orders assigned to the signed-in partner (`assignedDeliveryPartner`) as well as unassigned orders in `Ready for Pickup` status.
   - Subscribes to Socket.IO (`order:created`, `order:updated`) so newly assigned deliveries appear automatically.
3. **Inspect Pickup & Customer Details**
   - Displays order number, current status, customer name, contact phone, full delivery address, payment method/status (`Paid` vs `Pending` cash collection), total amount, and itemized pickup checklist.
4. **Update Pickup & Delivery Status**
   - **Start Delivery**: For an order in `Ready for Pickup`, the partner clicks **Pick up & Start Delivery** (`PATCH /api/delivery/orders/:id/status` with `{ status: 'Out for Delivery' }`). If the order was unassigned, the system automatically claims it for that partner.
   - **Complete Delivery**: For an order in `Out for Delivery`, the partner clicks **Mark Delivered** (`PATCH /api/delivery/orders/:id/status` with `{ status: 'Delivered' }`).
   - System enforces valid state transitions (`Ready for Pickup` → `Out for Delivery` → `Delivered`), records timestamped `statusHistory` notes, marks pending COD payments as `Paid`, and emits `order:updated` to the customer's tracking room (`order:${orderId}`).

```mermaid
flowchart LR
    A[Delivery Partner Login] --> B[Load Assigned & Ready-for-Pickup Orders]
    B --> C[Verify Pickup Items & Customer Address]
    C --> D[Click: Pick up & Start Delivery]
    D --> E[Status -> Out for Delivery + Socket.IO Broadcast]
    E --> F[Deliver Groceries to Customer]
    F --> G[Click: Mark Delivered]
    G --> H[Status -> Delivered & Payment Marked Paid]
```

---

## 5. Backend Workflow (Request–Response Cycle)

1. **Frontend API Request**: React pages call domain modules in `client/src/api/*` (`authApi.js`, `productsApi.js`, `accountApi.js`, `ordersApi.js`, `deliveryApi.js`, `adminApi.js`), which delegate to `api()` in [apiClient.js](file:///client/src/api/apiClient.js). `api()` serializes JSON bodies and attaches `Authorization: Bearer <token>` from `localStorage`.
2. **CORS & Body Parsing**: Express (`server/src/app.js`) handles CORS with credentials and parses JSON payloads up to `1mb`.
3. **Routing**: Requests dispatch to modular Express routers (`/api/auth`, `/api/account`, `/api/products`, `/api/smart-basket`, `/api/coupons`, `/api/orders`, `/api/payments`, `/api/delivery`, `/api/admin`).
4. **Middleware Execution**:
   - `optionalAuth`: Attaches `req.user` if a valid Bearer JWT is present without blocking guests.
   - `requireAuth`: Verifies JWT signature using `JWT_SECRET`, loads the user without `passwordHash`, or returns `401`.
   - `requireAdmin` / `requireDelivery`: Enforces role-based access (`403` if unauthorized).
   - `validateObjectIdParam`: Validates MongoDB ObjectId syntax (`400` on malformed IDs).
5. **Controller Logic**: Controllers execute server-side business rules (unit price computation, Smart Basket multi-pass scoring, atomic `findOneAndUpdate` stock decrement with rollback, coupon validation, HMAC-SHA256 payment signature verification).
6. **Database Operations**: Mongoose models persist and query data in local MongoDB (`mongodb://127.0.0.1:27017/quickcart`).
7. **Response & Real-Time Broadcast**: Controllers return structured JSON (`{ success: true, ... }`) and emit Socket.IO events (`order:created`, `order:updated`, `inventory:updated`) via `req.app.get('io')`.
8. **Error Handling**: Unmatched routes pass through `notFound` (`404`), and thrown/forwarded errors pass through `errorHandler` (mapping Mongoose `ValidationError` to `400` and duplicate key `11000` to `409`/conflict message).

---

## 6. Order Processing Workflow

Every order tracks its current `status` alongside an append-only `statusHistory` array (`{ status, timestamp, note }`).

### Implemented Order Statuses & Transitions

1. **`Order Placed`** — Initial status for Cash on Delivery orders created via `POST /api/orders`.
2. **`Confirmed`** — Initial status when online payment is verified via `POST /api/payments/verify`, or updated manually by Admin.
3. **`Preparing`** — Store staff collects and packs items (updated by Admin).
4. **`Ready for Pickup`** — Order is packed and ready for rider pickup (updated by Admin or automatically set when Admin assigns a delivery partner from pre-pickup states).
5. **`Out for Delivery`** — Delivery partner picks up the order and begins delivery (`PATCH /api/delivery/orders/:id/status` or Admin).
6. **`Delivered`** — Delivery partner (or Admin) completes delivery; any pending payment is marked `Paid`.
7. **`Cancelled`** — Customer (while in `Order Placed`, `Confirmed`, or `Preparing`) or Admin cancels the order. Atomically restores `Product.stock`, decrements `salesCount`, logs `stockHistory`, and marks any `Paid` online order as `Refunded`.

```mermaid
stateDiagram-v2
    [*] --> OrderPlaced : COD Order Created
    [*] --> Confirmed : Online Payment Verified
    OrderPlaced --> Confirmed : Admin Confirms
    Confirmed --> Preparing : Store Packs Items
    Preparing --> ReadyForPickup : Packed / Partner Assigned
    ReadyForPickup --> OutForDelivery : Partner Picks Up
    OutForDelivery --> Delivered : Partner Completes Delivery
    OrderPlaced --> Cancelled : Customer / Admin Cancels (Stock Restored)
    Confirmed --> Cancelled : Customer / Admin Cancels (Stock Restored + Refund)
    Preparing --> Cancelled : Customer / Admin Cancels (Stock Restored + Refund)
    Delivered --> [*]
    Cancelled --> [*]
```

---

## 7. Database Workflow

QuickCart uses **local MongoDB Community Server** (`mongodb://127.0.0.1:27017/quickcart`) managed by Mongoose. Remote/cloud URIs are explicitly rejected in [db.js](file:///server/src/config/db.js).

### Collections & Schemas

| Collection | Model File | Purpose | Key Fields & Relationships |
|---|---|---|---|
| `users` | [User.js](file:///server/src/models/User.js) | Stores customer, admin, and delivery partner accounts plus embedded user state | `name`, `username`, `email` (unique), `phone`, `passwordHash`, `role` (`customer \| admin \| delivery`), `monthlyBudget`, embedded `addresses[]`, `cart[]` (`product` ref `Product`), `wishlist[]` (refs `Product`), `shoppingLists[]` (items ref `Product`), `savedBaskets[]` |
| `products` | [Product.js](file:///server/src/models/Product.js) | Grocery catalog, stock counts, reviews, and stock audit trail | `name`, `slug`, `brand`, `category`, `description`, `price`, `mrp`, `unit`, `unitAmount`, `unitMeasure`, `stock`, `image`, `gallery[]`, `rating`, `reviewCount`, `reviews[]` (`user` ref `User`), `isEssential`, `isFeatured`, `isBestSeller`, `salesCount`, `isActive`, `stockHistory[]` |
| `categories` | [Category.js](file:///server/src/models/Category.js) | Store aisles metadata and ordering | `name` (unique), `slug` (unique), `description`, `image`, `sortOrder`, `isActive` |
| `orders` | [Order.js](file:///server/src/models/Order.js) | Customer orders, payment audit data, fulfillment timeline, and delivery assignment | `orderNumber` (unique), `user` (ref `User`), `customerName`, `phone`, `deliveryAddress`, `paymentMethod`, `paymentStatus`, `paymentDetails` (`gateway`, `gatewayOrderId`, `transactionId`, `signatureVerified`, `paidAt`), `items[]` (ref `Product`), `subtotal`, `productDiscount`, `couponCode`, `couponDiscount`, `deliveryFee`, `totalAmount`, `status`, `assignedDeliveryPartner` (ref `User`), `deliveryPartnerName`, `deliveryPartnerPhone`, `statusHistory[]`, `idempotencyKey` |
| `coupons` | [Coupon.js](file:///server/src/models/Coupon.js) | Promotional discount rules | `code` (unique uppercase), `description`, `discountType` (`percentage \| flat`), `discountValue`, `minPurchase`, `maxDiscount`, `expiresAt`, `usageLimit`, `usedCount`, `isActive` |
| `serviceareas` | [ServiceArea.js](file:///server/src/models/ServiceArea.js) | Delivery serviceability zones by pincode | `pincode` (unique), `areaName`, `city`, `estimatedWindow`, `isActive` |

> **Note on Carts & Addresses:** In this schema design, `carts`, `addresses`, `wishlists`, `shoppingLists`, and `savedBaskets` are persisted in MongoDB as subdocument arrays directly on each `User` document rather than separate top-level collections, ensuring single-query account loads and atomic user updates.

---

## 8. Technology Stack

Verified directly from [package.json](file:///package.json), [server/package.json](file:///server/package.json), and [client/package.json](file:///client/package.json):

| Layer | Technologies & Libraries |
|---|---|
| **Frontend** | React `18.3.1`, React Router DOM `6.30.1`, Vite `6.0.7`, Tailwind CSS `3.4.17`, PostCSS `8.4.49`, Autoprefixer `10.4.20`, Lucide React `1.16.0`, Socket.IO Client `4.8.4`, `qrcode`, `canvas-confetti` |
| **Backend** | Node.js (ESM), Express.js `4.21.2`, Socket.IO `4.8.1`, `dotenv` `16.4.7`, `cors` `2.8.5` |
| **Database** | MongoDB Community Server (Local `127.0.0.1:27017`), Mongoose `8.10.1` |
| **Security & Auth** | `jsonwebtoken` `9.0.2` (HS256 JWT), `bcryptjs` `2.4.3` (password hashing), Node `crypto` (HMAC-SHA256 payment verification & order numbers) |
| **Tooling** | `concurrently` `10.0.6`, Node `--watch`, custom integration suite (`server/test-flows.js`) |

---

## 9. API Documentation

Base URL: `http://localhost:5000/api`

### Health & Catalog

| Method | Endpoint | Purpose | Auth | Request / Response Overview |
|---|---|---|---|---|
| `GET` | `/health` | Check API and local MongoDB status | Public | Returns `{ success, message, db }` |
| `GET` | `/categories` | List active categories with product counts & min price | Public | Returns `{ success, categories }` |
| `GET` | `/recommendations` | Co-occurrence & popular product recommendations | Public | Query: `productIds`, `limit`; returns `{ success, source, products }` |
| `GET` | `/products` | List/filter/sort/paginate products with facets | Optional | Query: `search`, `category`, `brand`, `minPrice`, `maxPrice`, `minRating`, `inStock`, `hasDiscount`, `essentials`, `sort`, `page`, `limit` |
| `GET` | `/products/:id` | Get product details, alternatives & paired items | Optional | Returns `{ success, product, alternatives, frequentlyBoughtTogether }` |
| `POST` | `/products/:id/reviews` | Add rating & review to a product | Auth | Body: `{ rating, comment }` → updated `product` |
| `POST` | `/products` | Create a product | Admin | Body: product fields → `201` `{ success, product }` |
| `PUT` | `/products/:id` | Update a product & log stock changes | Admin | Body: partial product fields → `{ success, product }` |
| `DELETE` | `/products/:id` | Delete a product | Admin | Returns `{ success, message }` |

### Authentication & Account

| Method | Endpoint | Purpose | Auth | Request / Response Overview |
|---|---|---|---|---|
| `POST` | `/auth/register` | Register a new customer account | Public | Body: `{ name, email, phone, password }` → `{ token, user }` |
| `POST` | `/auth/login` | Authenticate customer, admin, or delivery partner | Public | Body: `{ identifier, password }` → `{ token, user }` |
| `POST` | `/auth/forgot-password` | Local password reset informational response | Public | Body: `{ email }` → `501` local notice |
| `GET` | `/auth/me` | Fetch current authenticated user profile | Auth | Returns `{ success, user }` |
| `PUT` | `/account/profile` | Update name, phone, monthlyBudget, or password | Auth | Body: `{ name, phone, monthlyBudget, currentPassword, newPassword }` |
| `GET` | `/account/budget-summary` | Monthly spend ledger from non-cancelled orders | Auth | Returns `{ monthlyBudget, spentThisMonth, remainingBudget, categorySpend }` |
| `GET` | `/account/addresses` | List user's saved addresses | Auth | Returns `{ success, addresses }` |
| `POST` | `/account/addresses` | Add a delivery address | Auth | Body: `{ label, recipientName, phone, street, city, state, pincode, isDefault }` |
| `PUT` | `/account/addresses/:addressId` | Update address or set default | Auth | Returns updated `addresses` |
| `DELETE` | `/account/addresses/:addressId` | Delete a saved address | Auth | Returns updated `addresses` |

### Cart, Wishlist, Shopping Lists & Smart Basket

| Method | Endpoint | Purpose | Auth | Request / Response Overview |
|---|---|---|---|---|
| `GET` | `/account/cart` | Get user's persisted cart with totals | Auth | Returns `{ cart: { items, subtotal, productDiscount, deliveryFee } }` |
| `PUT` | `/account/cart/items` | Set quantity or remove item (`qty <= 0`) | Auth | Body: `{ productId, quantity }` → updated `cart` |
| `POST` | `/account/cart/batch` | Add/merge multiple items (Smart Basket / Lists) | Auth | Body: `{ items: [{ productId, quantity }], mode }` → `{ cart, skipped }` |
| `DELETE` | `/account/cart/items/:productId` | Remove an item from cart | Auth | Returns updated `cart` |
| `DELETE` | `/account/cart` | Clear entire cart | Auth | Returns empty `cart` |
| `GET` | `/account/wishlist` | List wishlist products | Auth | Returns `{ success, wishlist }` |
| `POST` | `/account/wishlist/:productId` | Toggle product in wishlist | Auth | Returns `{ success, added, wishlist }` |
| `DELETE` | `/account/wishlist/:productId` | Remove product from wishlist | Auth | Returns updated `wishlist` |
| `GET` | `/account/lists` | Get user's shopping lists | Auth | Returns `{ success, lists }` |
| `POST` | `/account/lists` | Create a shopping list | Auth | Body: `{ name, items }` → `201` `{ lists }` |
| `PUT` | `/account/lists/:listId` | Rename or replace items in a list | Auth | Body: `{ name, items }` → `{ lists }` |
| `POST` | `/account/lists/:listId/duplicate` | Duplicate a shopping list | Auth | Returns `201` `{ lists }` |
| `DELETE` | `/account/lists/:listId` | Delete a shopping list | Auth | Returns `{ lists }` |
| `POST` | `/account/lists/:listId/items` | Add item to a list | Auth | Body: `{ productId, quantity }` → `{ lists }` |
| `PATCH` | `/account/lists/:listId/items/:itemId` | Update item quantity or completed state | Auth | Body: `{ quantity, completed }` → `{ lists }` |
| `DELETE` | `/account/lists/:listId/items/:itemId` | Remove item from a list | Auth | Returns `{ lists }` |
| `GET` | `/account/baskets` | List saved Smart Baskets | Auth | Returns `{ success, baskets }` |
| `POST` | `/account/baskets` | Save a generated Smart Basket | Auth | Body: `{ name, budget, categories, preferences, items }` |
| `DELETE` | `/account/baskets/:basketId` | Delete a saved Smart Basket | Auth | Returns `{ success, message }` |
| `POST` | `/smart-basket/generate` | Generate budget-constrained basket from stock | Public | Body: `{ budget, categories, requiredProducts, preferences }` |

### Coupons, Payments, Orders & Delivery

| Method | Endpoint | Purpose | Auth | Request / Response Overview |
|---|---|---|---|---|
| `GET` | `/coupons/active` | List currently valid coupons | Public | Returns `{ success, coupons }` |
| `POST` | `/coupons/validate` | Validate coupon against subtotal | Public | Body: `{ code, subtotal }` → `{ coupon, discountAmount }` |
| `GET` | `/coupons` | List all coupons | Admin | Returns `{ success, coupons }` |
| `POST` | `/coupons` | Create coupon | Admin | Body: coupon definition → `201` `{ coupon }` |
| `PUT` | `/coupons/:id` | Update coupon / toggle active | Admin | Returns `{ coupon }` |
| `DELETE` | `/coupons/:id` | Delete coupon | Admin | Returns `{ success, message }` |
| `GET` | `/payments/config` | Get active payment mode (`local_gateway` or external) | Public | Returns `{ mode, keyId }` |
| `POST` | `/payments/create-session` | Price order server-side & create signed session | Auth | Body: `{ items, deliveryAddress, couponCode, idempotencyKey }` |
| `POST` | `/payments/verify` | Verify HMAC signature, deduct stock, place Paid order | Auth | Body: session verification + order payload → `201` `{ order }` |
| `POST` | `/orders` | Place Cash on Delivery order (idempotent) | Auth | Body: `{ items, customerName, phone, deliveryAddress, paymentMethod, couponCode, idempotencyKey }` |
| `GET` | `/orders/my` | List logged-in customer's orders | Auth | Returns `{ success, orders }` |
| `GET` | `/orders/:id` | Get single order by ID or `orderNumber` | Auth (Owner/Admin) | Returns `{ success, order }` |
| `POST` | `/orders/:id/cancel` | Cancel pre-transit order, restore stock & refund | Auth (Owner/Admin) | Returns updated `order` |
| `GET` | `/delivery/check` | Check delivery availability by `pincode` or `city` | Public | Query: `pincode` or `city` → `{ available, area, message }` |
| `GET` | `/delivery/areas` | List active serviceable areas | Public | Returns `{ success, areas }` |
| `POST` | `/delivery/areas` | Add serviceable pincode | Admin | Body: `{ pincode, areaName, city, estimatedWindow }` |
| `DELETE` | `/delivery/areas/:id` | Remove serviceable pincode | Admin | Returns `{ success, message }` |
| `GET` | `/delivery/orders` | List orders assigned to delivery partner / ready for pickup | Delivery / Admin | Returns `{ success, orders }` |
| `PATCH` | `/delivery/orders/:id/status` | Advance order (`Ready for Pickup` → `Out for Delivery` → `Delivered`) | Delivery / Admin | Body: `{ status, note }` → `{ order }` |

### Admin Endpoints (`/api/admin`)

| Method | Endpoint | Purpose | Auth | Request / Response Overview |
|---|---|---|---|---|
| `POST` | `/admin/login` | Authenticate administrator | Public | Body: `{ identifier, password }` → `{ token, user }` |
| `GET` | `/admin/stats` | Revenue, AOV, category sales, top items, stock alerts | Admin | Returns `{ success, stats }` |
| `GET` | `/admin/orders` | Paginated admin order list with search/status filter | Admin | Query: `status`, `search`, `page`, `limit` |
| `PATCH` | `/admin/orders/:id/status` | Update order status & replenish stock if cancelled | Admin | Body: `{ status, note }` → `{ order }` |
| `PATCH` | `/admin/orders/:id/assign` | Assign delivery partner & advance to `Ready for Pickup` | Admin | Body: `{ deliveryPartnerId }` → `{ order }` |
| `GET` | `/admin/inventory` | List all SKUs sorted by low stock | Admin | Returns `{ success, inventory }` |
| `PATCH` | `/admin/inventory/:id` | Adjust stock quantity with audit history | Admin | Body: `{ stock, reason }` → `{ product }` |
| `GET` | `/admin/customers` | List customers with order counts & total spend | Admin | Returns `{ success, customers }` |
| `GET` | `/admin/delivery-partners` | List registered delivery partner accounts | Admin | Returns `{ success, partners }` |
| `GET` | `/admin/categories` | List all categories with SKU counts | Admin | Returns `{ success, categories }` |
| `POST` | `/admin/categories` | Create a new category | Admin | Body: `{ name, description, image, sortOrder }` |
| `PUT` | `/admin/categories/:id` | Update category & cascade name changes | Admin | Returns `{ category }` |
| `DELETE` | `/admin/categories/:id` | Delete a category | Admin | Returns `{ success, message }` |

---

## 10. System Architecture

QuickCart follows a clean three-tier separation with an event-driven real-time notification channel:

- **Presentation Tier (`client/`)**: React SPA built with Vite and Tailwind CSS. Context providers (`AuthContext`, `CartContext`, `WishlistContext`, `NotificationContext`) synchronize client state with REST APIs, while `OrderTracking` and `DeliveryDashboard` listen to Socket.IO events.
- **Application Tier (`server/`)**: Node.js + Express.js API server hosting modular routes, JWT + role middleware, business-logic controllers, and a Socket.IO server attached to the HTTP server.
- **Data Tier (Local MongoDB)**: Single local MongoDB database (`quickcart`) storing persistent collections (`users`, `products`, `categories`, `orders`, `coupons`, `serviceareas`).

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite + Tailwind CSS)"]
        UI1["Storefront (/shop, /smart-basket, /cart, /checkout)"]
        UI2["Admin Desk (/admin/*)"]
        UI3["Delivery Desk (/delivery)"]
        CTX["Contexts: Auth, Cart, Wishlist, Notifications"]
        API["API Client (fetch + Bearer JWT)"]
        SIO_C["Socket.IO Client"]
    end

    subgraph Server["Backend (Node.js + Express + Socket.IO)"]
        MW["Middleware: CORS, JSON, optionalAuth, requireAuth, requireAdmin, requireDelivery"]
        RT["Routers: /auth, /account, /products, /smart-basket, /coupons, /payments, /orders, /delivery, /admin"]
        CTRL["Controllers & Services: UnitPrice, SmartBasket, Order/Stock Atomic Commit, Payment Verification"]
        SIO_S["Socket.IO Server (Rooms: order:<id>)"]
    end

    subgraph DB["Local MongoDB (127.0.0.1:27017/quickcart)"]
        C1[(users)]
        C2[(products)]
        C3[(categories)]
        C4[(orders)]
        C5[(coupons)]
        C6[(serviceareas)]
    end

    UI1 & UI2 & UI3 --> CTX --> API
    API -->|HTTPS / REST JSON| MW --> RT --> CTRL
    CTRL <-->|Mongoose ODM| C1 & C2 & C3 & C4 & C5 & C6
    CTRL -->|Emit order:updated, order:created, inventory:updated| SIO_S
    SIO_S <-->|WebSocket / Polling| SIO_C --> UI1 & UI3
```

---

## 11. Additional Implemented Features

Beyond standard grocery e-commerce and delivery workflows, QuickCart implements the following distinctive features directly in the codebase:

1. **Smart Basket (Budget-Constrained Planner)**
   - **Modules**: [SmartBasket.jsx](file:///client/src/pages/SmartBasket.jsx), [smartBasketController.js](file:///server/src/controllers/smartBasketController.js), [smartBasketRoutes.js](file:///server/src/routes/smartBasketRoutes.js).
   - **How it works**: Customer enters a budget (or chooses presets), picks aisles, must-have products, exclusions, preferred brands, and preferences (`preferEssentials`, `prioritizeLowerCost`, `prioritizeQuantities`). The backend runs a multi-pass bounded greedy algorithm across live in-stock products—allocating requested items first, ensuring category coverage, and filling remaining budget—while transparently explaining any missing items and alternatives. Users can adjust quantities, swap items, regenerate, save baskets to MongoDB (`User.savedBaskets`), or batch-add the basket to their cart.

2. **Shopping Lists with Smart Basket & Cart Conversion**
   - **Modules**: [Lists.jsx](file:///client/src/pages/Lists.jsx), [accountController.js](file:///server/src/controllers/accountController.js).
   - **How it works**: Customers create, rename, duplicate, and delete persistent grocery checklists in MongoDB, toggle item completion checkboxes, adjust quantities, convert uncompleted items directly into their cart (`POST /api/account/cart/batch`), or convert a list into a Smart Basket prefilled with required items and categories.

3. **Monthly Spend Ledger**
   - **Modules**: `getBudgetSummary` in [accountController.js](file:///server/src/controllers/accountController.js), [Account.jsx](file:///client/src/pages/Account.jsx), [Cart.jsx](file:///client/src/pages/Cart.jsx).
   - **How it works**: Aggregates the customer's non-cancelled orders from the current calendar month, compares real spending against `User.monthlyBudget`, breaks down spending by category, and warns in `/cart` if adding the current cart exceeds the monthly target.

4. **Normalized Unit Pricing & Cart Value-Swap Nudges**
   - **Modules**: [unitPrice.js](file:///server/src/utils/unitPrice.js), [Cart.jsx](file:///client/src/pages/Cart.jsx), [ProductDetail.jsx](file:///client/src/pages/ProductDetail.jsx).
   - **How it works**: Every product dynamically computes comparable unit pricing (`₹ / 100g`, `₹ / 100ml`, or `₹ / pc`). In `/cart`, the UI detects if an in-stock same-category item offers at least `10%` lower unit cost and lets the user swap it in one click.

5. **Order Co-Occurrence Recommendations**
   - **Modules**: `getProductById` & `getRecommendations` in [productController.js](file:///server/src/controllers/productController.js).
   - **How it works**: Analyzes non-cancelled MongoDB `Order` records to surface products frequently purchased together alongside the current item (falling back to popular essentials when no co-occurrence history exists).

6. **Atomic Inventory & Audit Trail (`stockHistory`)**
   - **Modules**: [Product.js](file:///server/src/models/Product.js), [orderController.js](file:///server/src/controllers/orderController.js), [adminController.js](file:///server/src/controllers/adminController.js).
   - **How it works**: Checkout uses conditional atomic `findOneAndUpdate({ stock: { $gte: qty } })` with rollback on partial failure, prevents duplicate submissions via `idempotencyKey`, and logs every stock increment/decrement in `Product.stockHistory`.

---

## 12. Development and Deployment Workflow

### 1. Environment Variables
- **Backend (`server/.env`)**:
  - `PORT=5000`
  - `MONGODB_URI=mongodb://127.0.0.1:27017/quickcart`
  - `CLIENT_ORIGIN=http://localhost:5173`
  - `NODE_ENV=development`
  - `JWT_SECRET=local_development_secret_change_me`
  - `ADMIN_DEFAULT_PASSWORD=admin123`
  - Optional payment configuration: merchant VPA and external online payment gateway credentials
- **Frontend (`client/.env`)**:
  - `VITE_API_BASE_URL=http://localhost:5000/api`

### 2. Local Database Configuration & Setup
- Install MongoDB Community Server locally and ensure the `MongoDB` service is running on `127.0.0.1:27017`.
- Verify connectivity from the project root:
  ```bash
  npm run db:check
  ```
- Seed initial products, categories, serviceable pincodes, coupons, sample orders, and role accounts:
  ```bash
  npm run seed
  ```

### 3. Running in Development
From the project root (`QuickCart`):
```bash
npm install
npm install --prefix server
npm install --prefix client
npm run dev
```
- Backend API + Socket.IO starts at `http://localhost:5000`.
- Frontend Vite dev server starts at `http://localhost:5173` (with `/api` and `/socket.io` proxy rules in [vite.config.js](file:///client/vite.config.js)).

### 4. Testing & Build Verification
- **Backend integration test suite** ([test-flows.js](file:///server/test-flows.js)):
  ```bash
  npm test --prefix server
  ```
  Exercises all 14 integration suites (health, catalog/unit prices, search/category filters, error handling, Smart Basket, role auth, shopping lists, coupons, COD & online payment verification + refunds, batch cart, admin CRUD/stats, location availability, and delivery partner fulfillment).
- **Frontend production build**:
  ```bash
  npm run client:build
  ```
  Outputs optimized static assets to `client/dist/`.

### 5. Production Deployment Overview
1. Build the static frontend bundle (`npm run client:build`) and host `client/dist/` on a static host or serve it behind a reverse proxy (e.g., Nginx) with `VITE_API_BASE_URL` pointing to the deployed API origin.
2. Run the Node.js/Express server (`npm run server`) with `NODE_ENV=production`, a strong `JWT_SECRET`, and the production `CLIENT_ORIGIN` allowed in CORS and Socket.IO.
3. Point `MONGODB_URI` to a secured MongoDB instance (updating [db.js](file:///server/src/config/db.js) if moving from localhost-only mode to a managed server in production).
