import { api } from './apiClient.js';

export function listProducts(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  });
  const suffix = query.toString() ? `?${query}` : '';
  return api(`/products${suffix}`, { auth: true });
}

export function getProduct(id) {
  return api(`/products/${id}`);
}

export function getCategories() {
  return api('/categories', { auth: false });
}

export function getRecommendations(productIds = []) {
  const query = productIds.length ? `?productIds=${productIds.join(',')}&limit=6` : '?limit=6';
  return api(`/recommendations${query}`, { auth: false });
}

export function addReview(productId, payload) {
  return api(`/products/${productId}/reviews`, { method: 'POST', body: payload });
}
