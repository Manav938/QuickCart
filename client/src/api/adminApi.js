import { api } from './apiClient.js';

export function adminLogin(payload) {
  return api('/admin/login', { method: 'POST', auth: false, body: payload });
}

export function getStats() {
  return api('/admin/stats');
}

export function listOrders(params = {}) {
  const query = new URLSearchParams(params);
  return api(`/admin/orders?${query}`);
}

export function updateOrderStatus(id, status, note = '') {
  return api(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status, note } });
}

export function getInventory() {
  return api('/admin/inventory');
}

export function updateStock(id, stock, reason) {
  return api(`/admin/inventory/${id}`, { method: 'PATCH', body: { stock, reason } });
}

export function listCustomers(params = {}) {
  const query = new URLSearchParams(params);
  return api(`/admin/customers?${query}`);
}

export function getCustomerDetail(id) {
  return api(`/admin/customers/${id}`);
}

export function updateCustomerStatus(id, payload) {
  return api(`/admin/customers/${id}`, { method: 'PATCH', body: payload });
}

export function createProduct(payload) {
  return api('/products', { method: 'POST', body: payload });
}

export function updateProduct(id, payload) {
  return api(`/products/${id}`, { method: 'PUT', body: payload });
}

export function deleteProduct(id) {
  return api(`/products/${id}`, { method: 'DELETE' });
}

export function listCoupons() {
  return api('/coupons');
}

export function createCoupon(payload) {
  return api('/coupons', { method: 'POST', body: payload });
}

export function updateCoupon(id, payload) {
  return api(`/coupons/${id}`, { method: 'PUT', body: payload });
}

export function deleteCoupon(id) {
  return api(`/coupons/${id}`, { method: 'DELETE' });
}

export function listDeliveryPartners() {
  return api('/admin/delivery-partners');
}

export function createDeliveryPartner(payload) {
  return api('/admin/delivery-partners', { method: 'POST', body: payload });
}

export function assignDeliveryPartner(orderId, deliveryPartnerId) {
  return api(`/admin/orders/${orderId}/assign`, { method: 'PATCH', body: { deliveryPartnerId } });
}

export function addServiceArea(payload) {
  return api('/delivery/areas', { method: 'POST', body: payload });
}

export function removeServiceArea(id) {
  return api(`/delivery/areas/${id}`, { method: 'DELETE' });
}

export function listAdminCategories() {
  return api('/admin/categories');
}

export function createAdminCategory(payload) {
  return api('/admin/categories', { method: 'POST', body: payload });
}

export function updateAdminCategory(id, payload) {
  return api(`/admin/categories/${id}`, { method: 'PUT', body: payload });
}

export function deleteAdminCategory(id) {
  return api(`/admin/categories/${id}`, { method: 'DELETE' });
}

export function listAdminReviews(params = {}) {
  const query = new URLSearchParams(params);
  return api(`/admin/reviews?${query}`);
}

export function deleteAdminReview(productId, reviewId) {
  return api(`/admin/reviews/${productId}/${reviewId}`, { method: 'DELETE' });
}

export function getAdminNotifications() {
  return api('/admin/notifications');
}

export function getAdminSettings() {
  return api('/admin/settings');
}

export function updateAdminSettings(payload) {
  return api('/admin/settings', { method: 'PUT', body: payload });
}

export function uploadAdminImage(dataUrl, filename) {
  return api('/admin/upload', { method: 'POST', body: { dataUrl, filename } });
}
