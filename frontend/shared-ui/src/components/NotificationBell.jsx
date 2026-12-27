import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useApi } from '../api/ApiProvider';
import { notificationsApi } from '../api/clients';
import { formatRelative } from '../utils/formatters';

export const notificationKeys = {
  all: ['notifications'],
  unread: ['notifications', 'unread-count'],
  list: (params) => ['notifications', 'list', params || {}],
};

/**
 * Bell icon with the unread count (polled every 30 s) and a dropdown of the
 * latest notifications. `viewAllTo` links to the portal's notifications page.
 */
export function NotificationBell({ viewAllTo = '/notifications' }) {
  const api = useApi();
  const client = notificationsApi(api);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const unread = useQuery({ queryKey: notificationKeys.unread, queryFn: client.unreadCount, refetchInterval: 30_000 });
  const latest = useQuery({ queryKey: notificationKeys.list({ limit: 8 }), queryFn: () => client.list({ limit: 8 }), enabled: open });

  const invalidate = () => qc.invalidateQueries({ queryKey: notificationKeys.all });
  const markRead = useMutation({ mutationFn: client.markRead, onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: client.markAllRead, onSuccess: invalidate });

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const count = unread.data?.count || 0;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${count ? `, ${count} unread` : ''}`}
        className="relative rounded-2xl border border-[var(--border)] bg-white p-2 text-[var(--brand-strong)] hover:bg-[var(--surface-soft)]"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 min-w-[1.25rem] rounded-full bg-[var(--danger)] px-1 text-center text-[11px] font-bold leading-5 text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <span className="text-sm font-semibold text-[var(--brand-strong)]">Notifications</span>
            <button type="button" disabled={!count || markAll.isPending} onClick={() => markAll.mutate()} className="text-xs font-semibold text-[var(--brand)] disabled:opacity-40">
              Mark all read
            </button>
          </div>
          <ul className="max-h-96 divide-y divide-[var(--border)] overflow-y-auto">
            {latest.isPending && <li className="px-4 py-6 text-sm text-[var(--text-muted)]">Loading…</li>}
            {latest.isError && <li className="px-4 py-6 text-sm text-[var(--danger)]">Couldn’t load notifications.</li>}
            {latest.data?.items?.length === 0 && <li className="px-4 py-6 text-sm text-[var(--text-muted)]">You’re all caught up.</li>}
            {latest.data?.items?.map((n) => (
              <li key={n._id}>
                <button
                  type="button"
                  onClick={() => !n.readAt && markRead.mutate(n._id)}
                  className={`block w-full px-4 py-3 text-left hover:bg-[var(--surface-soft)] ${n.readAt ? '' : 'bg-sky-50/60'}`}
                >
                  <div className="flex items-start gap-2">
                    {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--brand)]" aria-label="unread" />}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--text)]">{n.subject || n.templateSlug}</div>
                      {n.body && <div className="line-clamp-2 text-xs text-[var(--text-muted)]">{n.body}</div>}
                      <div className="mt-1 text-[11px] text-[var(--text-muted)]">{formatRelative(n.createdAt)}</div>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {viewAllTo && (
            <Link to={viewAllTo} onClick={() => setOpen(false)} className="block border-t border-[var(--border)] px-4 py-3 text-center text-sm font-semibold text-[var(--brand)] hover:bg-[var(--surface-soft)]">
              View all
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
