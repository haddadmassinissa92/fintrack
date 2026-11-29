// src/store/auth.js
//
// Session de l'utilisateur. Le jeton est gardé dans le coffre sécurisé du
// téléphone (Keychain sur iPhone, Keystore sur Android), jamais dans un
// stockage en clair.

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { api, errMsg, setAuthToken, setUnauthorizedHandler } from '../api/client';
import { useAccountStore } from './account';

const TOKEN_KEY = 'fintrack_token';

// Message pour une erreur levée par startSession (pas de réponse du serveur)
// ou par un échec d'appel : on préfère le message du serveur, sinon le nôtre.
const failure = (error) => ({
  ok: false,
  message: error?.response ? errMsg(error) : error?.message || errMsg(error),
});

export const useAuth = create((set, get) => ({
  user: null,
  // false tant qu'on n'a pas vérifié s'il existe déjà une session
  ready: false,
  // true si le serveur est injoignable au démarrage (on garde alors le jeton)
  bootError: false,

  // Au lancement : relit le jeton et vérifie qu'il est toujours valide
  bootstrap: async () => {
    set({ bootError: false });
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) {
        setAuthToken(token);
        const { data } = await api.get('/auth/check');
        set({ user: data });
      }
      set({ ready: true });
    } catch (error) {
      if (error?.response?.status === 401) {
        // Jeton refusé par le serveur : on repart d'une session propre
        await get().logoutLocal();
        set({ ready: true });
      } else {
        // Réseau ou serveur indisponible : on garde le jeton et on propose de réessayer
        set({ bootError: true, ready: true });
      }
    }
  },

  // Enregistre la session reçue du serveur (le jeton est dans data.token)
  startSession: async (data) => {
    const { token, ...user } = data;
    if (!token) {
      throw new Error(
        "Le serveur n'a pas renvoyé de jeton. Vérifie que le backend contient la modification pour l'application mobile.",
      );
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    setAuthToken(token);
    set({ user, bootError: false });
  },

  login: async (email, password) => {
    try {
      const { data } = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      if (data.requires2FA) {
        return { ok: true, requires2FA: true, preAuthToken: data.preAuthToken };
      }
      await get().startSession(data);
      return { ok: true };
    } catch (error) {
      return failure(error);
    }
  },

  verify2FA: async (preAuthToken, code) => {
    try {
      const { data } = await api.post('/auth/2fa/verify-login', { preAuthToken, code });
      await get().startSession(data);
      return { ok: true };
    } catch (error) {
      return failure(error);
    }
  },

  signup: async (username, email, password) => {
    try {
      const { data } = await api.post('/auth/signup', {
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      await get().startSession(data);
      return { ok: true };
    } catch (error) {
      return failure(error);
    }
  },

  forgotPassword: async (email) => {
    try {
      const { data } = await api.post('/auth/forgot-password', {
        email: email.trim().toLowerCase(),
      });
      return { ok: true, message: data.message };
    } catch (error) {
      return failure(error);
    }
  },

  // Supprime le compte ET toutes ses données (exigé par l'App Store)
  deleteAccount: async () => {
    try {
      await api.delete('/auth/me');
      await get().logoutLocal();
      return { ok: true };
    } catch (error) {
      return failure(error);
    }
  },

  logout: async () => {
    // Le serveur ne fait qu'effacer son cookie (inutile ici) : on ignore un échec
    await api.post('/auth/logout').catch(() => {});
    await get().logoutLocal();
  },

  // Efface la session sur le téléphone, sans appeler le serveur
  logoutLocal: async () => {
    setAuthToken(null);
    useAccountStore.getState().clearActiveAccount();
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
    set({ user: null });
  },
}));

// Un 401 en cours d'utilisation (jeton expiré ou révoqué) = retour à la connexion
setUnauthorizedHandler(() => {
  useAuth.getState().logoutLocal();
});
