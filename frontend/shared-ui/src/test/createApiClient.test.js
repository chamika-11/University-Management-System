import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../api/createApiClient';
import { tokenStorage } from '../auth/tokenStorage';

/**
 * A fake axios adapter. `handler(config)` returns { status, data }; non-2xx
 * statuses reject the way axios does.
 */
function fakeAdapter(handler) {
  const calls = [];
  const adapter = async (config) => {
    calls.push({ url: config.url, auth: config.headers?.Authorization, data: config.data });
    const { status, data } = await handler(config, calls);
    const response = { status, data, headers: {}, config, statusText: String(status) };
    if (status >= 200 && status < 300) return response;
    const err = new Error(`Request failed with status code ${status}`);
    err.config = config;
    err.response = response;
    err.isAxiosError = true;
    throw err;
  };
  return { adapter, calls };
}

describe('createApiClient', () => {
  it('sends the access token as a bearer header', async () => {
    tokenStorage.setTokens({ accessToken: 'A1', refreshToken: 'R1' });
    const { adapter, calls } = fakeAdapter(() => ({ status: 200, data: { success: true } }));
    const api = createApiClient({ httpAdapter: adapter });
    await api.get('/api/v1/things');
    expect(calls[0].auth).toBe('Bearer A1');
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    tokenStorage.setTokens({ accessToken: 'OLD', refreshToken: 'R1' });
    const { adapter, calls } = fakeAdapter((config) => {
      if (config.url === '/api/v1/auth/refresh') return { status: 200, data: { data: { accessToken: 'NEW', refreshToken: 'R2' } } };
      return config.headers.Authorization === 'Bearer NEW' ? { status: 200, data: { ok: true } } : { status: 401, data: { code: 'TOKEN_EXPIRED' } };
    });
    const api = createApiClient({ httpAdapter: adapter });

    const res = await api.get('/api/v1/things');

    expect(res.data).toEqual({ ok: true });
    expect(calls.map((c) => c.url)).toEqual(['/api/v1/things', '/api/v1/auth/refresh', '/api/v1/things']);
    expect(JSON.parse(calls[1].data)).toEqual({ refreshToken: 'R1' });
    expect(tokenStorage.getAccessToken()).toBe('NEW');
    expect(tokenStorage.getRefreshToken()).toBe('R2');
  });

  it('shares a single refresh between concurrent 401s (single-flight)', async () => {
    tokenStorage.setTokens({ accessToken: 'OLD', refreshToken: 'R1' });
    let release;
    const gate = new Promise((r) => { release = r; });
    const { adapter, calls } = fakeAdapter(async (config) => {
      if (config.url === '/api/v1/auth/refresh') {
        await gate;
        return { status: 200, data: { data: { accessToken: 'NEW', refreshToken: 'R2' } } };
      }
      return config.headers.Authorization === 'Bearer NEW' ? { status: 200, data: config.url } : { status: 401, data: {} };
    });
    const api = createApiClient({ httpAdapter: adapter });

    const pending = Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    await new Promise((r) => setTimeout(r, 10));
    release();
    const results = await pending;

    expect(results.map((r) => r.data)).toEqual(['/a', '/b', '/c']);
    expect(calls.filter((c) => c.url === '/api/v1/auth/refresh')).toHaveLength(1);
  });

  it('logs out when the refresh fails, and does not loop', async () => {
    tokenStorage.setTokens({ accessToken: 'OLD', refreshToken: 'BAD' });
    const onAuthFailure = vi.fn();
    const { adapter, calls } = fakeAdapter(() => ({ status: 401, data: { code: 'INVALID_TOKEN' } }));
    const api = createApiClient({ httpAdapter: adapter, onAuthFailure });

    await expect(api.get('/api/v1/things')).rejects.toMatchObject({ response: { status: 401 } });

    expect(onAuthFailure).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2); // original + one refresh, no retry
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect(tokenStorage.getAccessToken()).toBeNull();
  });

  it('logs out without calling refresh when there is no refresh token', async () => {
    const onAuthFailure = vi.fn();
    const { adapter, calls } = fakeAdapter(() => ({ status: 401, data: {} }));
    const api = createApiClient({ httpAdapter: adapter, onAuthFailure });

    await expect(api.get('/x')).rejects.toBeTruthy();
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
  });

  it('does not try to refresh when the login call itself returns 401', async () => {
    tokenStorage.setTokens({ refreshToken: 'R1' });
    const onAuthFailure = vi.fn();
    const { adapter, calls } = fakeAdapter(() => ({ status: 401, data: { code: 'INVALID_CREDENTIALS' } }));
    const api = createApiClient({ httpAdapter: adapter, onAuthFailure });

    await expect(api.post('/api/v1/auth/login', {})).rejects.toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(onAuthFailure).not.toHaveBeenCalled();
  });
});
