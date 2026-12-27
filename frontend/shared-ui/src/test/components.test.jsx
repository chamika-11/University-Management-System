import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authReducer } from '../auth/authSlice';
import { ApiProvider } from '../api/ApiProvider';
import { ProtectedRoute, RoleGuard } from '../routes/guards';
import { LoginForm } from '../auth/LoginForm';
import { tokenStorage } from '../auth/tokenStorage';

const makeStore = (auth) =>
  configureStore({ reducer: { auth: authReducer }, preloadedState: auth ? { auth: { status: 'ready', ...auth } } : undefined });

function renderAt(path, ui, store) {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>login page</div>} />
          <Route path="/forbidden" element={<div>forbidden page</div>} />
          <Route path="/secret" element={ui} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('route guards', () => {
  it('ProtectedRoute sends signed-out users to /login', () => {
    renderAt('/secret', <ProtectedRoute><div>secret</div></ProtectedRoute>, makeStore({ user: null, isAuthenticated: false }));
    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('RoleGuard sends the wrong role to /forbidden', () => {
    const store = makeStore({ user: { id: '1', role: 'STUDENT' }, isAuthenticated: true });
    renderAt('/secret', <ProtectedRoute><RoleGuard allowedRoles={['ADMIN']}><div>secret</div></RoleGuard></ProtectedRoute>, store);
    expect(screen.getByText('forbidden page')).toBeInTheDocument();
  });

  it('RoleGuard renders children for an allowed role', () => {
    const store = makeStore({ user: { id: '1', role: 'ADMIN' }, isAuthenticated: true });
    renderAt('/secret', <ProtectedRoute><RoleGuard allowedRoles={['ADMIN']}><div>secret</div></RoleGuard></ProtectedRoute>, store);
    expect(screen.getByText('secret')).toBeInTheDocument();
  });
});

/** Minimal API stub for LoginForm: post() is driven by the test. */
function stubApi(post) {
  return { post: vi.fn(post), get: vi.fn(), refreshSession: vi.fn() };
}
const apiError = (status, code) => Object.assign(new Error(code), { response: { status, data: { code, message: code } } });

function renderLogin(api, props = {}) {
  const store = makeStore();
  const onSuccess = vi.fn();
  render(
    <Provider store={store}>
      <ApiProvider client={api}>
        <LoginForm allowedRoles={['ADMIN']} onSuccess={onSuccess} {...props} />
      </ApiProvider>
    </Provider>,
  );
  const fill = () => {
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.edu' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  };
  return { store, onSuccess, fill };
}

const okLogin = (role) => ({ data: { data: { accessToken: 'A', refreshToken: 'R', user: { id: 'u1', email: 'a@b.edu', role } } } });

describe('LoginForm', () => {
  it('signs in and stores tokens', async () => {
    const api = stubApi(async () => okLogin('ADMIN'));
    const { store, onSuccess, fill } = renderLogin(api);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(store.getState().auth.user).toMatchObject({ id: 'u1', role: 'ADMIN' });
    expect(tokenStorage.getRefreshToken()).toBe('R');
  });

  it('asks for the MFA code on MFA_REQUIRED and resubmits with it', async () => {
    const api = stubApi(async (url, body) => {
      if (url !== '/api/v1/auth/login') return {};
      if (!body.mfaToken) throw apiError(401, 'MFA_REQUIRED');
      return okLogin('ADMIN');
    });
    const { onSuccess, fill } = renderLogin(api);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    const code = await screen.findByLabelText('Authenticator code');
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and sign in' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(api.post).toHaveBeenLastCalledWith('/api/v1/auth/login', { email: 'a@b.edu', password: 'secret123', mfaToken: '123456' });
  });

  it('rejects accounts whose role is not allowed in this portal', async () => {
    const api = stubApi(async (url) => (url === '/api/v1/auth/login' ? okLogin('STUDENT') : { data: {} }));
    const { store, onSuccess, fill } = renderLogin(api, { portalLabel: 'the admin portal' });
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('can’t sign in to the admin portal');
    expect(onSuccess).not.toHaveBeenCalled();
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(api.post).toHaveBeenCalledWith('/api/v1/auth/logout', { refreshToken: 'R' });
    expect(tokenStorage.getRefreshToken()).toBeNull();
  });

  it('shows the server message for bad credentials', async () => {
    const api = stubApi(async () => {
      throw apiError(401, 'INVALID_CREDENTIALS');
    });
    const { fill } = renderLogin(api);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('INVALID_CREDENTIALS');
  });
});
