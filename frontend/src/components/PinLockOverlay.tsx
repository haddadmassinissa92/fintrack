"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Lock, Delete, Fingerprint, KeyRound, AlertCircle } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { usePinLockStore } from "@/store/usePinLockStore";

export default function PinLockOverlay() {
  const { authUser } = useAuthStore();
  const {
    isLocked,
    lock,
    unlock,
    recordActivity,
    lastActiveTime,
    verifyPin,
    unlockWithPassword,
    pinLoading,
    pinError,
  } = usePinLockStore();

  const [enteredPin, setEnteredPin] = useState("");
  const [isShaking, setIsShaking] = useState(false);
  const [showPasswordFallback, setShowPasswordFallback] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  const hiddenTimeRef = useRef<number | null>(null);

  const pinEnabled = Boolean(authUser?.pinCodeEnabled);
  const timeoutMinutes = authUser?.autoLockTimeout ?? 5;
  const biometricsEnabled = Boolean(authUser?.biometricsEnabled);

  // 1. Détection de l'inactivité et du masquage de l'onglet
  useEffect(() => {
    if (!pinEnabled) return;

    const handleUserActivity = () => {
      recordActivity();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenTimeRef.current = Date.now();
        if (timeoutMinutes === 0) {
          lock();
        }
      } else {
        if (hiddenTimeRef.current && timeoutMinutes > 0) {
          const elapsed = (Date.now() - hiddenTimeRef.current) / (60 * 1000);
          if (elapsed >= timeoutMinutes) {
            lock();
          }
        }
        hiddenTimeRef.current = null;
        recordActivity();
      }
    };

    window.addEventListener("mousemove", handleUserActivity);
    window.addEventListener("mousedown", handleUserActivity);
    window.addEventListener("keydown", handleUserActivity);
    window.addEventListener("touchstart", handleUserActivity);
    window.addEventListener("scroll", handleUserActivity);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const intervalId = setInterval(() => {
      if (timeoutMinutes > 0 && !isLocked) {
        const elapsedMinutes = (Date.now() - lastActiveTime) / (60 * 1000);
        if (elapsedMinutes >= timeoutMinutes) {
          lock();
        }
      }
    }, 10000);

    return () => {
      window.removeEventListener("mousemove", handleUserActivity);
      window.removeEventListener("mousedown", handleUserActivity);
      window.removeEventListener("keydown", handleUserActivity);
      window.removeEventListener("touchstart", handleUserActivity);
      window.removeEventListener("scroll", handleUserActivity);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(intervalId);
    };
  }, [pinEnabled, timeoutMinutes, isLocked, lastActiveTime, lock, recordActivity]);

  // 2. Gestion de la saisie automatique du 4e chiffre
  const handleDigitClick = useCallback(
    (digit: string) => {
      if (pinLoading || isShaking) return;
      if (enteredPin.length < 4) {
        setEnteredPin((prev) => prev + digit);
      }
    },
    [enteredPin, pinLoading, isShaking]
  );

  const handleDelete = useCallback(() => {
    if (pinLoading || isShaking) return;
    setEnteredPin((prev) => prev.slice(0, -1));
  }, [pinLoading, isShaking]);

  // Déclenche la vérification dès que 4 chiffres sont saisis
  useEffect(() => {
    if (enteredPin.length === 4) {
      (async () => {
        const res = await verifyPin(enteredPin);
        if (!res.success) {
          setIsShaking(true);
          setTimeout(() => {
            setIsShaking(false);
            setEnteredPin("");
          }, 600);
        } else {
          setEnteredPin("");
        }
      })();
    }
  }, [enteredPin, verifyPin]);

  // 3. Saisie au clavier physique
  useEffect(() => {
    if (!pinEnabled || !isLocked || showPasswordFallback) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigitClick(e.key);
      } else if (e.key === "Backspace") {
        handleDelete();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pinEnabled, isLocked, showPasswordFallback, handleDigitClick, handleDelete]);

  // 4. Déverrouillage biométrique (WebAuthn)
  const handleBiometricUnlock = async () => {
    if (!window.PublicKeyCredential) {
      alert("La biométrie n'est pas supportée sur ce navigateur.");
      return;
    }
    try {
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge,
          timeout: 60000,
          userVerification: "preferred",
        },
      });
      if (credential) {
        unlock();
      }
    } catch {
      // Annulé par l'utilisateur ou non configuré
    }
  };

  // 5. Déverrouillage de secours par mot de passe
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput) return;
    setPasswordLoading(true);
    setPasswordError("");
    const res = await unlockWithPassword(passwordInput);
    setPasswordLoading(false);
    if (res.success) {
      setShowPasswordFallback(false);
      setPasswordInput("");
      setEnteredPin("");
    } else {
      setPasswordError(res.message || "Mot de passe incorrect.");
    }
  };

  if (!pinEnabled || !isLocked) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] bg-zinc-950/95 backdrop-blur-2xl flex flex-col items-center justify-center p-4 text-white"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center space-y-6">
        {/* En-tête */}
        <div className="flex flex-col items-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-950/50">
            <Lock size={26} />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">FinTrack sécurisé</h2>
          <p className="text-xs text-zinc-400">
            {authUser?.username ? `Session de ${authUser.username}` : "Saisis ton code PIN pour déverrouiller"}
          </p>
        </div>

        {!showPasswordFallback ? (
          <>
            {/* Indicateurs des 4 chiffres */}
            <div
              className={`flex items-center justify-center gap-4 py-2 ${
                isShaking ? "animate-shake" : ""
              }`}
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = enteredPin.length > idx;
                return (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full transition-all duration-200 border-2 ${
                      filled
                        ? "bg-emerald-500 border-emerald-400 scale-110 shadow-md shadow-emerald-500/50"
                        : "border-zinc-700 bg-zinc-900"
                    }`}
                  />
                );
              })}
            </div>

            {pinError && !isShaking && (
              <p className="text-xs text-red-400 flex items-center gap-1 font-medium bg-red-950/50 border border-red-900/60 px-3 py-1.5 rounded-lg">
                <AlertCircle size={13} />
                {pinError}
              </p>
            )}

            {/* Pavé numérique */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-[260px] pt-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleDigitClick(num)}
                  disabled={pinLoading}
                  className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 text-xl font-semibold text-zinc-100 hover:bg-zinc-800 active:scale-95 active:bg-zinc-700 transition flex items-center justify-center shadow-sm"
                >
                  {num}
                </button>
              ))}

              {/* Bouton Biométrie ou vide */}
              {biometricsEnabled ? (
                <button
                  type="button"
                  onClick={handleBiometricUnlock}
                  className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900/50 border border-zinc-800/80 text-emerald-400 hover:bg-zinc-800 active:scale-95 transition flex items-center justify-center"
                  aria-label="Déverrouillage biométrique"
                >
                  <Fingerprint size={24} />
                </button>
              ) : (
                <div className="w-16 h-16" />
              )}

              {/* 0 */}
              <button
                type="button"
                onClick={() => handleDigitClick("0")}
                disabled={pinLoading}
                className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 text-xl font-semibold text-zinc-100 hover:bg-zinc-800 active:scale-95 active:bg-zinc-700 transition flex items-center justify-center shadow-sm"
              >
                0
              </button>

              {/* Effacer */}
              <button
                type="button"
                onClick={handleDelete}
                disabled={enteredPin.length === 0}
                className="w-16 h-16 mx-auto rounded-2xl bg-zinc-900/50 border border-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800 active:scale-95 transition flex items-center justify-center disabled:opacity-30"
                aria-label="Effacer un chiffre"
              >
                <Delete size={20} />
              </button>
            </div>

            {/* Lien de secours */}
            <button
              type="button"
              onClick={() => setShowPasswordFallback(true)}
              className="text-xs text-zinc-400 hover:text-emerald-400 transition flex items-center gap-1.5 pt-2"
            >
              <KeyRound size={13} />
              Code oublié ? Déverrouiller par mot de passe
            </button>
          </>
        ) : (
          /* Formulaire de secours par mot de passe */
          <form onSubmit={handlePasswordSubmit} className="w-full space-y-4 pt-2">
            <p className="text-xs text-zinc-400 text-left">
              Saisis le mot de passe de ton compte FinTrack pour lever le verrouillage :
            </p>

            {passwordError && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-900/60 p-2.5 rounded-lg text-left">
                {passwordError}
              </p>
            )}

            <input
              type="password"
              autoFocus
              required
              placeholder="Mot de passe du compte"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordFallback(false);
                  setPasswordInput("");
                  setPasswordError("");
                }}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition"
              >
                Retour au PIN
              </button>
              <button
                type="submit"
                disabled={passwordLoading || !passwordInput}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition disabled:opacity-50"
              >
                {passwordLoading ? "Vérification..." : "Déverrouiller"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
