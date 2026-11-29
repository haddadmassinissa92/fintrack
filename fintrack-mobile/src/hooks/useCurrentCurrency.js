import { useAuth } from '../store/auth';
import { useAccountStore } from '../store/account';

export function useCurrentCurrency() {
  const accountCurrency = useAccountStore((state) => state.activeAccount?.currency);
  const personalCurrency = useAuth((state) => state.user?.currency);
  return accountCurrency || personalCurrency || 'DZD';
}
