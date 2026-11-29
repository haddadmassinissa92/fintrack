// src/api/client.js
//
// Client HTTP partagé. Sur le site web, la session vit dans un cookie
// httpOnly ; un téléphone n'en a pas de fiable. L'application garde donc le
// jeton dans le coffre sécurisé du téléphone (voir store/auth.js) et le joint
// à chaque requête dans l'en-tête "Authorization: Bearer <jeton>".

import axios from 'axios';
import { API_URL } from '../config';

let token = null;
let accountOwnerId = null;
let onUnauthorized = null;
let onAccountAccessDenied = null;

export const setAuthToken = (value) => {
  token = value;
};

// Appelée quand le serveur répond 401 alors qu'on est connecté (jeton expiré
// ou révoqué) : le store de connexion y branche la déconnexion locale.
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export const setAccountOwnerId = (value) => {
  accountOwnerId = value || null;
};

export const setAccountAccessDeniedHandler = (handler) => {
  onAccountAccessDenied = handler;
};

export const api = axios.create({
  baseURL: API_URL,
  // Généreux : l'hébergement gratuit du backend peut mettre ~50 s à se réveiller
  timeout: 60000,
  headers: { 'X-Client': 'mobile' },
});

api.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const url = (config.url || '').replace(/^\/+/, '');
  const isPersonalAccountRoute = /^accounts(?:$|\/(?!active(?:\/|$)))/.test(url);
  if (accountOwnerId && !/^(auth|push)\//.test(url) && !isPersonalAccountRoute) {
    config.headers['X-Account-Owner'] = accountOwnerId;
  }
  return config;
});

// Ces appels renvoient 401/400 pour de simples erreurs de saisie : on ne
// déconnecte pas l'utilisateur dans ce cas.
const AUTH_ENDPOINTS = /^\/auth\/(login|signup|forgot-password|2fa\/verify-login)/;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (
      status === 403 &&
      error.response?.data?.code === 'ACCOUNT_ACCESS_DENIED' &&
      onAccountAccessDenied
    ) {
      onAccountAccessDenied();
    }
    if (status === 401 && token && !AUTH_ENDPOINTS.test(url) && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  },
);

// Message lisible pour l'utilisateur, quelle que soit la cause de l'erreur
export function errMsg(error) {
  const serverMessage = error?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (error?.code === 'ECONNABORTED') {
    return 'Le serveur met trop de temps à répondre. Réessaie dans un instant.';
  }
  if (!error?.response) {
    return 'Connexion impossible. Vérifie ta connexion internet.';
  }
  return 'Une erreur est survenue. Réessaie.';
}
