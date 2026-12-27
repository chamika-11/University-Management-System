import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { authApi, profileApi } from '../api/clients';
import { useAuth } from '../auth/useAuth';
import { Button } from './ui/Button';
import { Card, ErrorState, PageHeader, Spinner, StatusBadge } from './ui/basics';
import { Tabs, useToast } from './ui/overlays';
import { FormField, Input, Textarea } from './forms/fields';
import { parseError } from '../utils/errorParser';
import { formatDate } from '../utils/formatters';

/** Fields each role may edit on its own profile (mirrors the user-service whitelist). */
const EDITABLE = {
  STUDENT: ['phone', 'photo'],
  FACULTY: ['phone', 'photo', 'bio', 'office', 'officeHours'],
};
const LABELS = { phone: 'Phone', photo: 'Photo URL', bio: 'Bio', office: 'Office', officeHours: 'Office hours' };
const READ_ONLY = {
  STUDENT: [['studentId', 'Student ID'], ['enrollmentStatus', 'Status'], ['enrollmentYear', 'Enrollment year'], ['cgpa', 'CGPA']],
  FACULTY: [['employeeId', 'Employee ID'], ['designation', 'Designation'], ['employmentType', 'Employment'], ['status', 'Status']],
};

function ProfileTab() {
  const api = useApi();
  const toast = useToast();
  const qc = useQueryClient();
  const { role } = useAuth();
  const client = profileApi(api);
  const q = useQuery({ queryKey: ['profile', 'me'], queryFn: client.me });
  const profile = q.data?.profile;
  const fields = EDITABLE[role] || ['phone', 'photo'];
  const [form, setForm] = useState({});
  useEffect(() => {
    if (profile) setForm(Object.fromEntries(fields.map((f) => [f, profile[f] ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const save = useMutation({
    mutationFn: () => client.updateMe(Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '' && v != null))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); toast.success('Profile updated'); },
    onError: (e) => toast.error(parseError(e)),
  });

  if (q.isPending) return <Spinner label="Loading profile" />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;
  if (!profile) return <p className="text-sm text-[var(--text-muted)]">No profile found for this account.</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="flex items-start gap-4">
        {profile.photo ? (
          <img src={profile.photo} alt="" className="h-20 w-20 rounded-2xl object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--brand)] text-2xl font-bold text-white">{(profile.firstName || '?')[0]}</div>
        )}
        <div>
          <div className="text-xl font-semibold text-[var(--brand-strong)]">{profile.firstName} {profile.lastName}</div>
          <dl className="mt-3 grid gap-2 text-sm">
            {(READ_ONLY[role] || []).filter(([k]) => profile[k] != null && profile[k] !== '').map(([k, label]) => (
              <div key={k} className="flex gap-2"><dt className="text-[var(--text-muted)]">{label}:</dt><dd className="font-semibold">{k === 'enrollmentStatus' ? <StatusBadge status={profile[k]} /> : String(profile[k])}</dd></div>
            ))}
            {profile.dateOfBirth && <div className="flex gap-2"><dt className="text-[var(--text-muted)]">Date of birth:</dt><dd>{formatDate(profile.dateOfBirth)}</dd></div>}
          </dl>
        </div>
      </div>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {fields.map((f) => (
          <FormField key={f} label={LABELS[f]} hint={f === 'phone' ? 'Digits, spaces, + - ( )' : undefined}>
            {f === 'bio' ? <Textarea value={form[f] || ''} onChange={(e) => setForm({ ...form, [f]: e.target.value })} /> : <Input value={form[f] || ''} onChange={(e) => setForm({ ...form, [f]: e.target.value })} type={f === 'photo' ? 'url' : 'text'} />}
          </FormField>
        ))}
        <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save changes</Button></div>
      </form>
    </div>
  );
}

function PasswordTab() {
  const api = useApi();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const mismatch = form.confirm && form.confirm !== form.newPassword;
  const tooShort = form.newPassword && form.newPassword.length < 8;
  const save = useMutation({
    mutationFn: () => authApi(api).changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
    onSuccess: () => { setForm({ currentPassword: '', newPassword: '', confirm: '' }); toast.success('Password changed'); },
    onError: (e) => toast.error(parseError(e)),
  });
  return (
    <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <FormField label="Current password"><Input type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} /></FormField>
      <FormField label="New password" error={tooShort ? 'At least 8 characters' : null}><Input type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} /></FormField>
      <FormField label="Confirm new password" error={mismatch ? 'Passwords do not match' : null}><Input type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></FormField>
      <Button type="submit" disabled={!form.currentPassword || !form.newPassword || mismatch || tooShort} loading={save.isPending}>Change password</Button>
    </form>
  );
}

