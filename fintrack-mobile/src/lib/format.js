// src/lib/format.js
//
// Formatage des montants et des dates, sans dépendre de Intl (son support
// varie selon le téléphone) : le résultat est identique partout.

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const MONTHS_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
];

const pad = (n) => String(n).padStart(2, '0');

// 12500 -> "12 500 DZD", 1234.5 -> "1 234,50 DZD"
export function formatAmount(value, currency = 'DZD') {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  const [int, dec] = Math.abs(n).toFixed(2).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  const decimals = dec === '00' ? '' : `,${dec}`;
  return `${n < 0 ? '-' : ''}${grouped}${decimals} ${currency}`;
}

// "12,5" ou "1 234.5" -> 12.5 ou 1234.5 (NaN si illisible)
export function parseAmount(text) {
  const cleaned = String(text ?? '').replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export const monthLabel = (month, year) => `${MONTHS[month - 1]} ${year}`;

export function shiftMonth(month, year, delta) {
  const d = new Date(year, month - 1 + delta, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

// "2026-09-12T10:00:00Z" -> "12 sept. 2026"
export function formatDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

// Date -> "2026-09-12" (jour local, pour le champ de saisie)
export const toInputDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "2026-09-12" -> Date à midi (évite les décalages de fuseau horaire autour
// de minuit). Renvoie null si le texte n'est pas une vraie date.
export function parseInputDate(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(y, mo - 1, da, 12, 0, 0);
  if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
  return d;
}

// Variation en % ; null (rien le mois dernier) -> texte vide
export function percentText(change) {
  if (change === null || change === undefined || Number.isNaN(change)) return '';
  const rounded = Math.round(change);
  return `${rounded > 0 ? '+' : ''}${rounded} %`;
}
