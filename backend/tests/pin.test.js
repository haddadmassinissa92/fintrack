const {
  validatePinFormat,
  validateTimeout,
  generatePinSalt,
  hashPin,
  verifyPin,
} = require("../pin.service");

describe("pin.service", () => {
  describe("validatePinFormat", () => {
    it("accepte un code PIN valide à 4 chiffres", () => {
      expect(validatePinFormat("1234")).toBe(true);
      expect(validatePinFormat("0000")).toBe(true);
      expect(validatePinFormat("9876")).toBe(true);
    });

    it("refuse les codes PIN trop courts, trop longs ou avec lettres", () => {
      expect(validatePinFormat("123")).toBe(false);
      expect(validatePinFormat("12345")).toBe(false);
      expect(validatePinFormat("12a4")).toBe(false);
      expect(validatePinFormat("")).toBe(false);
      expect(validatePinFormat(null)).toBe(false);
      expect(validatePinFormat(1234)).toBe(false);
    });
  });

  describe("validateTimeout", () => {
    it("accepte les durées autorisées", () => {
      expect(validateTimeout(0)).toBe(true);
      expect(validateTimeout(1)).toBe(true);
      expect(validateTimeout(5)).toBe(true);
      expect(validateTimeout(15)).toBe(true);
      expect(validateTimeout(30)).toBe(true);
    });

    it("refuse les durées non autorisées", () => {
      expect(validateTimeout(2)).toBe(false);
      expect(validateTimeout(10)).toBe(false);
      expect(validateTimeout(-1)).toBe(false);
    });
  });

  describe("hashPin & verifyPin", () => {
    it("hache et compare correctement le code PIN avec sel", () => {
      const pin = "4826";
      const salt = generatePinSalt();
      const hash = hashPin(pin, salt);

      expect(verifyPin(pin, salt, hash)).toBe(true);
      expect(verifyPin("0000", salt, hash)).toBe(false);
      expect(verifyPin("482", salt, hash)).toBe(false);
    });

    it("rejette si les arguments sont invalides", () => {
      expect(verifyPin(null, "salt", "hash")).toBe(false);
      expect(verifyPin("1234", null, "hash")).toBe(false);
      expect(verifyPin("1234", "salt", null)).toBe(false);
    });
  });
});