function SecurityTab() {
  const api = useApi();
  const toast = useToast();
  const qc = useQueryClient();
  const client = authApi(api);
  const me = useQuery({ queryKey: ['auth', 'me'], queryFn: client.me });
  const enabled = !!me.data?.user?.mfaEnabled;
  const [setup, setSetup] = useState(null); // { secret, qrCode }
  const [code, setCode] = useState('');
  const done = (msg) => { setSetup(null); setCode(''); qc.invalidateQueries({ queryKey: ['auth', 'me'] }); toast.success(msg); };
  const start = useMutation({ mutationFn: client.mfaSetup, onSuccess: setSetup, onError: (e) => toast.error(parseError(e)) });
  const enable = useMutation({ mutationFn: () => client.mfaEnable(code), onSuccess: () => done('Two-factor authentication is on'), onError: (e) => toast.error(parseError(e)) });
  const disable = useMutation({ mutationFn: () => client.mfaDisable(code), onSuccess: () => done('Two-factor authentication is off'), onError: (e) => toast.error(parseError(e)) });
  const validCode = /^\d{6}$/.test(code);

  if (me.isPending) return <Spinner />;
  return (
    <div className="max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <span className="font-semibold">Two-factor authentication</span>
        <StatusBadge status={enabled ? 'ACTIVE' : 'INACTIVE'} />
      </div>
      <p className="text-sm text-[var(--text-muted)]">With two-factor on, signing in also asks for a 6-digit code from an authenticator app such as Google Authenticator or 1Password.</p>
      {!enabled && !setup && <Button loading={start.isPending} onClick={() => start.mutate()}>Set up two-factor</Button>}
      {!enabled && setup && (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-white p-4">
          <p className="text-sm">1. Scan this QR code with your authenticator app.</p>
          <img src={setup.qrCode} alt="Authenticator QR code" className="h-44 w-44" />
          <p className="text-xs text-[var(--text-muted)]">Or enter this key manually: <code className="break-all font-mono">{setup.secret}</code></p>
          <FormField label="2. Enter the 6-digit code it shows"><Input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.trim())} /></FormField>
          <Button disabled={!validCode} loading={enable.isPending} onClick={() => enable.mutate()}>Turn on</Button>
        </div>
      )}
      {enabled && (
        <div className="grid items-end gap-3 sm:grid-cols-[200px_auto]">
          <FormField label="Current code to turn off"><Input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.trim())} /></FormField>
          <div><Button variant="danger" disabled={!validCode} loading={disable.isPending} onClick={() => disable.mutate()}>Turn off</Button></div>
        </div>
      )}
    </div>
  );
}

/** Profile, password and two-factor settings for the signed-in user. */
export function AccountSettings() {
  const [tab, setTab] = useState('profile');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="My profile" description="Your details, password and sign-in security." />
      <Tabs tabs={[{ key: 'profile', label: 'Profile' }, { key: 'password', label: 'Password' }, { key: 'security', label: 'Two-factor' }]} value={tab} onChange={setTab} />
      <Card className="p-6">
        {tab === 'profile' && <ProfileTab />}
        {tab === 'password' && <PasswordTab />}
        {tab === 'security' && <SecurityTab />}
      </Card>
    </div>
  );
}
