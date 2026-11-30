// pin.service.js
//
// Service de gestion sécurisée du Code PIN de verrouillage :
// - Hachage PBKDF2-SHA256 avec sel aléatoire et comparaison en temps constant (timingSafeEqual)
// - Validation du format (exactement 4 chiffres)
// - Validation des délais d'inactivité autorisés (0, 1, 5, 15, 30 min)

const crypto = require("crypto");

function validatePinFormat(pin) {
  if (typeof pin !== "string") return false;
  return /^\d{4}$/.test(pin.trim());
}

function validateTimeout(timeout) {
  const allowed = [0, 1, 5, 15, 30];
  return allowed.includes(Number(timeout));
}

function generatePinSalt() {
  return crypto.randomBytes(16).toString("hex");
}

function hashPin(pin, salt) {
  return crypto.pbkdf2Sync(pin.trim(), salt, 10000, 32, "sha256").toString("hex");
}

function verifyPin(pin, salt, storedHash) {
  if (!validatePinFormat(pin) || !salt || !storedHash) return false;
  const hash = hashPin(pin, salt);
  try {
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(storedHash, "hex"));
  } catch {
    return false;
  }
}

module.exports = {
  validatePinFormat,
  validateTimeout,
  generatePinSalt,
  hashPin,
  verifyPin,
};
