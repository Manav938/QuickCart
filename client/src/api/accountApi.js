import { api } from './apiClient.js';

export function updateProfile(payload) {
  return api('/account/profile', { method: 'PUT', body: payload });
}

export function getBudgetSummary() {
  return api('/account/budget-summary');
}

export function getCart() {
  return api('/account/cart');
}

export function setCartItem(productId, quantity) {
  return api('/account/cart/items', { method: 'PUT', body: { productId, quantity } });
}

export function batchAddCart(items, mode = 'merge') {
  return api('/account/cart/batch', { method: 'POST', body: { items, mode } });
}

export function removeCartItem(productId) {
  return api(`/account/cart/items/${productId}`, { method: 'DELETE' });
}

export function clearCart() {
  return api('/account/cart', { method: 'DELETE' });
}

export function getAddresses() {
  return api('/account/addresses');
}

export function addAddress(payload) {
  return api('/account/addresses', { method: 'POST', body: payload });
}

export function updateAddress(id, payload) {
  return api(`/account/addresses/${id}`, { method: 'PUT', body: payload });
}

export function deleteAddress(id) {
  return api(`/account/addresses/${id}`, { method: 'DELETE' });
}

export function getWishlist() {
  return api('/account/wishlist');
}

export function toggleWishlist(productId) {
  return api(`/account/wishlist/${productId}`, { method: 'POST', body: {} });
}

export function getLists() {
  return api('/account/lists');
}

export function createList(payload) {
  return api('/account/lists', { method: 'POST', body: payload });
}

export function updateList(id, payload) {
  return api(`/account/lists/${id}`, { method: 'PUT', body: payload });
}

export function duplicateList(id) {
  return api(`/account/lists/${id}/duplicate`, { method: 'POST', body: {} });
}

export function deleteList(id) {
  return api(`/account/lists/${id}`, { method: 'DELETE' });
}

export function addListItem(listId, productId, quantity = 1) {
  return api(`/account/lists/${listId}/items`, { method: 'POST', body: { productId, quantity } });
}

export function updateListItem(listId, itemId, payload) {
  return api(`/account/lists/${listId}/items/${itemId}`, { method: 'PATCH', body: payload });
}

export function removeListItem(listId, itemId) {
  return api(`/account/lists/${listId}/items/${itemId}`, { method: 'DELETE' });
}

export function getBaskets() {
  return api('/account/baskets');
}

export function saveBasket(payload) {
  return api('/account/baskets', { method: 'POST', body: payload });
}

export function deleteBasket(id) {
  return api(`/account/baskets/${id}`, { method: 'DELETE' });
}
