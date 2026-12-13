import { api } from './apiClient.js';

export function register(payload) {
  return api('/auth/register', { method: 'POST', auth: false, body: payload });
}

export function login(payload) {
  return api('/auth/login', { method: 'POST', auth: false, body: payload });
}

export function me() {
  return api('/auth/me');
}

export function forgotPassword(email) {
  return api('/auth/forgot-password', { method: 'POST', auth: false, body: { email } });
}
