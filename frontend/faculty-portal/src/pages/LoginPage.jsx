import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LoginForm } from '@ulms/shared-ui';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useSelector((s) => s.auth.isAuthenticated);
  const from = location.state?.from || '/dashboard';
  if (isAuthenticated) return <Navigate to={from} replace />;
  return <LoginForm allowedRoles={['FACULTY']} portalLabel="the faculty portal" onSuccess={() => navigate(from, { replace: true })} />;
}
