import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, ErrorState, FormField, Input, PageHeader, Select, StatusBadge, Table, Tabs, Textarea } from '@ulms/shared-ui';
import { notificationAdmin } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { PickedUser, UserLookup } from '../components/pickers';

const CHANNELS = ['IN_APP', 'EMAIL', 'SMS', 'PUSH'];
const varsFrom = (text) => [...new Set([...String(text).matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]))];

function Templates() {
  const q = useQuery({ queryKey: ['notifications', 'templates'], queryFn: notificationAdmin.templates });
  const [editing, setEditing] = useState(null);
  const save = useAction(
    (v) => {
      const body = { ...v, variables: varsFrom(`${v.subject || ''} ${v.bodyText || ''} ${v.bodyHtml || ''}`) };
      if (!editing?._id) return notificationAdmin.createTemplate(body);
      const { slug, ...patch } = body;
      return notificationAdmin.updateTemplate(editing._id, patch);
    },
    { invalidate: [['notifications', 'templates']], success: 'Template saved', onSuccess: () => setEditing(null) },
  );
  const isEdit = !!editing?._id;
  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-muted)]">Use <code className="rounded bg-[var(--surface-soft)] px-1">{'{{name}}'}</code> placeholders; variables are detected automatically.</p>
        <Button onClick={() => setEditing({})}>New template</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={q.data?.templates || []} onRowClick={setEditing} emptyMessage="No templates."
          columns={[
            { key: 'slug', label: 'Slug', render: (t) => <span className="font-mono text-xs font-semibold">{t.slug}</span> },
            { key: 'name', label: 'Name' },
            { key: 'channel', label: 'Channel', render: (t) => <Badge tone="brand">{t.channel}</Badge> },
            { key: 'variables', label: 'Variables', render: (t) => (t.variables || []).join(', ') || '-' },
            { key: 'isActive', label: 'Status', render: (t) => <StatusBadge status={t.isActive === false ? 'INACTIVE' : 'ACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={!!editing} onClose={() => setEditing(null)} title={isEdit ? `Edit ${editing.slug}` : 'New template'} size="lg" initial={editing?._id ? editing : { channel: 'IN_APP', isActive: true }} loading={save.isPending} onSubmit={save.mutate}
        fields={[
          ...(isEdit ? [] : [{ name: 'slug', label: 'Slug', required: true, placeholder: 'grade-published', hint: 'Events refer to templates by slug', transform: (v) => v.toLowerCase() }]),
          { name: 'name', label: 'Name', required: true },
          { name: 'channel', label: 'Channel', type: 'select', required: true, options: CHANNELS },
          { name: 'isActive', label: 'Active', type: 'checkbox' },
          { name: 'subject', label: 'Subject / title', full: true },
          { name: 'bodyText', label: 'Text body', type: 'textarea', rows: 5 },
          { name: 'bodyHtml', label: 'HTML body (email)', type: 'textarea', rows: 5 },
        ]} />
    </Card>
  );
}

function Send() {
  const q = useQuery({ queryKey: ['notifications', 'templates'], queryFn: notificationAdmin.templates });
  const [user, setUser] = useState(null);
  const [slug, setSlug] = useState('');
  const [vars, setVars] = useState({});
  const templates = q.data?.templates || [];
  const template = templates.find((t) => t.slug === slug);
  const send = useAction(() => notificationAdmin.send({ templateSlug: slug, recipientId: user._id, recipientEmail: user.email, variables: vars }), { success: 'Notification sent' });

  return (
    <Card className="space-y-5 p-6">
      {user ? <PickedUser user={user} onClear={() => setUser(null)} /> : <UserLookup profileType={null} label="Recipient (search by email)" onPick={setUser} />}
      <FormField label="Template">
        <Select value={slug} onChange={(e) => { setSlug(e.target.value); setVars({}); }} options={templates.filter((t) => t.isActive !== false).map((t) => ({ value: t.slug, label: `${t.name} (${t.channel})` }))} placeholder="Select a template" />
      </FormField>
      {template && (template.variables || []).length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {template.variables.map((v) => (
            <FormField key={v} label={v}><Input value={vars[v] || ''} onChange={(e) => setVars({ ...vars, [v]: e.target.value })} /></FormField>
          ))}
        </div>
      )}
      {template && (
        <div className="rounded-2xl bg-[var(--surface-soft)] p-4 text-sm">
          <div className="font-semibold">{(template.subject || '').replace(/{{\s*(\w+)\s*}}/g, (_, k) => vars[k] || `{{${k}}}`)}</div>
          <Textarea readOnly rows={3} className="mt-2" value={(template.bodyText || '').replace(/{{\s*(\w+)\s*}}/g, (_, k) => vars[k] || `{{${k}}}`)} />
        </div>
      )}
      <div className="flex justify-end"><Button disabled={!user || !slug} loading={send.isPending} onClick={() => send.mutate()}>Send</Button></div>
    </Card>
  );
}

export default function NotificationsAdminPage() {
  const [tab, setTab] = useState('templates');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operations" title="Notifications" description="Message templates used by platform events, and one-off messages to a user." />
      <Tabs tabs={[{ key: 'templates', label: 'Templates' }, { key: 'send', label: 'Send a message' }]} value={tab} onChange={setTab} />
      {tab === 'templates' ? <Templates /> : <Send />}
    </div>
  );
}
