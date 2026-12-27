import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LoginForm } from '@ulms/shared-ui';
import { ADMIN_PORTAL_ROLES } from '../routes/roles';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const from = location.state?.from || '/dashboard';

  if (isAuthenticated) return <Navigate to={from} replace />;

  return <LoginForm allowedRoles={ADMIN_PORTAL_ROLES} portalLabel="the admin portal" onSuccess={() => navigate(from, { replace: true })} />;
}
