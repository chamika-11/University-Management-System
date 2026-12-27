import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useApi } from '../api/ApiProvider';
import { restoreSession } from './session';
import { sessionChecked, setCredentials } from './authSlice';
import { FullPageSpinner } from '../components/ui/basics';

/**
 * On first load, tries to restore the session from the stored refresh token
 * (refresh, then GET /auth/me). Children render once that check is done.
 *
 * If `allowedRoles` is given, a restored session for another role is ignored.
 */
export function AuthBootstrap({ children, allowedRoles }) {
  const api = useApi();
  const dispatch = useDispatch();
  const status = useSelector((s) => s.auth.status);

  useEffect(() => {
    let cancelled = false;
    // refreshSession is single-flight, so StrictMode's double effect is safe.
    restoreSession(api).then((user) => {
      if (cancelled) return;
      if (user && (!allowedRoles || allowedRoles.includes(user.role))) {
        dispatch(setCredentials({ user }));
      } else {
        dispatch(sessionChecked());
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, dispatch]);

  if (status === 'initializing') return <FullPageSpinner label="Restoring your session" />;
  return children;
}
