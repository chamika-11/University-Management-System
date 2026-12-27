import { createApiClient, logout } from '@ulms/shared-ui';
import { store } from '../app/store';

/** The admin portal's gateway client: bearer token, silent refresh, logout on refresh failure. */
export const axiosInstance = createApiClient({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8000',
  onAuthFailure: () => store.dispatch(logout()),
});

export const api = axiosInstance;
