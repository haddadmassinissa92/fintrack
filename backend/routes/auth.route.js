// routes/auth.route.js

const express = require("express");
const rateLimit = require("express-rate-limit");
const { body } = require("express-validator");
const {
  signup,
  login,
  logout,
  checkAuth,
  updateCurrency,
  forgotPassword,
  resetPassword,
  exportAccountData,
  updatePassword,
  updateProfile,
  deleteAccount,
  verifyLogin2FA,
  setup2FA,
  enable2FA,
  disable2FA,
  setupPin,
  verifyPin,
  disablePin,
  updatePinSettings,
  unlockWithPassword,
} = require("../controllers/auth.controller");
const protectRoute = require("../middlewares/protectRoute");

const router = express.Router();

// Limite les tentatives de connexion pour freiner une attaque par force
// brute sur les mots de passe (10 tentatives max, par adresse IP, toutes
// les 15 minutes)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop de tentatives. Réessayez dans quelques minutes." },
});

const signupValidation = [
  body("username").trim().isLength({ min: 3 }).withMessage("Nom d'utilisateur trop court."),
  body("email").isEmail().withMessage("Email invalide."),
  body("password").isLength({ min: 6 }).withMessage("Mot de passe trop court."),
];

const validate = (req, res, next) => {
  const { validationResult } = require("express-validator");
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }
  next();
};

router.post("/signup", authLimiter, signupValidation, validate, signup);
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.get("/check", protectRoute, checkAuth);
router.put("/currency", protectRoute, updateCurrency);
router.put("/password", protectRoute, updatePassword);
router.put("/profile", protectRoute, updateProfile);
router.delete("/me", protectRoute, deleteAccount);
router.get("/export-data", protectRoute, exportAccountData);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password/:token", authLimiter, resetPassword);

// Routes Double Authentification (2FA)
router.post("/2fa/verify-login", authLimiter, verifyLogin2FA);
router.post("/2fa/setup", protectRoute, setup2FA);
router.post("/2fa/enable", protectRoute, enable2FA);
router.post("/2fa/disable", protectRoute, disable2FA);

// Routes Verrouillage par Code PIN & Biométrie
router.post("/pin/setup", protectRoute, setupPin);
router.post("/pin/verify", protectRoute, verifyPin);
router.post("/pin/disable", protectRoute, disablePin);
router.put("/pin/settings", protectRoute, updatePinSettings);
router.post("/pin/unlock-password", protectRoute, unlockWithPassword);

module.exports = router;
