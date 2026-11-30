// store/usePinLockStore.js

import { create } from "zustand";
import { axiosInstance } from "@/lib/axios";
import { useAuthStore } from "./useAuthStore";

export const usePinLockStore = create((set, get) => ({
  isLocked: false,
  lastActiveTime: Date.now(),
  pinLoading: false,
  pinError: null,

  lock: () => set({ isLocked: true }),
  unlock: () => set({ isLocked: false, lastActiveTime: Date.now(), pinError: null }),

  recordActivity: () => {
    if (!get().isLocked) {
      set({ lastActiveTime: Date.now() });
    }
  },

  setupPin: async (pin, autoLockTimeout = 5, biometricsEnabled = false) => {
    set({ pinLoading: true, pinError: null });
    try {
      const res = await axiosInstance.post("/auth/pin/setup", {
        pin,
        autoLockTimeout,
        biometricsEnabled,
      });
      // Met à jour l'utilisateur dans le store auth
      const authUser = useAuthStore.getState().authUser;
      if (authUser) {
        useAuthStore.setState({
          authUser: {
            ...authUser,
            pinCodeEnabled: true,
            autoLockTimeout,
            biometricsEnabled,
          },
        });
      }
      set({ pinLoading: false });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || "Erreur lors de la configuration du PIN";
      set({ pinLoading: false, pinError: message });
      return { success: false, message };
    }
  },

  verifyPin: async (pin) => {
    set({ pinLoading: true, pinError: null });
    try {
      const res = await axiosInstance.post("/auth/pin/verify", { pin });
      get().unlock();
      set({ pinLoading: false });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || "Code PIN incorrect";
      set({ pinLoading: false, pinError: message });
      return { success: false, message };
    }
  },

  disablePin: async ({ password, pin } = {}) => {
    set({ pinLoading: true, pinError: null });
    try {
      const res = await axiosInstance.post("/auth/pin/disable", { password, pin });
      const authUser = useAuthStore.getState().authUser;
      if (authUser) {
        useAuthStore.setState({
          authUser: {
            ...authUser,
            pinCodeEnabled: false,
            biometricsEnabled: false,
          },
        });
      }
      get().unlock();
      set({ pinLoading: false });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || "Impossible de désactiver le code PIN";
      set({ pinLoading: false, pinError: message });
      return { success: false, message };
    }
  },

  updatePinSettings: async ({ autoLockTimeout, biometricsEnabled }) => {
    set({ pinLoading: true, pinError: null });
    try {
      const res = await axiosInstance.put("/auth/pin/settings", {
        autoLockTimeout,
        biometricsEnabled,
      });
      const authUser = useAuthStore.getState().authUser;
      if (authUser) {
        useAuthStore.setState({
          authUser: {
            ...authUser,
            autoLockTimeout: autoLockTimeout !== undefined ? autoLockTimeout : authUser.autoLockTimeout,
            biometricsEnabled: biometricsEnabled !== undefined ? biometricsEnabled : authUser.biometricsEnabled,
          },
        });
      }
      set({ pinLoading: false });
      return { success: true, message: res.data.message };
    } catch (error) {
      const message = error.response?.data?.message || "Erreur de mise à jour des paramètres";
      set({ pinLoading: false, pinError: message });
      return { success: false, message };
    }
  },

  unlockWithPassword: async (password) => {
    set({ pinLoading: true, pinError: null });
    try {
      await axiosInstance.post("/auth/pin/unlock-password", { password });
      get().unlock();
      set({ pinLoading: false });
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || "Mot de passe incorrect";
      set({ pinLoading: false, pinError: message });
      return { success: false, message };
    }
  },
}));
