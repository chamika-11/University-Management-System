import axios from 'axios';
import { tokenStorage } from '../auth/tokenStorage';

const AUTH_PATHS = ['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout'];
const isAuthPath = (url = '') => AUTH_PATHS.some((p) => url.includes(p));

/**
 * Creates the axios client a portal uses for every gateway call.
 *
 * - Sends `Authorization: Bearer <access token>` from tokenStorage.
 * - On a 401 it refreshes the tokens once (single-flight: concurrent 401s share
 *   one refresh call) and retries the request once.
 * - If the refresh fails it clears the tokens and calls `onAuthFailure`.
 *
 * @param {{ baseURL?: string, onAuthFailure?: () => void, httpAdapter?: Function }} options
 */
export function createApiClient({ baseURL = 'http://localhost:8000', onAuthFailure, httpAdapter } = {}) {
  const api = axios.create({ baseURL, adapter: httpAdapter });
  // Refresh calls go through a bare instance so they never hit our own interceptors.
  const raw = axios.create({ baseURL, adapter: httpAdapter });

  let refreshPromise = null;

  /** Exchanges the stored refresh token for a new pair. Shared by concurrent callers. */
  const refreshSession = () => {
    if (refreshPromise) return refreshPromise;
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) return Promise.reject(new Error('NO_REFRESH_TOKEN'));

    refreshPromise = raw
      .post('/api/v1/auth/refresh', { refreshToken })
      .then((res) => {
        const tokens = res.data?.data || {};
        tokenStorage.setTokens(tokens);
        return tokens.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
    return refreshPromise;
  };

  api.interceptors.request.use((config) => {
    const token = tokenStorage.getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  api.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      const status = error.response?.status;

      if (status !== 401 || !original || original._retry || isAuthPath(original.url)) {
        throw error;
      }
      if (!tokenStorage.getRefreshToken()) {
        tokenStorage.clear();
        onAuthFailure?.();
        throw error;
      }

      original._retry = true;
      try {
        const accessToken = await refreshSession();
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        tokenStorage.clear();
        onAuthFailure?.();
        throw error;
      }
    },
  );

  api.refreshSession = refreshSession;
  return api;
}

/** Unwraps the `{ success, data }` envelope. */
export const unwrap = (res) => res.data?.data;

/** Unwraps a paginated list into `{ items, pagination }`. */
export const unwrapList = (res) => ({
  items: res.data?.data || [],
  pagination: res.data?.pagination || null,
});
