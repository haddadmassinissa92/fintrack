// src/config.js
//
// Réglages de l'application, lus depuis le fichier .env (variables qui
// commencent par EXPO_PUBLIC_ : Expo les intègre à l'application au moment
// du build, elles ne sont donc JAMAIS secrètes — n'y mets aucune clé privée).

const raw = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5002/api';

// URL de l'API sans "/" final
export const API_URL = raw.replace(/\/+$/, '');

// Politique de confidentialité (exigée par App Store et Google Play)
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || '';
