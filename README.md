# QuickCart — Blinkit-Lookalike Grocery Delivery Application

> **Academic Full-Stack Web Application (MERN Stack)**  
> Inspired by the quick-commerce experience of Blinkit. Built with React 18, Vite, Node.js, Express, and MongoDB (Mongoose).  
> *Note: This is an educational demonstration project and does not claim affiliation with or endorsement by Blinkit.*

---

## 🌟 Key Features

### 🛒 Customer Storefront (P0)
- **Responsive Header & Navigation**: QuickCart branding, 8-minute delivery pill, live location placeholder, instant search bar, demo track order link, admin portal link, and dynamic cart button with item counter & live total.
- **Dynamic Catalogue from Backend**: Fetches live groceries directly from MongoDB via REST APIs (zero hardcoded products).
- **Instant Search & Category Filtering**: Fast keyword search (e.g., "mango", "milk", "bread") and scrollable category pills (*Fruits & Vegetables, Dairy & Eggs, Snacks & Munchies, Cold Drinks, Atta & Rice, Bakery, Tea & Coffee*).
- **Price Sorting**: Sort by Relevance, Price: Low to High, Price: High to Low, Name: A-Z.
- **Blinkit-Style Product Cards**: High-res grocery imagery with fallback, 8-minute delivery badge, discount percent tags, unit weight/volume labels, INR pricing (`₹`), out-of-stock overlay, and interactive `ADD` / `[-] qty [+]` stepper controls.
- **Cart & Persistence**: Add to cart, adjust quantities (capped at available stock), delete items, clear cart. Persisted safely across browser refreshes via `localStorage`. Free delivery progress bar (Free above ₹500, else fixed ₹15 fee).
- **Interactive Cart Drawer & Dedicated Cart Page**: Slide-out cart drawer for rapid ordering + full `/cart` page.
- **Robust Checkout**: Customer name, phone number, and delivery address validation. Accidental double-click prevention with loading state. Clearly labelled simulated demo checkout.
- **Order Confirmation & Tracking**: Confirmation view with real MongoDB Order ID, itemized breakdown, and live delivery timeline (*Order Placed → Confirmed → Packed → Out for Delivery → Delivered*).

### 🛡️ Administrator Portal (P1)
- **JWT-Protected Backend APIs**: Passwords hashed with `bcryptjs`. Protected routes reject unauthenticated access with HTTP 401.
- **Store Overview Dashboard**: Live metrics for Total Products, Active Catalog Items, Total Customer Orders, Total Revenue, and Low Stock Alerts (&le; 5 units).
- **Product Management (CRUD)**: Add new items, edit pricing/stock/images, toggle visibility, and delete products.
- **Order Fulfillment Workflow**: Real-time status dropdown updater (*Pending, Confirmed, Packed, Out for Delivery, Delivered, Cancelled*). Automatic stock replenishment upon cancellation.

---

## 🏗️ Architecture & Project Structure

```
QuickCart/
├── client/                     # Frontend React (Vite) SPA
│   ├── src/
│   │   ├── api/                # API client & endpoints (fetch wrapper)
│   │   │   ├── apiClient.js
│   │   │   ├── productsApi.js
│   │   │   └── ordersApi.js
│   │   ├── components/         # Reusable UI components
│   │   │   ├── Navbar.jsx
│   │   │   ├── SearchBar.jsx
│   │   │   ├── CategoryNav.jsx
│   │   │   ├── ProductCard.jsx
│   │   │   ├── ProductGrid.jsx
│   │   │   ├── CartItem.jsx
│   │   │   ├── CartDrawer.jsx
│   │   │   ├── PriceSummary.jsx
│   │   │   ├── LoadingState.jsx
│   │   │   ├── ErrorState.jsx
│   │   │   ├── EmptyState.jsx
│   │   │   └── Footer.jsx
│   │   ├── context/            # Global state management
│   │   │   ├── CartContext.jsx
│   │   │   └── NotificationContext.jsx
│   │   ├── pages/              # Views
│   │   │   ├── Home.jsx
│   │   │   ├── Cart.jsx
│   │   │   ├── Checkout.jsx
│   │   │   ├── OrderSuccess.jsx
│   │   │   ├── OrderTracking.jsx
│   │   │   └── AdminDashboard.jsx
│   │   ├── utils/              # INR Currency Formatter (Intl.NumberFormat)
│   │   │   └── currency.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
│
├── server/                     # Backend Node.js / Express REST API
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js           # Mongoose connection + auto dev in-memory fallback
│   │   ├── controllers/
│   │   │   ├── productController.js
│   │   │   ├── orderController.js
│   │   │   └── adminController.js
│   │   ├── data/
│   │   │   └── seedProducts.js # 21 realistic Indian grocery items
│   │   ├── middleware/
│   │   │   ├── auth.js         # JWT validation middleware
│   │   │   ├── errorHandler.js # Standardized error formatter
│   │   │   ├── notFound.js     # 404 handler
│   │   │   └── validate.js     # Payload & ObjectId validators
│   │   ├── models/
│   │   │   ├── Product.js
│   │   │   ├── Order.js
│   │   │   └── AdminUser.js
│   │   ├── routes/
│   │   │   ├── productRoutes.js
│   │   │   ├── orderRoutes.js
│   │   │   └── adminRoutes.js
│   │   ├── app.js              # Express app config
│   │   ├── server.js           # Server bootstrap & auto-seeder
│   │   └── seed.js             # Manual seed script
│   ├── test-flows.js           # Automated 15-step integration test suite
│   ├── .env.example
│   └── package.json
│
├── README.md
└── package.json                # Root workspace scripts
```

