import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { notificationsApi } from '../api/clients';
import { notificationKeys } from './NotificationBell';
import { Button } from './ui/Button';
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from './ui/basics';
import { Pagination, Tabs, useToast } from './ui/overlays';
import { Checkbox } from './forms/fields';
import { parseError } from '../utils/errorParser';
import { formatDateTime, formatRelative } from '../utils/formatters';

function Inbox() {
  const api = useApi();
  const client = notificationsApi(api);
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const params = { page, limit: 20, ...(unreadOnly ? { unread: 'true' } : {}) };
  const q = useQuery({ queryKey: notificationKeys.list(params), queryFn: () => client.list(params), placeholderData: (p) => p });
  const invalidate = () => qc.invalidateQueries({ queryKey: notificationKeys.all });
  const markRead = useMutation({ mutationFn: client.markRead, onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: client.markAllRead, onSuccess: invalidate });

  return (
    <Card className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Checkbox label="Unread only" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} />
        <Button size="sm" variant="secondary" loading={markAll.isPending} onClick={() => markAll.mutate()}>Mark all as read</Button>
      </div>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState message={parseError(q.error)} onRetry={q.refetch} /> : q.data.items.length === 0 ? (
        <EmptyState title={unreadOnly ? 'No unread notifications' : 'No notifications yet'} />
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {q.data.items.map((n) => (
            <li key={n._id} className={`flex items-start gap-3 py-4 ${n.readAt ? '' : 'font-medium'}`}>
              <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-[var(--brand)]'}`} aria-label={n.readAt ? undefined : 'unread'} />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-[var(--text)]">{n.subject || n.templateSlug}</div>
                {n.body && <p className="mt-1 text-sm font-normal text-[var(--text-muted)]">{n.body}</p>}
                <div className="mt-1 text-xs font-normal text-[var(--text-muted)]" title={formatDateTime(n.createdAt)}>{formatRelative(n.createdAt)}</div>
              </div>
              {!n.readAt && <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n._id)}>Mark read</Button>}
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </Card>
  );
}

function Preferences() {
  const api = useApi();
  const client = notificationsApi(api);
  const toast = useToast();
  const q = useQuery({ queryKey: ['notifications', 'preferences'], queryFn: client.preferences });
  const [channels, setChannels] = useState(null);
  useEffect(() => { if (q.data) setChannels({ email: true, sms: false, push: true, inApp: true, ...(q.data.preferences?.channels || {}) }); }, [q.data]);
  const save = useMutation({ mutationFn: () => client.updatePreferences({ channels }), onSuccess: () => toast.success('Preferences saved'), onError: (e) => toast.error(parseError(e)) });
  if (q.isPending || !channels) return <Spinner />;
  const LABEL = { inApp: 'In the portal', email: 'Email', sms: 'Text message (SMS)', push: 'Push notifications' };
  return (
    <Card className="max-w-lg space-y-4 p-6">
      <p className="text-sm text-[var(--text-muted)]">Choose how ULMS reaches you. Important account and security messages are always sent.</p>
      {Object.keys(LABEL).map((k) => (
        <div key={k}><Checkbox label={LABEL[k]} checked={!!channels[k]} onChange={(e) => setChannels({ ...channels, [k]: e.target.checked })} /></div>
      ))}
      <Button loading={save.isPending} onClick={() => save.mutate()}>Save preferences</Button>
    </Card>
  );
}

/** Full notifications page: inbox with read state, plus channel preferences. */
export function NotificationsCenter() {
  const [tab, setTab] = useState('inbox');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Notifications" />
      <Tabs tabs={[{ key: 'inbox', label: 'Inbox' }, { key: 'prefs', label: 'Preferences' }]} value={tab} onChange={setTab} />
      {tab === 'inbox' ? <Inbox /> : <Preferences />}
    </div>
  );
}
