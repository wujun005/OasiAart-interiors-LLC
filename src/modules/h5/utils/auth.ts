import {
  clearStoredAuthState,
  setClientAuthStorageValue,
} from '@/utils/auth-state';

export const openClientLegalPage = (path: '/terms' | '/privacy') => {
  window.location.assign(path);
};

export const saveClientToken = (raw: any, account?: string, extra?: { email?: string; phone?: string }) => {
  const payload = raw?.data ?? raw ?? {};
  const token = payload?.token || payload?.accessToken;
  if (!token) {
    return false;
  }
  clearStoredAuthState();
  setClientAuthStorageValue('token', token);
  if (payload?.tokenType) {
    setClientAuthStorageValue('tokenType', payload.tokenType);
  }
  if (payload?.expiresIn !== undefined && payload?.expiresIn !== null) {
    const expiresAt = Date.now() + Number(payload.expiresIn);
    setClientAuthStorageValue('expiresAt', expiresAt);
  }
  if (payload?.userId !== undefined && payload?.userId !== null) {
    setClientAuthStorageValue('userId', payload.userId);
  }
  if (payload?.username) {
    setClientAuthStorageValue('username', payload.username);
  }
  if (payload?.userType) {
    setClientAuthStorageValue('userType', payload.userType);
  }
  const resolvedAccount = account?.trim() || payload?.username || '';
  if (resolvedAccount) {
    setClientAuthStorageValue('account', resolvedAccount);
  }
  if (extra?.email) {
    setClientAuthStorageValue('email', extra.email);
  }
  if (extra?.phone) {
    setClientAuthStorageValue('phone', extra.phone);
  }
  if (!extra?.email && !extra?.phone && resolvedAccount) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedAccount)) {
      setClientAuthStorageValue('email', resolvedAccount);
    } else if (/^\+?[\d\s()-]+$/.test(resolvedAccount) && resolvedAccount.replace(/\D/g, '').length >= 7) {
      setClientAuthStorageValue('phone', resolvedAccount);
    }
  }
  return true;
};
