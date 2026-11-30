// models/user.model.js

const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    // Devise utilisée pour l'affichage des montants dans toute
    // l'application (pas de conversion réelle, purement un libellé
    // d'affichage choisi par l'utilisateur)
    // Dernier mois ("2026-09") pour lequel le récapitulatif mensuel par
    // email a déjà été envoyé — voir monthlyRecap.service.js
    lastRecapMonth: {
      type: String,
      default: null,
    },
    currency: {
      type: String,
      default: "DZD",
    },

    // Version incrémentée pour invalider tous les jetons de connexion en
    // cours (utile pour "se déconnecter de partout" ou après un
    // changement de mot de passe)
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // Jeton temporaire de réinitialisation de mot de passe : généré à la
    // demande, à usage unique, et valable 1 heure (voir resetPasswordExpires)
    resetPasswordToken: {
      type: String,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },

    // Authentification à double facteur (2FA / TOTP)
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    twoFactorSecret: {
      type: String,
      default: null,
    },
    twoFactorTempSecret: {
      type: String,
      default: null,
    },
    twoFactorBackupCodes: [
      {
        codeHash: { type: String, required: true },
        used: { type: Boolean, default: false },
      },
    ],

    // Verrouillage par Code PIN & Biométrie
    pinCodeEnabled: {
      type: Boolean,
      default: false,
    },
    pinCodeHash: {
      type: String,
      default: null,
    },
    pinCodeSalt: {
      type: String,
      default: null,
    },
    autoLockTimeout: {
      type: Number,
      default: 5,
    },
    biometricsEnabled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
