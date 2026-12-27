import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';

/** Redirects to /login (remembering where the user was going) when signed out. */
export function ProtectedRoute({ children, loginPath = '/login' }) {
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to={loginPath} replace state={{ from: location.pathname + location.search }} />;
  }
  return children;
}

/** Redirects to /forbidden unless the user's role is in allowedRoles. */
export function RoleGuard({ children, allowedRoles, forbiddenPath = '/forbidden' }) {
  const role = useSelector((s) => s.auth.user?.role);
  if (!allowedRoles || !allowedRoles.includes(role)) return <Navigate to={forbiddenPath} replace />;
  return children;
}

/** Renders children only for the given roles (for hiding buttons and nav items). */
export function RoleGate({ roles, children, fallback = null }) {
  const role = useSelector((s) => s.auth.user?.role);
  return roles.includes(role) ? children : fallback;
}
