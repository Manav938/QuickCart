# TECHNICAL REQUIREMENTS DOCUMENT (TRD)
**Blinkit-lookalike grocery delivery application · React, Node.js, Express.js, MongoDB**

- **Project:** Blinkit-Lookalike Grocery Delivery Web Application
- **Version:** 1.0
- **Date:** 26 October 2026
- **Technology:** React + Node.js + Express.js + MongoDB

---

## 1. Technical objective
Implement and integrate a full-stack grocery-shopping demo. Before editing, inspect the entire existing repository, identify its structure and current working features, run it, and note failures. Make focused changes; do not overwrite a working application or regenerate the project blindly.

## 2. High-level architecture
- **Frontend:** React SPA running in the browser.
- **Backend:** Node.js with Express REST API.
- **Database:** MongoDB accessed through Mongoose.
- **Communication:** JSON over HTTP; frontend calls backend using a single configurable API base URL.
- **State:** React Context / useReducer for cart state with localStorage persistence.
- **Request flow:** React UI → fetch API client → Express route → controller/validation → Mongoose model → MongoDB → JSON response → React state/UI update.

## 3. Repository and implementation rules
- Inspect files, package scripts, routes, models, environment setup, and current app behavior first.
- Keep the existing project structure where reasonable. Avoid unnecessary rewrites and dependency churn.
- Use separate frontend and backend folders.
- Use reusable React components and keep API/data logic out of large presentation components.
- Use async/await, centralized error handling, and consistent JSON responses.
- Never commit credentials or secrets.

## 4. Layout
```
project/
  client/
    src/
      api/ (apiClient, productsApi, ordersApi)
      components/ (Navbar, SearchBar, CategoryNav, ProductCard, ProductGrid, CartItem, PriceSummary, LoadingState, ErrorState, EmptyState, Footer)
      pages/ (Home, Cart, Checkout, OrderSuccess, AdminDashboard, OrderTracking)
      context/ (CartContext, NotificationContext)
      App.jsx, main.jsx
    package.json, vite.config.js, .env.example
  server/
    src/
      config/ (db.js)
      models/ (Product.js, Order.js, AdminUser.js)
      routes/ (productRoutes.js, orderRoutes.js, adminRoutes.js)
      controllers/ (productController.js, orderController.js, adminController.js)
      middleware/ (errorHandler.js, notFound.js, validate.js, auth.js)
      data/ (seedProducts.js)
      app.js, server.js, seed.js
    package.json, .env.example
```

## 5. REST API Contract
- `GET /api/health` → 200 `{ "success": true, "message": "API is running" }`
- `GET /api/products` → list of active products with search, category, sort
- `GET /api/products/:id` → single product or 404
- `POST /api/products` → create product (admin protected)
- `PUT /api/products/:id` → update product (admin protected)
- `DELETE /api/products/:id` → delete product (admin protected)
- `GET /api/categories` → distinct categories
- `POST /api/orders` → validate, calculate server prices, decrement stock, return 201
- `GET /api/orders/:id` → fetch order for demo tracking
- `GET /api/orders` → list all orders (admin)
- `PATCH /api/orders/:id/status` → update status (admin)
- `POST /api/admin/login` → admin auth with JWT
