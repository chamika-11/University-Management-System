import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, ErrorState, FormField, Input, Modal, PageHeader, Select, Spinner } from '@ulms/shared-ui';
import { roles as rolesApi } from '../api/admin';
import { useAction } from '../hooks/useAction';

const ACTIONS = ['CREATE', 'READ', 'UPDATE', 'DELETE', 'MANAGE', 'EXPORT', 'PUBLISH'];

function NewPermissionModal({ open, onClose }) {
  const [form, setForm] = useState({ resource: '', action: 'READ', description: '' });
  const create = useAction(rolesApi.createPermission, {
    invalidate: [['roles']],
    success: 'Permission created',
    onSuccess: () => { setForm({ resource: '', action: 'READ', description: '' }); onClose(); },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New permission"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={create.isPending} disabled={!form.resource.trim()} onClick={() => create.mutate({ ...form, resource: form.resource.trim() })}>Create</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Resource" hint="Lowercase name of what is protected, e.g. courses or invoices" required>
          <Input value={form.resource} onChange={(e) => setForm({ ...form, resource: e.target.value })} />
        </FormField>
        <FormField label="Action" required>
          <Select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} options={ACTIONS} />
        </FormField>
        <FormField label="Description">
          <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </FormField>
      </div>
    </Modal>
  );
}

export default function RolesPage() {
  const [adding, setAdding] = useState(false);
  const rolesQ = useQuery({ queryKey: ['roles', 'list'], queryFn: rolesApi.list });
  const permsQ = useQuery({ queryKey: ['roles', 'permissions'], queryFn: rolesApi.permissions });

  const grant = useAction(({ roleId, permissionId }) => rolesApi.assignPermissions(roleId, [permissionId]), { invalidate: [['roles']] });
  const revoke = useAction(({ roleId, permissionId }) => rolesApi.revokePermission(roleId, permissionId), { invalidate: [['roles']] });

  const roleList = rolesQ.data?.roles || [];
  const perms = permsQ.data?.permissions || [];
  const byResource = useMemo(() => {
    const groups = {};
    perms.forEach((p) => { (groups[p.resource] ||= []).push(p); });
    return Object.entries(groups);
  }, [perms]);

  if (rolesQ.isPending || permsQ.isPending) return <Spinner label="Loading roles" />;
  if (rolesQ.isError || permsQ.isError) return <ErrorState message={(rolesQ.error || permsQ.error).message} onRetry={() => { rolesQ.refetch(); permsQ.refetch(); }} />;

  const has = (role, permId) => (role.permissions || []).some((p) => String(p._id || p) === String(permId));
  const busy = grant.isPending || revoke.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Roles & permissions"
        description="Tick a box to grant a permission to a role. System roles are protected from renaming and deletion, but their permissions can change."
        actions={<Button onClick={() => setAdding(true)}>New permission</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {roleList.map((r) => (
          <Card key={r._id} className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--brand-strong)]">{r.name}</span>
              {r.isSystem && <Badge>system</Badge>}
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{r.description || 'No description'}</p>
            <p className="mt-3 text-sm font-semibold">{(r.permissions || []).length} permissions</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        {byResource.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-muted)]">No permissions defined yet. Create one to start building role policies.</p>
        ) : (
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--surface-soft)] text-left text-[11px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Permission</th>
                {roleList.map((r) => <th key={r._id} className="px-4 py-3 text-center">{r.name}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {byResource.map(([resource, list]) => (
                <React.Fragment key={resource}>
                  <tr className="bg-white/60"><td colSpan={roleList.length + 1} className="px-4 pt-4 text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent)]">{resource}</td></tr>
                  {list.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-2">
                        <span className="font-mono text-xs">{p.resource}:{p.action}</span>
                        {p.description && <div className="text-xs text-[var(--text-muted)]">{p.description}</div>}
                      </td>
                      {roleList.map((r) => {
                        const checked = has(r, p._id);
                        return (
                          <td key={r._id} className="px-4 py-2 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${r.name} ${p.resource}:${p.action}`}
                              className="h-4 w-4 accent-[var(--brand)]"
                              checked={checked}
                              disabled={busy}
                              onChange={() => (checked ? revoke : grant).mutate({ roleId: r._id, permissionId: p._id })}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <NewPermissionModal open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
