import { api } from './apiClient.js';

export function createOrder(payload) {
  return api('/orders', { method: 'POST', body: payload });
}

export function getMyOrders() {
  return api('/orders/my');
}

export function getOrder(id) {
  return api(`/orders/${id}`);
}

export function cancelOrder(id) {
  return api(`/orders/${id}/cancel`, { method: 'POST', body: {} });
}

export function listActiveCoupons() {
  return api('/coupons/active', { auth: false });
}

export function validateCoupon(code, subtotal) {
  return api('/coupons/validate', { method: 'POST', auth: false, body: { code, subtotal } });
}

export function generateSmartBasket(payload) {
  return api('/smart-basket/generate', { method: 'POST', auth: false, body: payload });
}

export function getPaymentConfig() {
  return api('/payments/config', { auth: false });
}

export function createPaymentSession(payload) {
  return api('/payments/create-session', { method: 'POST', body: payload });
}

export function verifyPayment(payload) {
  return api('/payments/verify', { method: 'POST', body: payload });
}
