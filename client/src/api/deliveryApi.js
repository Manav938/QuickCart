import { api } from './apiClient.js';

export function checkDeliveryAvailability({ pincode = '', city = '' }) {
  const query = new URLSearchParams();
  if (pincode) query.set('pincode', pincode);
  if (city) query.set('city', city);
  return api(`/delivery/check?${query}`, { auth: false });
}

export function listServiceAreas() {
  return api('/delivery/areas', { auth: false });
}

export function getDeliveryDashboard() {
  return api('/delivery/dashboard');
}

export function toggleDeliveryAvailability(isAvailable) {
  return api('/delivery/availability', { method: 'PATCH', body: { isAvailable } });
}

export function listDeliveryOrders(params = {}) {
  const query = new URLSearchParams(params);
  return api(`/delivery/orders?${query}`);
}

export function getDeliveryOrder(id) {
  return api(`/delivery/orders/${id}`);
}

export function acceptDeliveryOrder(id) {
  return api(`/delivery/orders/${id}/accept`, { method: 'POST', body: {} });
}

export function rejectDeliveryOrder(id, reason = '') {
  return api(`/delivery/orders/${id}/reject`, { method: 'POST', body: { reason } });
}

export function updateDeliveryOrderStatus(id, status, note = '') {
  return api(`/delivery/orders/${id}/status`, { method: 'PATCH', body: { status, note } });
}

export function getDeliveryEarnings() {
  return api('/delivery/earnings');
}

export function getDeliveryNotifications() {
  return api('/delivery/notifications');
}
