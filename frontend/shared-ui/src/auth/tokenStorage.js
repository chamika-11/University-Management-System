/**
 * Token storage.
 *
 * - The access token lives in memory only, so XSS can't read it from storage.
 * - The refresh token lives in sessionStorage. It survives a page reload but is
 *   cleared when the tab closes. Each portal runs on its own origin (port), so
 *   portals never share sessions.
 */
const REFRESH_KEY = 'ulms.refreshToken';

let accessToken = null;

const session = () => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null; // storage disabled (privacy mode)
  }
};

export const tokenStorage = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => session()?.getItem(REFRESH_KEY) || null,
  setTokens({ accessToken: nextAccess, refreshToken: nextRefresh }) {
    accessToken = nextAccess || null;
    if (nextRefresh) session()?.setItem(REFRESH_KEY, nextRefresh);
  },
  clear() {
    accessToken = null;
    session()?.removeItem(REFRESH_KEY);
  },
};
