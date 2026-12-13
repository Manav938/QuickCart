import assert from 'assert';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB, disconnectDB } from './src/config/db.js';
import { seedDatabase } from './src/data/seedData.js';
import { createApp } from './src/app.js';

async function runTests() {
  await connectDB();
  await seedDatabase({ force: true });

  const app = createApp();
  const server = http.createServer(app);
  const io = new SocketIOServer(server);
  app.set('io', io);

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const req = async (path, options = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  try {
    // 1. Health check
    const health = await req('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.success, true);

    // 2. Catalog & unit prices
    const catalog = await req('/products?limit=50');
    assert.strictEqual(catalog.status, 200);
    assert.ok(catalog.data.products.length >= 25);
    assert.ok(catalog.data.products[0].unitPriceLabel, 'Unit price label should be computed');

    // 3. Category filter & search
    const fruits = await req('/products?category=Fruits');
    assert.strictEqual(fruits.status, 200);
    assert.ok(fruits.data.products.every((p) => p.category === 'Fruits'));

    const search = await req('/products?search=basmati');
    assert.strictEqual(search.status, 200);
    assert.ok(search.data.products.some((p) => p.name.toLowerCase().includes('basmati')));

    // 4. Malformed ID & non-existent ID
    const badId = await req('/products/not-an-id');
    assert.strictEqual(badId.status, 400);
    const missingId = await req('/products/507f1f77bcf86cd799439011');
    assert.strictEqual(missingId.status, 404);

    // 5. Smart Basket generation + budget cap + insufficient budget
    const firstProd = catalog.data.products[0];
    const smartOk = await req('/smart-basket/generate', {
      method: 'POST',
      body: JSON.stringify({
        budget: 500,
        categories: ['Fruits', 'Dairy', 'Vegetables'],
        requiredProducts: [{ productId: firstProd._id, quantity: 1 }],
        preferences: { preferEssentials: true },
      }),
    });
    assert.strictEqual(smartOk.status, 200);
    assert.ok(smartOk.data.basket.basketTotal <= 500);
    assert.ok(smartOk.data.basket.items.length > 0);

    const smartLow = await req('/smart-basket/generate', {
      method: 'POST',
      body: JSON.stringify({ budget: 5, categories: [] }),
    });
    assert.strictEqual(smartLow.status, 200);
    assert.strictEqual(smartLow.data.basket.items.length, 0);
    assert.ok(smartLow.data.basket.statusMessage);

    // 6. Auth login (customer & admin) + unauthenticated check
    const unauthAdmin = await req('/admin/stats');
    assert.strictEqual(unauthAdmin.status, 401);

    const custLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'aarav@quickcart.local', password: 'customer123' }),
    });
    assert.strictEqual(custLogin.status, 200);
    const custToken = custLogin.data.token;

    // 7. Shopping list CRUD
    const createdList = await req('/account/lists', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        name: 'Weekend Brunch',
        items: [{ productId: firstProd._id, quantity: 2 }],
      }),
    });
    assert.strictEqual(createdList.status, 201);
    assert.ok(createdList.data.lists.some((l) => l.name === 'Weekend Brunch'));

    // 8. Coupon validation
    const couponRes = await req('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'PANTRY50', subtotal: 600 }),
    });
    assert.strictEqual(couponRes.status, 200);
    assert.strictEqual(couponRes.data.discountAmount, 50);

    // 9. Order placement + idempotency + stock decrement + cancellation restore
    const stockBefore = firstProd.stock;
    const idempKey = 'test-order-key-1';
    const orderPayload = {
      items: [{ productId: firstProd._id, quantity: 2 }],
      customerName: 'Aarav Mehta',
      phone: '9820112233',
      deliveryAddress: { street: '402 Gulmohar Residency', city: 'Pune', state: 'MH', pincode: '411004' },
      paymentMethod: 'UPI on Delivery (Demo)',
      idempotencyKey: idempKey,
    };
    const orderRes = await req('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify(orderPayload),
    });
    assert.strictEqual(orderRes.status, 201);
    const orderId = orderRes.data.order._id;
    assert.strictEqual(orderRes.data.order.subtotal, firstProd.price * 2);

    const dupOrderRes = await req('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify(orderPayload),
    });
    assert.strictEqual(dupOrderRes.status, 200);
    assert.strictEqual(dupOrderRes.data.duplicatePrevented, true);

    const afterProd = await req(`/products/${firstProd._id}`);
    assert.strictEqual(afterProd.data.product.stock, stockBefore - 2);

    const cancelRes = await req(`/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.data.order.status, 'Cancelled');

    const restoredProd = await req(`/products/${firstProd._id}`);
    assert.strictEqual(restoredProd.data.product.stock, stockBefore);

    // 10. Insufficient stock 409
    const tooMuch = await req('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        ...orderPayload,
        idempotencyKey: 'test-order-too-much',
        items: [{ productId: firstProd._id, quantity: 9999 }],
      }),
    });
    assert.strictEqual(tooMuch.status, 409);

    // 11. Categories endpoint + batch cart + customer forbidden on admin
    const catsRes = await req('/categories');
    assert.strictEqual(catsRes.status, 200);
    assert.ok(catsRes.data.categories.length >= 8, 'Persisted categories should be returned');

    const batchCartRes = await req('/account/cart/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        items: [{ productId: firstProd._id, quantity: 2 }],
        mode: 'replace',
      }),
    });
    assert.strictEqual(batchCartRes.status, 200);
    assert.strictEqual(batchCartRes.data.cart.itemCount, 2);
    assert.ok(typeof batchCartRes.data.cart.productDiscount === 'number');

    const forbiddenAdmin = await req('/admin/stats', {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.strictEqual(forbiddenAdmin.status, 403);

    // 12. Admin login, stats, status update, and coupon CRUD
    const adminLogin = await req('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: process.env.ADMIN_DEFAULT_PASSWORD || 'admin123' }),
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const ownerAdminLogin = await req('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'manav1372.becse24@chitkara.edu.in', password: 'Manav72@' }),
    });
    assert.strictEqual(ownerAdminLogin.status, 200);
    assert.strictEqual(ownerAdminLogin.data.user.role, 'admin');

    const statsRes = await req('/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(statsRes.status, 200);
    assert.ok(statsRes.data.stats.totalProducts >= 25);

    const newCoupon = await req('/coupons', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: 'TEST25',
        description: 'Test coupon',
        discountType: 'flat',
        discountValue: 25,
        minPurchase: 100,
      }),
    });
    assert.strictEqual(newCoupon.status, 201);
    const delCoupon = await req(`/coupons/${newCoupon.data.coupon._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(delCoupon.status, 200);

    // 13. Payment session + signature verification + refund on cancel + budget summary + 1-word names
    assert.ok(catalog.data.products.length >= 40, 'Expanded catalog should have 40+ items');
    assert.ok(catalog.data.products.every((p) => !/\s/.test(p.name)), 'Every product name should be one word');

    const payConfig = await req('/payments/config');
    assert.strictEqual(payConfig.status, 200);

    const paySession = await req('/payments/create-session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        items: [{ productId: firstProd._id, quantity: 1 }],
        customerName: 'Aarav Mehta',
        phone: '9820112233',
        deliveryAddress: { street: '402 Gulmohar Residency', city: 'Pune', state: 'MH', pincode: '411004' },
        idempotencyKey: 'test-paid-order-1',
      }),
    });
    assert.strictEqual(paySession.status, 200);
    assert.ok(paySession.data.sessionToken);

    const verifiedOrder = await req('/payments/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        mode: 'local_gateway',
        paymentMethod: 'UPI (Online)',
        gatewayOrderId: paySession.data.gatewayOrderId,
        sessionToken: paySession.data.sessionToken,
        transactionId: 'UPI-TEST-1234',
        items: [{ productId: firstProd._id, quantity: 1 }],
        customerName: 'Aarav Mehta',
        phone: '9820112233',
        deliveryAddress: { street: '402 Gulmohar Residency', city: 'Pune', state: 'MH', pincode: '411004' },
        idempotencyKey: 'test-paid-order-1',
      }),
    });
    assert.strictEqual(verifiedOrder.status, 201);
    assert.strictEqual(verifiedOrder.data.order.paymentStatus, 'Paid');

    const budgetSummary = await req('/account/budget-summary', {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.strictEqual(budgetSummary.status, 200);
    assert.ok(budgetSummary.data.summary.spentThisMonth > 0);

    const cancelPaid = await req(`/orders/${verifiedOrder.data.order._id}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.strictEqual(cancelPaid.status, 200);
    assert.strictEqual(cancelPaid.data.order.paymentStatus, 'Refunded');

    // 14. Delivery location check + Admin category CRUD + Delivery partner workflow
    const locOk = await req('/delivery/check?pincode=411004');
    assert.strictEqual(locOk.status, 200);
    assert.strictEqual(locOk.data.available, true);

    const locMiss = await req('/delivery/check?pincode=999999');
    assert.strictEqual(locMiss.status, 200);
    assert.strictEqual(locMiss.data.available, false);

    const catCreated = await req('/admin/categories', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Spices', description: 'Whole spices' }),
    });
    assert.strictEqual(catCreated.status, 201);
    const catDel = await req(`/admin/categories/${catCreated.data.category._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(catDel.status, 200);

    const partnersRes = await req('/admin/delivery-partners', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(partnersRes.status, 200);
    assert.ok(partnersRes.data.partners.length >= 1);
    const partnerId = partnersRes.data.partners[0]._id;

    const codOrderRes = await req('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        items: [{ productId: firstProd._id, quantity: 1 }],
        customerName: 'Aarav Mehta',
        phone: '9820112233',
        deliveryAddress: { street: '402 Gulmohar Residency', city: 'Pune', state: 'MH', pincode: '411004' },
        paymentMethod: 'Cash on Delivery',
        idempotencyKey: 'test-delivery-flow-1',
      }),
    });
    assert.strictEqual(codOrderRes.status, 201);
    const dOrderId = codOrderRes.data.order._id;

    const assignRes = await req(`/admin/orders/${dOrderId}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ deliveryPartnerId: partnerId }),
    });
    assert.strictEqual(assignRes.status, 200);
    assert.strictEqual(assignRes.data.order.status, 'Ready for Pickup');

    const delLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'rohan.delivery@quickcart.local', password: 'delivery123' }),
    });
    assert.strictEqual(delLogin.status, 200);
    const delToken = delLogin.data.token;

    const delOrders = await req('/delivery/orders', {
      headers: { Authorization: `Bearer ${delToken}` },
    });
    assert.strictEqual(delOrders.status, 200);
    assert.ok(delOrders.data.orders.some((o) => o._id === dOrderId));

    const acceptRes = await req(`/delivery/orders/${dOrderId}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${delToken}` },
    });
    assert.strictEqual(acceptRes.status, 200);
    assert.strictEqual(acceptRes.data.order.deliveryAccepted, true);

    const pickedRes = await req(`/delivery/orders/${dOrderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${delToken}` },
      body: JSON.stringify({ status: 'Picked Up' }),
    });
    assert.strictEqual(pickedRes.status, 200);
    assert.strictEqual(pickedRes.data.order.status, 'Picked Up');

    const outRes = await req(`/delivery/orders/${dOrderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${delToken}` },
      body: JSON.stringify({ status: 'Out for Delivery' }),
    });
    assert.strictEqual(outRes.status, 200);
    assert.strictEqual(outRes.data.order.status, 'Out for Delivery');

    const deliveredRes = await req(`/delivery/orders/${dOrderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${delToken}` },
      body: JSON.stringify({ status: 'Delivered' }),
    });
    assert.strictEqual(deliveredRes.status, 200);
    assert.strictEqual(deliveredRes.data.order.status, 'Delivered');
    assert.strictEqual(deliveredRes.data.order.paymentStatus, 'Paid');

    const delDash = await req('/delivery/dashboard', {
      headers: { Authorization: `Bearer ${delToken}` },
    });
    assert.strictEqual(delDash.status, 200);
    assert.ok(delDash.data.stats.completedCount >= 1);

    const delEarn = await req('/delivery/earnings', {
      headers: { Authorization: `Bearer ${delToken}` },
    });
    assert.strictEqual(delEarn.status, 200);
    assert.ok(delEarn.data.earnings.total >= 25);

    const availRes = await req('/delivery/availability', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${delToken}` },
      body: JSON.stringify({ isAvailable: false }),
    });
    assert.strictEqual(availRes.status, 200);
    assert.strictEqual(availRes.data.isAvailable, false);

    // Customer blocked from delivery portal
    const custBlockedDelivery = await req('/delivery/dashboard', {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.strictEqual(custBlockedDelivery.status, 403);

    // 15. Extended Admin APIs (Customer detail, Reviews, Notifications, Settings, Image Upload, Extended Stats)
    const extStats = await req('/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(extStats.status, 200);
    assert.ok(typeof extStats.data.stats.weeklyRevenue === 'number');
    assert.ok(typeof extStats.data.stats.monthlyRevenue === 'number');
    assert.ok(typeof extStats.data.stats.pendingOrdersCount === 'number');

    const custList = await req('/admin/customers', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(custList.status, 200);
    const firstCustId = custList.data.customers[0]._id;
    const custDetail = await req(`/admin/customers/${firstCustId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(custDetail.status, 200);
    assert.ok(Array.isArray(custDetail.data.orders));

    const notifRes = await req('/admin/notifications', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(notifRes.status, 200);
    assert.ok(Array.isArray(notifRes.data.notifications));

    const revRes = await req('/admin/reviews', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(revRes.status, 200);

    const setRes = await req('/admin/settings', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ freeDeliveryThreshold: 500, flatDeliveryFee: 15 }),
    });
    assert.strictEqual(setRes.status, 200);

    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const uploadRes = await req('/admin/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ dataUrl: tinyPng, filename: 'test.png' }),
    });
    assert.strictEqual(uploadRes.status, 201);
    assert.ok(uploadRes.data.url.startsWith('/uploads/'));

    console.log('ALL 15 BACKEND INTEGRATION SUITES PASSED!');
  } finally {
    io.close();
    server.close();
    await disconnectDB();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
