"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Settings as SettingsIcon, Check, ArrowLeft, Download, Lock, Tag, User, Trash2, Shield, ShieldCheck, ShieldAlert, Copy, Key, Fingerprint, Smartphone, KeyRound } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { usePinLockStore } from "@/store/usePinLockStore";
import Navbar from "@/components/Navbar";
import PushNotificationToggle from "@/components/PushNotificationToggle";
import ShareManager from "@/components/ShareManager";
import CategoryManager from "@/components/CategoryManager";

const COMMON_CURRENCIES = [
  { code: "DZD", label: "DZD — Dinar algérien" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "USD", label: "USD — Dollar américain" },
  { code: "GBP", label: "GBP — Livre sterling" },
  { code: "MAD", label: "MAD — Dirham marocain" },
  { code: "TND", label: "TND — Dinar tunisien" },
  { code: "CAD", label: "CAD — Dollar canadien" },
  { code: "CHF", label: "CHF — Franc suisse" },
];

export default function SettingsPage() {
  const router = useRouter();
  const {
    authUser,
    isCheckingAuth,
    checkAuth,
    updateCurrency,
    exportAccountData,
    updatePassword,
    updateProfile,
    deleteAccount,
    setup2FA,
    enable2FA,
    disable2FA,
  } = useAuthStore();
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  // 2FA / TOTP
  const [showSetup2FAModal, setShowSetup2FAModal] = useState(false);
  const [showDisable2FAModal, setShowDisable2FAModal] = useState(false);
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [confirm2FACode, setConfirm2FACode] = useState("");
  const [generatedBackupCodes, setGeneratedBackupCodes] = useState<string[] | null>(null);
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [disableLoading, setDisableLoading] = useState(false);
  const [disableError, setDisableError] = useState("");

  // Verrouillage par Code PIN & Biométrie
  const { setupPin, disablePin, updatePinSettings } = usePinLockStore();
  const [showSetupPinModal, setShowSetupPinModal] = useState(false);
  const [showDisablePinModal, setShowDisablePinModal] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinTimeout, setPinTimeout] = useState<number>(5);
  const [pinBiometrics, setPinBiometrics] = useState(false);
  const [pinModalLoading, setPinModalLoading] = useState(false);
  const [pinModalError, setPinModalError] = useState("");
  const [disablePinPassword, setDisablePinPassword] = useState("");
  const [disablePinCode, setDisablePinCode] = useState("");
  const [disablePinLoading, setDisablePinLoading] = useState(false);
  const [disablePinError, setDisablePinError] = useState("");

  const [currency, setCurrency] = useState("DZD");
  const [customCurrency, setCustomCurrency] = useState("");
  const [isCustom, setIsCustom] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Changement de mot de passe
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Gestion des catégories
  const [showCategoryManager, setShowCategoryManager] = useState(false);

  // Modifier le profil
  const [editUsername, setEditUsername] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Suppression du compte
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleExport = async () => {
    setIsExporting(true);
    setExportError("");
    const res = await exportAccountData();
    setIsExporting(false);
    if (!res.success) setExportError(res.message);
  };

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!isCheckingAuth && !authUser) {
      router.replace("/login");
    }
  }, [authUser, isCheckingAuth, router]);

  useEffect(() => {
    if (!authUser?.currency) return;
    const known = COMMON_CURRENCIES.some((c) => c.code === authUser.currency);
    if (known) {
      setCurrency(authUser.currency);
      setIsCustom(false);
    } else {
      setIsCustom(true);
      setCustomCurrency(authUser.currency);
    }
  }, [authUser?.currency]);

  // Pré-remplir les champs profil dès que authUser est disponible
  useEffect(() => {
    if (authUser) {
      setEditUsername(authUser.username || "");
      setEditEmail(authUser.email || "");
    }
  }, [authUser]);

  const handleSubmitCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = (isCustom ? customCurrency : currency).trim().toUpperCase();
    if (!value) {
      setMessage({ type: "error", text: "Indique un code de devise." });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    const result = await updateCurrency(value);
    setIsSaving(false);

    if (result.success) {
      if (result.from && result.to && result.rate !== 1) {
        setMessage({
          type: "success",
          text: `Conversion effectuée : 1 ${result.from} = ${result.rate.toFixed(6)} ${result.to}. Tous tes montants ont été mis à jour.`,
        });
      } else {
        setMessage({ type: "success", text: "Devise mise à jour." });
      }
    } else {
      setMessage({ type: "error", text: result.message });
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    const uname = editUsername.trim();
    const mail = editEmail.trim();
    if (!uname || !mail) {
      setProfileMessage({ type: "error", text: "Le nom d'utilisateur et l'email sont requis." });
      return;
    }
    setProfileLoading(true);
    const res = await updateProfile(uname, mail);
    setProfileLoading(false);
    if (res.success) {
      setProfileMessage({ type: "success", text: "Profil mis à jour avec succès !" });
    } else {
      setProfileMessage({ type: "error", text: res.message });
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== authUser?.username) {
      setDeleteError("Le nom d'utilisateur ne correspond pas.");
      return;
    }
    setDeleteLoading(true);
    setDeleteError("");
    const res = await deleteAccount();
    setDeleteLoading(false);
    if (res.success) {
      router.replace("/login");
    } else {
      setDeleteError(res.message || "Erreur lors de la suppression.");
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage({ type: "error", text: "Tous les champs sont requis." });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMessage({ type: "error", text: "Le nouveau mot de passe doit contenir au moins 6 caractères." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: "error", text: "Les nouveaux mots de passe ne correspondent pas." });
      return;
    }

    setPasswordLoading(true);
    const res = await updatePassword(currentPassword, newPassword);
    setPasswordLoading(false);

    if (res.success) {
      setPasswordMessage({ type: "success", text: "Mot de passe modifié avec succès !" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      setPasswordMessage({ type: "error", text: res.message });
    }
  };

  const handleStartSetup2FA = async () => {
    setSetupLoading(true);
    setSetupError("");
    setConfirm2FACode("");
    setGeneratedBackupCodes(null);
    setCopiedSecret(false);
    const res = await setup2FA();
    setSetupLoading(false);
    if (res.success && res.secret && res.otpauthUrl) {
      setSetupData({ secret: res.secret, otpauthUrl: res.otpauthUrl });
      setShowSetup2FAModal(true);
    } else {
      alert(res.message || "Impossible d'initialiser le 2FA.");
    }
  };

  const handleConfirmEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm2FACode.trim()) return;
    setSetupLoading(true);
    setSetupError("");
    const res = await enable2FA(confirm2FACode.trim());
    setSetupLoading(false);
    if (res.success && res.backupCodes) {
      setGeneratedBackupCodes(res.backupCodes);
    } else {
      setSetupError(res.message || "Code invalide. Vérifie l'heure de ton appareil et réessaie.");
    }
  };

  const handleConfirmDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword || !disableCode.trim()) return;
    setDisableLoading(true);
    setDisableError("");
    const res = await disable2FA(disablePassword, disableCode.trim());
    setDisableLoading(false);
    if (res.success) {
      setShowDisable2FAModal(false);
      setDisablePassword("");
      setDisableCode("");
    } else {
      setDisableError(res.message || "Impossible de désactiver le 2FA.");
    }
  };

  const handleDownloadBackupCodes = () => {
    if (!generatedBackupCodes) return;
    const content = `=== CODES DE SECOURS FINTRACK ===\nCompte : ${authUser?.email}\nDate : ${new Date().toLocaleDateString("fr-FR")}\n\nATTENTION : Conserve ces codes dans un endroit sûr et secret.\nChaque code ne peut être utilisé qu'une seule fois si tu perds l'accès à ton application d'authentification.\n\n` + generatedBackupCodes.map((code, idx) => `${idx + 1}. ${code}`).join("\n") + "\n";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `fintrack-codes-secours-${authUser?.username || "compte"}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  // Initialisation des préférences PIN depuis authUser
  useEffect(() => {
    if (authUser) {
      setPinTimeout(authUser.autoLockTimeout ?? 5);
      setPinBiometrics(authUser.biometricsEnabled ?? false);
    }
  }, [authUser]);

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin !== confirmPin) {
      setPinModalError("Les codes PIN ne correspondent pas.");
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinModalError("Le code PIN doit comporter exactement 4 chiffres.");
      return;
    }
    setPinModalLoading(true);
    setPinModalError("");
    const res = await setupPin(newPin, pinTimeout, pinBiometrics);
    setPinModalLoading(false);
    if (res.success) {
      setShowSetupPinModal(false);
      setNewPin("");
      setConfirmPin("");
      checkAuth();
    } else {
      setPinModalError(res.message || "Erreur lors de la configuration du PIN.");
    }
  };

  const handleDisablePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePinPassword && !disablePinCode) {
      setDisablePinError("Veuillez renseigner votre mot de passe ou votre code PIN.");
      return;
    }
    setDisablePinLoading(true);
    setDisablePinError("");
    const res = await disablePin({ password: disablePinPassword, pin: disablePinCode });
    setDisablePinLoading(false);
    if (res.success) {
      setShowDisablePinModal(false);
      setDisablePinPassword("");
      setDisablePinCode("");
      checkAuth();
    } else {
      setDisablePinError(res.message || "Code PIN ou mot de passe incorrect.");
    }
  };

  const handleUpdatePinSettings = async (timeout: number, bio: boolean) => {
    setPinTimeout(timeout);
    setPinBiometrics(bio);
    await updatePinSettings({ autoLockTimeout: timeout, biometricsEnabled: bio });
    checkAuth();
  };

  if (isCheckingAuth || !authUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-zinc-400 text-sm">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-1.5 text-sm text-zinc-500 hover:text-accent-600 transition"
        >
          <ArrowLeft size={15} strokeWidth={2} />
          Retour au tableau de bord
        </button>

        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <SettingsIcon size={20} className="text-accent-600" />
            Paramètres
          </h1>
          <p className="text-sm text-zinc-500">Gère les préférences et la sécurité de ton compte</p>
        </div>

        {/* 1. Catégories personnalisées */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold flex items-center gap-2">
                <Tag size={18} className="text-accent-600" />
                Catégories de transactions
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                Personnalise, renomme ou supprime tes catégories de revenus et de dépenses, ainsi que leurs couleurs et icônes.
              </p>
            </div>
            <button
              onClick={() => setShowCategoryManager(true)}
              className="shrink-0 ml-4 bg-accent-600 hover:bg-accent-700 text-white rounded-lg px-4 py-2 text-sm font-medium transition"
            >
              Gérer les catégories
            </button>
          </div>
        </div>

        {/* 2. Devise du compte */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <h2 className="font-semibold mb-1">Devise</h2>
          <p className="text-sm text-zinc-500 mb-4">
            Devise utilisée pour l&apos;affichage de tous tes montants — revenus, dépenses,
            budgets et objectifs d&apos;épargne. Changer de devise convertit automatiquement
            tous tes montants existants au taux de change actuel.
          </p>

          <form onSubmit={handleSubmitCurrency}>
            {message && (
              <p
                className={`text-sm rounded-lg px-3 py-2 mb-4 ${
                  message.type === "success"
                    ? "bg-accent-50 dark:bg-accent-950/40 text-accent-700 dark:text-accent-400"
                    : "bg-red-50 dark:bg-red-950/40 text-red-600"
                }`}
              >
                {message.text}
              </p>
            )}

            <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
              Devise
            </label>
            <select
              value={isCustom ? "custom" : currency}
              onChange={(e) => {
                if (e.target.value === "custom") {
                  setIsCustom(true);
                } else {
                  setIsCustom(false);
                  setCurrency(e.target.value);
                }
              }}
              className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 mb-3 bg-white dark:bg-zinc-900 text-sm"
            >
              {COMMON_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
              <option value="custom">Autre (code personnalisé)...</option>
            </select>

            {isCustom && (
              <input
                type="text"
                maxLength={8}
                placeholder="Ex. JPY"
                value={customCurrency}
                onChange={(e) => setCustomCurrency(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 mb-4 bg-white dark:bg-zinc-900 text-sm uppercase"
              />
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-1.5 bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition"
            >
              <Check size={15} strokeWidth={2.5} />
              {isSaving ? "Conversion en cours..." : "Enregistrer la devise"}
            </button>
          </form>
        </div>

        {/* 3. Sécurité : Changer de mot de passe */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <h2 className="font-semibold flex items-center gap-2 mb-1">
            <Lock size={18} className="text-accent-600" />
            Sécurité — Mot de passe
          </h2>
          <p className="text-sm text-zinc-500 mb-4">
            Modifie directement ton mot de passe de connexion.
          </p>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {passwordMessage && (
              <p
                className={`text-sm rounded-lg px-3 py-2 ${
                  passwordMessage.type === "success"
                    ? "bg-accent-50 dark:bg-accent-950/40 text-accent-700 dark:text-accent-400"
                    : "bg-red-50 dark:bg-red-950/40 text-red-600"
                }`}
              >
                {passwordMessage.text}
              </p>
            )}

            <div>
              <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
                Mot de passe actuel
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
                Nouveau mot de passe (min. 6 caractères)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
                Confirmer le nouveau mot de passe
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={passwordLoading}
              className="flex items-center gap-1.5 bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition"
            >
              <Check size={15} strokeWidth={2.5} />
              {passwordLoading ? "Mise à jour..." : "Modifier le mot de passe"}
            </button>
          </form>
        </div>

        {/* 3bis. Sécurité — Double authentification (2FA / TOTP) */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Shield size={18} className="text-accent-600" />
                <h2 className="font-semibold">Double authentification (2FA)</h2>
                {authUser?.twoFactorEnabled ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <ShieldCheck size={12} />
                    Activée
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    <ShieldAlert size={12} />
                    Désactivée
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-500">
                Protège ton compte avec une couche de sécurité supplémentaire (TOTP). Compatible avec Google Authenticator, Authy, 1Password, Microsoft Authenticator.
              </p>
            </div>
            {authUser?.twoFactorEnabled ? (
              <button
                type="button"
                onClick={() => {
                  setDisableError("");
                  setDisablePassword("");
                  setDisableCode("");
                  setShowDisable2FAModal(true);
                }}
                className="shrink-0 text-red-600 hover:text-red-700 dark:text-red-400 text-sm font-medium border border-red-200 dark:border-red-900/60 px-3.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition"
              >
                Désactiver le 2FA
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartSetup2FA}
                disabled={setupLoading}
                className="shrink-0 bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                {setupLoading ? "Initialisation..." : "Activer le 2FA"}
              </button>
            )}
          </div>
        </div>

        {/* 3ter. Sécurité — Verrouillage par Code PIN & Biométrie */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Smartphone size={18} className="text-accent-600" />
                <h2 className="font-semibold">Verrouillage par Code PIN & Biométrie</h2>
                {authUser?.pinCodeEnabled ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <ShieldCheck size={12} />
                    Activé
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    <ShieldAlert size={12} />
                    Désactivé
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-500">
                Verrouille automatiquement FinTrack après inactivité ou masquage de l&apos;application. Déverrouille instantanément via un code à 4 chiffres ou par empreinte / Face ID.
              </p>
            </div>
            {authUser?.pinCodeEnabled ? (
              <button
                type="button"
                onClick={() => {
                  setDisablePinError("");
                  setDisablePinPassword("");
                  setDisablePinCode("");
                  setShowDisablePinModal(true);
                }}
                className="shrink-0 text-red-600 hover:text-red-700 dark:text-red-400 text-sm font-medium border border-red-200 dark:border-red-900/60 px-3.5 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition"
              >
                Désactiver le PIN
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPinModalError("");
                  setNewPin("");
                  setConfirmPin("");
                  setShowSetupPinModal(true);
                }}
                className="shrink-0 bg-accent-600 hover:bg-accent-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                Activer le PIN
              </button>
            )}
          </div>

          {/* Options de réglage si activé */}
          {authUser?.pinCodeEnabled && (
            <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Délai de verrouillage automatique
                  </label>
                  <p className="text-xs text-zinc-500">
                    Verrouille FinTrack lorsque l&apos;application passe en arrière-plan.
                  </p>
                </div>
                <select
                  value={pinTimeout}
                  onChange={(e) => handleUpdatePinSettings(Number(e.target.value), pinBiometrics)}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-1.5 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-1 focus:ring-accent-500"
                >
                  <option value={0}>Immédiat (dès la fermeture de l&apos;onglet)</option>
                  <option value={1}>Après 1 minute</option>
                  <option value={5}>Après 5 minutes</option>
                  <option value={15}>Après 15 minutes</option>
                  <option value={30}>Après 30 minutes</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <div>
                  <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <Fingerprint size={16} className="text-accent-600" />
                    Déverrouillage biométrique (Face ID / Empreinte)
                  </label>
                  <p className="text-xs text-zinc-500">
                    Permet d&apos;utiliser le capteur biométrique de votre appareil pour déverrouiller l&apos;application.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={pinBiometrics}
                  onChange={(e) => handleUpdatePinSettings(pinTimeout, e.target.checked)}
                  className="w-4 h-4 text-accent-600 rounded border-zinc-300 focus:ring-accent-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* 4. Modifier le profil */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <h2 className="font-semibold flex items-center gap-2 mb-1">
            <User size={18} className="text-accent-600" />
            Mon profil
          </h2>
          <p className="text-sm text-zinc-500 mb-4">
            Modifie ton nom d&apos;utilisateur et ton adresse e-mail.
          </p>

          <form onSubmit={handleProfileSubmit} className="space-y-3">
            {profileMessage && (
              <p
                className={`text-sm rounded-lg px-3 py-2 ${
                  profileMessage.type === "success"
                    ? "bg-accent-50 dark:bg-accent-950/40 text-accent-700 dark:text-accent-400"
                    : "bg-red-50 dark:bg-red-950/40 text-red-600"
                }`}
              >
                {profileMessage.text}
              </p>
            )}

            <div>
              <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
                Nom d&apos;utilisateur
              </label>
              <input
                type="text"
                required
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm mb-1 text-zinc-600 dark:text-zinc-400">
                Adresse e-mail
              </label>
              <input
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={profileLoading}
              className="flex items-center gap-1.5 bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm font-medium transition"
            >
              <Check size={15} strokeWidth={2.5} />
              {profileLoading ? "Mise à jour..." : "Enregistrer le profil"}
            </button>
          </form>
        </div>

        {/* 5. Exporter les données */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <h2 className="font-semibold mb-1">Exporter mes données</h2>
          <p className="text-sm text-zinc-500 mb-4">
            Télécharge un fichier contenant toutes tes données FinTrack : transactions,
            budgets, objectifs d&apos;épargne, transactions récurrentes, dettes et catégories.
          </p>

          {exportError && (
            <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2 mb-4">
              {exportError}
            </p>
          )}

          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-1.5 border border-zinc-300 dark:border-zinc-700 hover:border-accent-500 hover:text-accent-600 disabled:opacity-50 rounded-lg px-4 py-2 text-sm font-medium transition"
          >
            <Download size={15} strokeWidth={2} />
            {isExporting ? "Préparation..." : "Télécharger toutes mes données (JSON)"}
          </button>
        </div>

        <ShareManager />

        <PushNotificationToggle />

        {/* 6. Zone de danger : Suppression du compte */}
        <div className="bg-red-50/50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-2xl p-5">
          <h2 className="font-semibold text-red-600 dark:text-red-400 flex items-center gap-2 mb-1">
            <Trash2 size={18} />
            Zone de danger
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
            La suppression de ton compte est irréversible. Toutes tes transactions, budgets, objectifs et paramètres seront définitivement effacés conformément au RGPD.
          </p>

          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText("");
              setDeleteError("");
              setShowDeleteModal(true);
            }}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2 text-sm font-medium transition"
          >
            <Trash2 size={15} />
            Supprimer définitivement mon compte
          </button>
        </div>
      </main>

      {showCategoryManager && (
        <CategoryManager onClose={() => setShowCategoryManager(false)} />
      )}

      {/* Modal de confirmation de suppression */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2 bg-red-100 dark:bg-red-950/50 rounded-xl">
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="font-bold text-lg text-zinc-900 dark:text-white">Confirmer la suppression</h3>
                <p className="text-xs text-zinc-500">Action irréversible</p>
              </div>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Pour confirmer la suppression de toutes tes données, saisis ton nom d&apos;utilisateur : <span className="font-semibold text-zinc-900 dark:text-white">{authUser?.username}</span>
            </p>

            {deleteError && (
              <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2">
                {deleteError}
              </p>
            )}

            <input
              type="text"
              placeholder={authUser?.username || "Ton pseudo"}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleteLoading || deleteConfirmText !== authUser?.username}
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white transition flex items-center gap-1.5"
              >
                {deleteLoading ? "Suppression..." : "Supprimer mon compte"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Configuration 2FA */}
      {showSetup2FAModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            {!generatedBackupCodes ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-accent-100 dark:bg-accent-950/50 text-accent-600 rounded-xl">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-zinc-900 dark:text-white">
                      Activer la double authentification
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Étape 1 sur 2 : Scanner le QR Code
                    </p>
                  </div>
                </div>

                <div className="text-sm text-zinc-600 dark:text-zinc-300 space-y-2">
                  <p>
                    1. Ouvre ton application d&apos;authentification (ex. Google Authenticator, Authy, Microsoft Authenticator).
                  </p>
                  <p>
                    2. Scanne le QR Code ci-dessous :
                  </p>
                </div>

                {setupData?.otpauthUrl && (
                  <div className="flex justify-center my-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                        setupData.otpauthUrl
                      )}`}
                      alt="QR Code TOTP 2FA"
                      className="w-44 h-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white p-2 shadow-sm"
                    />
                  </div>
                )}

                <div>
                  <p className="text-xs text-zinc-500 mb-1">
                    Ou saisis manuellement cette clé secrète dans ton application :
                  </p>
                  <div className="bg-zinc-100 dark:bg-zinc-800/80 px-3 py-2 rounded-lg flex items-center justify-between font-mono text-xs text-zinc-900 dark:text-zinc-100 select-all border border-zinc-200 dark:border-zinc-700">
                    <span className="tracking-wider">{setupData?.secret}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (setupData?.secret) {
                          navigator.clipboard.writeText(setupData.secret);
                          setCopiedSecret(true);
                          setTimeout(() => setCopiedSecret(false), 2000);
                        }
                      }}
                      className="ml-2 px-2 py-1 bg-white dark:bg-zinc-700 border border-zinc-200 dark:border-zinc-600 rounded text-xs font-sans text-accent-600 hover:text-accent-700 flex items-center gap-1 transition shrink-0"
                    >
                      <Copy size={12} />
                      {copiedSecret ? "Copié !" : "Copier"}
                    </button>
                  </div>
                </div>

                <form onSubmit={handleConfirmEnable2FA} className="space-y-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  {setupError && (
                    <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2">
                      {setupError}
                    </p>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      3. Saisis le code à 6 chiffres affiché par l&apos;application pour confirmer :
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoFocus
                      required
                      placeholder="Ex. 123456"
                      value={confirm2FACode}
                      onChange={(e) => setConfirm2FACode(e.target.value.replace(/\D/g, ""))}
                      className="w-full text-center tracking-widest text-lg font-mono border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-accent-500"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={setupLoading}
                      onClick={() => setShowSetup2FAModal(false)}
                      className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={setupLoading || confirm2FACode.length !== 6}
                      className="px-4 py-2 rounded-lg text-sm font-medium bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white transition flex items-center gap-1.5"
                    >
                      <Check size={16} />
                      {setupLoading ? "Vérification..." : "Activer la protection"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-emerald-600">
                  <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/50 rounded-xl">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-zinc-900 dark:text-white">
                      2FA activé avec succès !
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Étape 2 sur 2 : Sauvegarde tes codes de secours
                    </p>
                  </div>
                </div>

                <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl p-3 text-xs text-amber-800 dark:text-amber-300">
                  <strong>Important :</strong> Conserve ces codes dans un endroit sûr (gestionnaire de mots de passe ou carnet physique). Chacun de ces 8 codes ne peut être utilisé qu&apos;une seule fois en cas de perte de ton téléphone.
                </div>

                <div className="grid grid-cols-2 gap-2 bg-zinc-50 dark:bg-zinc-800/60 p-4 rounded-xl border border-zinc-200 dark:border-zinc-700">
                  {generatedBackupCodes.map((code, index) => (
                    <div
                      key={index}
                      className="font-mono text-center text-sm py-1.5 px-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 font-semibold tracking-wider select-all"
                    >
                      {code}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadBackupCodes}
                    className="flex-1 flex items-center justify-center gap-2 border border-zinc-300 dark:border-zinc-700 hover:border-accent-500 hover:text-accent-600 text-zinc-700 dark:text-zinc-300 rounded-lg px-4 py-2.5 text-sm font-medium transition"
                  >
                    <Download size={15} />
                    Télécharger les codes (.txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSetup2FAModal(false);
                      setGeneratedBackupCodes(null);
                    }}
                    className="flex-1 bg-accent-600 hover:bg-accent-700 text-white rounded-lg px-4 py-2.5 text-sm font-medium transition text-center"
                  >
                    J&apos;ai sauvegardé mes codes
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Désactivation 2FA */}
      {showDisable2FAModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2.5 bg-red-100 dark:bg-red-950/50 rounded-xl">
                <ShieldAlert size={24} />
              </div>
              <div>
                <h3 className="font-bold text-lg text-zinc-900 dark:text-white">
                  Désactiver le 2FA
                </h3>
                <p className="text-xs text-zinc-500">
                  Ton compte sera moins sécurisé
                </p>
              </div>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Pour des raisons de sécurité, saisis ton mot de passe ainsi qu&apos;un code temporaire ou un code de secours :
            </p>

            {disableError && (
              <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2">
                {disableError}
              </p>
            )}

            <form onSubmit={handleConfirmDisable2FA} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Mot de passe actuel
                </label>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1 flex items-center gap-1">
                  <Key size={13} />
                  Code à 6 chiffres ou code de secours
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex. 123456 ou 8A3F2C9E"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-accent-500 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={disableLoading}
                  onClick={() => setShowDisable2FAModal(false)}
                  className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={disableLoading || !disablePassword || !disableCode.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white transition flex items-center gap-1.5"
                >
                  {disableLoading ? "Désactivation..." : "Désactiver la protection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Configuration du Code PIN */}
      {showSetupPinModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-accent-50 dark:bg-accent-950/60 flex items-center justify-center text-accent-600">
                  <KeyRound size={18} />
                </div>
                <h3 className="font-semibold text-base">Configurer un Code PIN</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupPinModal(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-zinc-500">
              Définis un code à 4 chiffres pour sécuriser l&apos;accès à FinTrack lors de tes prochaines sessions.
            </p>

            {pinModalError && (
              <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2">
                {pinModalError}
              </p>
            )}

            <form onSubmit={handleSetupPin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Nouveau code PIN (4 chiffres)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  placeholder="••••"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-center text-xl tracking-widest bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-accent-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Confirmer le code PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  placeholder="••••"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-center text-xl tracking-widest bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-accent-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Délai de verrouillage automatique
                </label>
                <select
                  value={pinTimeout}
                  onChange={(e) => setPinTimeout(Number(e.target.value))}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-accent-500"
                >
                  <option value={0}>Immédiat (dès fermeture d&apos;onglet)</option>
                  <option value={1}>1 minute</option>
                  <option value={5}>5 minutes (recommandé)</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="modalBio"
                  checked={pinBiometrics}
                  onChange={(e) => setPinBiometrics(e.target.checked)}
                  className="w-4 h-4 text-accent-600 rounded border-zinc-300 focus:ring-accent-500"
                />
                <label htmlFor="modalBio" className="text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-1 cursor-pointer">
                  <Fingerprint size={14} className="text-accent-600" />
                  Activer aussi la biométrie (empreinte / Face ID)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={pinModalLoading}
                  onClick={() => setShowSetupPinModal(false)}
                  className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={pinModalLoading || newPin.length !== 4 || confirmPin.length !== 4}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white transition flex items-center gap-1.5"
                >
                  {pinModalLoading ? "Enregistrement..." : "Activer le code PIN"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Désactivation du Code PIN */}
      {showDisablePinModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <Lock size={18} />
                <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100">Désactiver le Code PIN</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDisablePinModal(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-zinc-500">
              Pour désactiver la protection par PIN, saisis soit ton code PIN actuel soit ton mot de passe principal.
            </p>

            {disablePinError && (
              <p className="text-sm bg-red-50 dark:bg-red-950/40 text-red-600 rounded-lg px-3 py-2">
                {disablePinError}
              </p>
            )}

            <form onSubmit={handleDisablePin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Code PIN actuel (4 chiffres)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={disablePinCode}
                  onChange={(e) => setDisablePinCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-center text-lg tracking-widest bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-accent-500 font-mono"
                />
              </div>

              <div className="text-center text-xs text-zinc-400 font-medium">— OU —</div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Mot de passe du compte
                </label>
                <input
                  type="password"
                  placeholder="Ton mot de passe"
                  value={disablePinPassword}
                  onChange={(e) => setDisablePinPassword(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={disablePinLoading}
                  onClick={() => setShowDisablePinModal(false)}
                  className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={disablePinLoading || (!disablePinCode && !disablePinPassword)}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white transition flex items-center gap-1.5"
                >
                  {disablePinLoading ? "Désactivation..." : "Confirmer la désactivation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