---

## ⚙️ Environment Variables

### Backend (`server/.env`)
Create `server/.env` based on `server/.env.example`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/grocery_app
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
JWT_SECRET=super_secret_quickcart_jwt_key_2026_change_in_production
ADMIN_DEFAULT_PASSWORD=admin123
```
> **Note on Database**: If a local standalone MongoDB daemon (`mongodb://127.0.0.1:27017`) is running, QuickCart connects to it directly. If no local MongoDB service is detected during development, the backend automatically boots a built-in `mongodb-memory-server` instance and seeds 21 authentic demo products, allowing zero-setup testing!

### Frontend (`client/.env`)
Create `client/.env` based on `client/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🚀 Quickstart & Run Instructions

### 1. Prerequisites
- **Node.js**: v18.0.0 or later (v24.22.1 LTS recommended)
- **npm**: v9.0.0 or later

### 2. Install Dependencies
Run in the root folder or individually:
```bash
# In server directory:
cd server
npm install

# In client directory:
cd ../client
npm install
```

### 3. Seed Database (Optional)
The server auto-seeds demo products on startup if the database is empty. To manually reseed anytime:
```bash
cd server
npm run seed
```

### 4. Start the Application

#### Start Backend (Port 5000):
```bash
cd server
npm start
# Or for auto-reload during development:
npm run dev
```

#### Start Frontend (Port 5173):
```bash
cd client
npm run dev
```

Open your browser at **`http://localhost:5173`**.

---

## 🔐 Administrator Access
- Click **"Admin"** in the top navigation bar or browse to `/admin`.
- Default credentials:
  - **Username**: `admin`
  - **Password**: `admin123`

---

## 📡 REST API Reference

All routes are prefixed with `/api`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | System status check `{ success: true, message: "API is running" }` |
| `GET` | `/products` | Public | List products (supports `?category=`, `?search=`, `?sort=`, `?page=`, `?limit=`) |
| `GET` | `/products/:id` | Public | Get single product by ID (404 if not found, 400 if invalid ObjectId) |
| `GET` | `/categories` | Public | Get distinct active product categories |
| `POST` | `/products` | Admin | Create new product |
| `PUT` | `/products/:id` | Admin | Update product details / stock |
| `DELETE` | `/products/:id` | Admin | Delete or deactivate product |
| `POST` | `/orders` | Public | Submit order (server re-fetches prices, validates stock & decrements) |
| `GET` | `/orders/:id` | Public | Lookup order for tracking (`?phone=` optional verification) |
| `GET` | `/orders` | Admin | List all orders with pagination & status filters |
| `PATCH` | `/orders/:id/status` | Admin | Update status (*Pending, Confirmed, Packed, Out for Delivery, Delivered, Cancelled*) |
| `POST` | `/admin/login` | Public | Admin authentication; returns JWT token |
| `GET` | `/admin/stats` | Admin | Store metrics (Total products, orders, revenue, low stock) |

---

## 🧪 Testing & Verification

QuickCart comes with an automated integration test suite covering 15 end-to-end scenarios:
```bash
cd server
node test-flows.js
```
**Test coverage includes:**
1. Health check returns 200 and `{ success: true }`.
2. Products list returns correctly structured items with price, unit, and stock.
3. Category filtering correctly isolates category items.
4. Search parameter matches keywords in names and descriptions.
5. Distinct categories list derived from database.
6. Malformed MongoDB ID returns 400 Bad Request.
7. Non-existent ID returns 404 Not Found.
8. Server-calculated line totals, subtotal, delivery fee, and atomic stock decrements (201).
9. Insufficient stock is rejected with 409 Conflict.
10. Missing customer address/phone is rejected with 400 Bad Request.
11. Order lookup returns saved snapshots and calculated totals.
12. Unauthenticated access to admin routes is rejected with 401 Unauthorized.
13. Admin login with correct password returns valid JWT.
14. Admin dashboard metrics report accurate revenues and inventory counts.
15. Order status updates persist across MongoDB records.

---

## 📌 Limitations & Academic Scope
- **Simulated Payment**: Per PRD specifications, payments are strictly simulated ("Cash / UPI on Demo Delivery"). No live payment gateway credentials are required.
- **Simulated Delivery**: Rider location and 8-minute delivery countdowns are representative simulations.
- **Live Inventory Sync**: Uses atomic Mongoose updates; production distributed Redis locks or message queues are out of scope.
