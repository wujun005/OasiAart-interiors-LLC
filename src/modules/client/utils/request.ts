import {
  createHttpClient,
  setTokenGetter,
  type ApiEnvelope,
} from '@/utils/request';
import { getClientLocale } from '@/modules/client/locales';
import { customerPaymentMessage } from './tabby-checkout';
import {
  clearStoredAuthState,
  getClientAuthStorageValue,
} from '@/utils/auth-state';

const http = createHttpClient({
  baseURL: import.meta.env.VITE_CLIENT_API_BASE_URL || '/client-api',
  auth: {
    getToken: () => getClientAuthStorageValue('token'),
    getExpiresAt: () => getClientAuthStorageValue('expiresAt'),
    clearAuth: clearStoredAuthState,
    loginPath: '/login',
  },
});
http.interceptors.request.use((config) => {
  config.headers = config.headers ?? {};
  config.headers.language = getClientLocale();
  console.log('import.meta.env.VITE_CLIENT_API_BASE_URL', import.meta.env.VITE_CLIENT_API_BASE_URL)
  return config;
});

http.interceptors.response.use(undefined, (error: unknown) => {
  if (error instanceof Error) error.message = customerPaymentMessage(error.message);
  return Promise.reject(error);
});

export { http, createHttpClient, setTokenGetter };
export type { ApiEnvelope };
export default http;
