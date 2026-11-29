import { create } from 'zustand';
import { fetchActiveAccount } from '../api/endpoints';
import { setAccountAccessDeniedHandler, setAccountOwnerId } from '../api/client';

export const useAccountStore = create((set) => ({
  activeAccount: null,
  switching: false,

  switchAccount: async (ownerId) => {
    const previous = useAccountStore.getState().activeAccount;
    set({ switching: true });
    setAccountOwnerId(ownerId);
    try {
      const activeAccount = await fetchActiveAccount();
      set({ activeAccount, switching: false });
      return activeAccount;
    } catch (error) {
      if (error?.response?.status === 401) {
        setAccountOwnerId(null);
        set({ activeAccount: null, switching: false });
      } else {
        setAccountOwnerId(previous?.ownerId);
        set({ switching: false });
      }
      throw error;
    }
  },

  usePersonalAccount: () => {
    setAccountOwnerId(null);
    set({ activeAccount: null });
  },

  clearActiveAccount: () => {
    setAccountOwnerId(null);
    set({ activeAccount: null, switching: false });
  },
}));

setAccountAccessDeniedHandler(() => {
  useAccountStore.getState().clearActiveAccount();
});
