import { tokenStorage } from './tokenStorage';

/**
 * Normalizes a user from either the login response ({ id, email, role })
 * or GET /auth/me (a User document with roleId populated).
 */
export function normalizeUser(raw = {}) {
  return {
    id: String(raw.id || raw._id || ''),
    email: raw.email || '',
    role: raw.role || raw.roleId?.name || null,
    profileType: raw.profileType || null,
    status: raw.status || null,
    mfaEnabled: Boolean(raw.mfaEnabled),
  };
}

/**
 * Logs in. Resolves to the normalized user.
 * Rejects with the axios error; `errorCode(err) === 'MFA_REQUIRED'` means the
 * caller should ask for the authenticator code and call again with mfaToken.
 */
export async function loginRequest(api, { email, password, mfaToken }) {
  const res = await api.post('/api/v1/auth/login', { email, password, ...(mfaToken ? { mfaToken } : {}) });
  const { accessToken, refreshToken, user } = res.data.data;
  tokenStorage.setTokens({ accessToken, refreshToken });
  return normalizeUser(user);
}

/** Restores a session from the stored refresh token. Resolves to the user or null. */
export async function restoreSession(api) {
  if (!tokenStorage.getRefreshToken()) return null;
  try {
    await api.refreshSession();
    const res = await api.get('/api/v1/auth/me');
    return normalizeUser(res.data.data.user);
  } catch {
    tokenStorage.clear();
    return null;
  }
}

/** Revokes the refresh token server-side (best effort) and clears local tokens. */
export async function logoutRequest(api) {
  const refreshToken = tokenStorage.getRefreshToken();
  tokenStorage.clear();
  if (!refreshToken) return;
  try {
    await api.post('/api/v1/auth/logout', { refreshToken });
  } catch {
    /* already signed out locally */
  }
}
