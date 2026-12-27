import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Button, Card, FormField, Input, Modal, PageHeader, Pagination, Select, StatusBadge, Table, formatDate, useAuth, useDebounce, usePagination, ErrorState,
} from '@ulms/shared-ui';
import { users } from '../api/admin';
import { useAction } from '../hooks/useAction';

const TYPES = ['STUDENT', 'FACULTY', 'STAFF', 'ADMIN'];
const STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION'];

const createSchema = z.object({
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
  profileType: z.enum(['STUDENT', 'FACULTY', 'STAFF', 'ADMIN']),
});

function CreateUserModal({ open, onClose, canCreateAdmin }) {
  const navigate = useNavigate();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: { profileType: 'STUDENT' },
  });
  const create = useAction(users.create, {
    invalidate: [['users']],
    success: 'User created',
    onSuccess: (data) => {
      reset();
      onClose();
      if (data?.user?.id) navigate(`/users/${data.user.id}`);
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create user"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-user" loading={create.isPending}>Create</Button>
        </>
      }
    >
      <form id="create-user" onSubmit={handleSubmit((v) => create.mutate(v))} className="grid gap-4 sm:grid-cols-2">
        <FormField label="First name" error={errors.firstName} required><Input {...register('firstName')} /></FormField>
        <FormField label="Last name" error={errors.lastName} required><Input {...register('lastName')} /></FormField>
        <FormField label="Email" error={errors.email} required className="sm:col-span-2"><Input type="email" {...register('email')} /></FormField>
        <FormField label="Temporary password" error={errors.password} required hint="Share it securely; the user can change it after signing in.">
          <Input type="text" autoComplete="new-password" {...register('password')} />
        </FormField>
        <FormField label="Account type" error={errors.profileType} required>
          <Select {...register('profileType')} options={TYPES.filter((t) => t !== 'ADMIN' || canCreateAdmin)} />
        </FormField>
      </form>
    </Modal>
  );
}

export default function UsersListPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [creating, setCreating] = useState(false);
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 350);
  const { params, setPage, filters, setFilters } = usePagination({ limit: 20, initialFilters: { profileType: '', status: '' } });
  const query = useQuery({
    queryKey: ['users', 'list', { ...params, search }],
    queryFn: () => users.list({ ...params, search: search || undefined }),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Users"
        description="Every account on the platform. Create staff, faculty and students, and manage access."
        actions={<Button onClick={() => setCreating(true)}>New user</Button>}
      />
      <Card className="p-6">
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px_200px]">
          <Input placeholder="Search by email…" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} aria-label="Search by email" />
          <Select aria-label="Account type" value={filters.profileType} onChange={(e) => setFilters((f) => ({ ...f, profileType: e.target.value }))} options={TYPES} placeholder="All types" />
          <Select aria-label="Status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} options={STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))} placeholder="All statuses" />
        </div>
        {query.isError ? (
          <ErrorState message={query.error.message} onRetry={query.refetch} />
        ) : (
          <>
            <Table
              loading={query.isPending}
              rowKey="_id"
              onRowClick={(u) => navigate(`/users/${u._id}`)}
              columns={[
                { key: 'email', label: 'Email', render: (u) => <span className="font-semibold">{u.email}</span> },
                { key: 'profileType', label: 'Type' },
                { key: 'role', label: 'Role', render: (u) => u.roleId?.name || '-' },
                { key: 'status', label: 'Status', render: (u) => (u.isLocked ? <StatusBadge status="LOCKED" /> : <StatusBadge status={u.status} />) },
                { key: 'lastLogin', label: 'Last sign-in', render: (u) => formatDate(u.lastLogin) },
                { key: 'createdAt', label: 'Created', render: (u) => formatDate(u.createdAt) },
              ]}
              rows={query.data?.items || []}
              emptyMessage="No users match these filters."
            />
            <Pagination pagination={query.data?.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
      <CreateUserModal open={creating} onClose={() => setCreating(false)} canCreateAdmin={role === 'SUPER_ADMIN'} />
    </div>
  );
}
