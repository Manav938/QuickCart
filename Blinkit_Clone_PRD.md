# PRODUCT REQUIREMENTS DOCUMENT (PRD)
**Blinkit-lookalike grocery delivery application · React, Node.js, Express.js, MongoDB**

- **Project:** Blinkit-Lookalike Grocery Delivery Web Application
- **Version:** 1.0
- **Date:** 26 October 2026
- **Stack:** React, Node.js, Express.js, MongoDB
- **Project type:** Academic full-stack web application

---

## 1. Product overview
Build a responsive grocery-shopping web application inspired by the quick-commerce experience of Blinkit. It is a learning/demo project and must not claim to be the official Blinkit service. The application will let users browse products, search/filter by category, manage a shopping cart, submit an order, and let an administrator manage products and review orders.

## 2. Goals
- Deliver a polished, responsive grocery storefront.
- Implement working frontend-to-backend integration using REST APIs.
- Persist product and order data in MongoDB.
- Provide reliable cart calculations and order submission.
- Include useful validation, loading states, empty states, and error messages.
- Preserve and improve the existing repository rather than replacing it unnecessarily.

## 3. Target users
- **Customer:** browses groceries, adds items to cart, and places demo orders.
- **Administrator:** adds/edits/removes products and views/updates order status.

## 4. Scope and priorities

### P0 — Required
- Homepage with responsive navbar/header, delivery/location placeholder, search, category navigation, product grid/cards, and footer.
- Product list fetched from backend; no hard-coded-only product listing in the final integrated app.
- Search products by name and filter by category.
- Product card with image, name, unit/size, price, optional MRP/discount, stock state, and Add button.
- Cart: add item, increase/decrease quantity, remove item, clear cart, calculate subtotal, delivery fee, and grand total.
- Persist cart across refreshes using localStorage or the repository's existing state persistence approach.
- Checkout form with customer name, phone, delivery address, and optional notes; validate required fields.
- Place order through backend; persist order and order items in MongoDB.
- Success/order confirmation view with order ID and summary.
- Express API with input validation and consistent error responses.
- MongoDB connection via environment variable; never commit credentials.
- Loading, empty, success, and error UI states.
- Responsive layout for mobile, tablet, and desktop.
- README with setup and run instructions, environment variables, API list, and known limitations.
- Integration tests/manual test checklist for key flows.

### P1 — Expected if time permits
- Basic admin dashboard protected by admin authentication.
- Admin product CRUD and order listing/status updates.
- Product sorting (price low-to-high/high-to-low).
- Product stock validation before order creation.
- Order history lookup by order ID and phone number, if implemented safely.
- Toasts or inline feedback for cart and API actions.

### Out of scope unless the existing project already supports it
- Real payment gateway, real-time delivery partner tracking, live inventory synchronization, production OTP/SMS, coupons, multi-store logistics, and official Blinkit integrations.
- Do not pretend a payment or delivery is real. Use clearly labelled demo checkout if no payment gateway exists.

## 5. User stories and acceptance criteria
- **Homepage and catalogue:** Customer can view available products from MongoDB via API, search by name, and filter by category. Cards show correct data, loading/error/empty states work.
- **Cart:** Quantities never fall below 0 or exceed available stock; removing the last unit removes item; subtotal and total recalculate correctly; survives refresh.
- **Checkout and orders:** Invalid data rejected on frontend and backend; server re-fetches prices and checks stock rather than trusting client totals; order saved in MongoDB; cart clears only on success; confirmation displays saved order ID.
- **Admin (P1):** Protected operations require admin role; server validates payloads; unauthenticated users cannot call admin APIs.

## 6. Design and UX requirements
- Visual direction: clean, friendly quick-commerce grocery storefront, bright green accent, white/light neutral backgrounds, readable typography, product imagery, rounded cards, clear prices, prominent Add buttons.
- Currency is INR (₹).
- Delivery fee: fixed demo fee or zero (e.g. ₹15, free above ₹500).
- Format prices with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
