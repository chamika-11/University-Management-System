import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button, Card, ConfirmDialog, ErrorState, PageHeader, Pagination, Select, Spinner, StatusBadge, Table, Tabs, formatDate, formatDateTime, useAuth,
} from '@ulms/shared-ui';
import { academics, users } from '../api/admin';
import { useAction } from '../hooks/useAction';

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-1 text-sm text-[var(--text)]">{children || '-'}</dd>
    </div>
  );
}

function LoginHistory({ userId }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['users', userId, 'login-history', page], queryFn: () => users.loginHistory(userId, { page, limit: 15 }) });
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  return (
    <>
      <Table
        loading={q.isPending}
        rowKey="_id"
        columns={[
          { key: 'createdAt', label: 'When', render: (r) => formatDateTime(r.createdAt) },
          { key: 'success', label: 'Result', render: (r) => <StatusBadge status={r.success ? 'SUCCESS' : 'FAILED'} /> },
          { key: 'failReason', label: 'Reason', render: (r) => r.failReason?.replace(/_/g, ' ') || '-' },
          { key: 'ipAddress', label: 'IP' },
          { key: 'userAgent', label: 'Device', render: (r) => <span className="line-clamp-2 max-w-xs text-xs">{r.userAgent || '-'}</span> },
        ]}
        rows={q.data?.items || []}
        emptyMessage="No sign-in attempts recorded."
      />
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </>
  );
}

function Enrollments({ userId }) {
  const q = useQuery({ queryKey: ['enrollments', 'student', userId], queryFn: () => academics.studentEnrollments(userId) });
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  return (
    <Table
      loading={q.isPending}
      rowKey="_id"
      columns={[
        { key: 'course', label: 'Course', render: (e) => (e.sectionId?.courseId ? `${e.sectionId.courseId.code} · ${e.sectionId.courseId.title}` : '-') },
        { key: 'section', label: 'Section', render: (e) => (e.sectionId?._id ? <Link className="font-semibold text-[var(--brand)]" to={`/semesters/sections/${e.sectionId._id}`}>{e.sectionId.sectionCode}</Link> : '-') },
        { key: 'semester', label: 'Semester', render: (e) => e.semesterId?.name || '-' },
        { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
        { key: 'enrolledAt', label: 'Enrolled', render: (e) => formatDate(e.enrolledAt || e.createdAt) },
      ]}
      rows={q.data?.enrollments || []}
      emptyMessage="No enrollments."
    />
  );
}

export default function UserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role, user: me } = useAuth();
  const [tab, setTab] = useState('history');
  const [confirm, setConfirm] = useState(null); // 'delete' | 'lock'

  const q = useQuery({ queryKey: ['users', id], queryFn: () => users.get(id) });
  const user = q.data?.user;
  const keys = [['users']];

  const setStatus = useAction((status) => users.update(id, { status }), { invalidate: keys, success: 'Status updated' });
  const lock = useAction(() => users.lock(id), { invalidate: keys, success: (d) => d?.message || 'Account locked', onSuccess: () => setConfirm(null) });
  const unlock = useAction(() => users.unlock(id), { invalidate: keys, success: 'Account unlocked' });
  const remove = useAction(() => users.remove(id), { invalidate: keys, success: 'User deleted', onSuccess: () => navigate('/users', { replace: true }) });

  if (q.isPending) return <Spinner label="Loading user" />;
  if (q.isError) return <ErrorState message={q.error.response?.status === 404 ? 'This user does not exist.' : q.error.message} />;

  const isSelf = String(me?.id) === String(user._id);
  const tabs = [{ key: 'history', label: 'Sign-in history' }, ...(user.profileType === 'STUDENT' ? [{ key: 'enrollments', label: 'Enrollments' }] : [])];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link to="/users">← Users</Link>}
        title={user.email}
        description={`${user.profileType} account · created ${formatDate(user.createdAt)}`}
        actions={
          !isSelf && (
            <>
              {user.isLocked ? (
                <Button variant="secondary" loading={unlock.isPending} onClick={() => unlock.mutate()}>Unlock</Button>
              ) : (
                <Button variant="secondary" onClick={() => setConfirm('lock')}>Lock account</Button>
              )}
              {role === 'SUPER_ADMIN' && <Button variant="danger" onClick={() => setConfirm('delete')}>Delete</Button>}
            </>
          )
        }
      />

      <Card className="p-6">
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Role">{user.roleId?.name}</Field>
          <Field label="Status">{user.isLocked ? <StatusBadge status="LOCKED" /> : <StatusBadge status={user.status} />}</Field>
          <Field label="Email verified">{user.isEmailVerified ? 'Yes' : 'No'}</Field>
          <Field label="Two-factor">{user.mfaEnabled ? 'Enabled' : 'Off'}</Field>
          <Field label="Last sign-in">{formatDateTime(user.lastLogin)}</Field>
          <Field label="Failed attempts">{String(user.loginAttempts ?? 0)}</Field>
          <Field label="User id"><span className="font-mono text-xs">{user._id}</span></Field>
          {!isSelf && (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Change status</dt>
              <dd className="mt-1">
                <Select
                  aria-label="Change status"
                  value={user.status}
                  disabled={setStatus.isPending}
                  onChange={(e) => setStatus.mutate(e.target.value)}
                  options={['ACTIVE', 'INACTIVE', 'SUSPENDED']}
                />
              </dd>
            </div>
          )}
        </dl>
      </Card>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <Card className="p-6">{tab === 'history' ? <LoginHistory userId={id} /> : <Enrollments userId={id} />}</Card>

      <ConfirmDialog
        open={confirm === 'lock'}
        title="Lock this account?"
        message="The user is signed out of new sessions until the lock expires or an admin unlocks it."
        confirmLabel="Lock"
        loading={lock.isPending}
        onConfirm={() => lock.mutate()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Delete this user?"
        message={`${user.email} and their profile will be removed. This cannot be undone.`}
        confirmLabel="Delete user"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
