import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { logout as logoutAction } from './authSlice';
import { logoutRequest } from './session';

/** Current auth state plus a `logout()` that revokes the session and clears cached data. */
export function useAuth() {
  const api = useApi();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const auth = useSelector((s) => s.auth);

  const logout = useCallback(async () => {
    await logoutRequest(api);
    queryClient.clear();
    dispatch(logoutAction());
  }, [api, dispatch, queryClient]);

  return { ...auth, role: auth.user?.role || null, logout };
}
