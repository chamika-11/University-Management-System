import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useDispatch } from 'react-redux';
import { useApi } from '../api/ApiProvider';
import { loginRequest, logoutRequest } from './session';
import { setCredentials } from './authSlice';
import { errorCode, parseError } from '../utils/errorParser';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/forms/fields';

const credentialsSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  mfaToken: z.string().optional(),
});

/**
 * Real login form. Handles the MFA step: when the backend answers MFA_REQUIRED,
 * the form asks for the 6-digit authenticator code and submits again.
 *
 * allowedRoles: roles this portal accepts. Accounts with another role are
 * signed straight out again with an explanatory message.
 */
export function LoginForm({ allowedRoles, portalLabel = 'this portal', onSuccess }) {
  const api = useApi();
  const dispatch = useDispatch();
  const [needsMfa, setNeedsMfa] = useState(false);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(credentialsSchema), defaultValues: { email: '', password: '', mfaToken: '' } });

  const onSubmit = async (values) => {
    setFormError(null);
    if (needsMfa && !/^\d{6}$/.test(values.mfaToken || '')) {
      setError('mfaToken', { message: 'Enter the 6-digit code from your authenticator app' });
      return;
    }
    try {
      const user = await loginRequest(api, { email: values.email, password: values.password, mfaToken: needsMfa ? values.mfaToken : undefined });
      if (allowedRoles && !allowedRoles.includes(user.role)) {
        await logoutRequest(api);
        setFormError(`This account (${user.role}) can’t sign in to ${portalLabel}.`);
        return;
      }
      dispatch(setCredentials({ user }));
      onSuccess?.(user);
    } catch (err) {
      const code = errorCode(err);
      if (code === 'MFA_REQUIRED') {
        setNeedsMfa(true);
        return;
      }
      if (code === 'INVALID_MFA') {
        setError('mfaToken', { message: 'That code is not valid. Try the current one.' });
        return;
      }
      setFormError(parseError(err, 'Sign in failed'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {formError}
        </div>
      )}

      <FormField label="Email" error={errors.email}>
        <Input type="email" autoComplete="username" readOnly={needsMfa} {...register('email')} />
      </FormField>
      <FormField label="Password" error={errors.password}>
        <Input type="password" autoComplete="current-password" readOnly={needsMfa} {...register('password')} />
      </FormField>

      {needsMfa && (
        <FormField label="Authenticator code" error={errors.mfaToken} hint="Two-factor authentication is on for this account.">
          <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus placeholder="123456" {...register('mfaToken')} />
        </FormField>
      )}

      <Button type="submit" className="w-full" loading={isSubmitting}>
        {needsMfa ? 'Verify and sign in' : 'Sign in'}
      </Button>

      {needsMfa && (
        <button type="button" className="w-full text-center text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]" onClick={() => setNeedsMfa(false)}>
          Use a different account
        </button>
      )}
    </form>
  );
}
