import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { contentApi } from '../api/clients';
import { Button } from './ui/Button';
import { Badge, EmptyState, ErrorState, Spinner, StatusBadge } from './ui/basics';
import { Markdown } from './Markdown';
import { downloadFile } from './forms/fields';
import { parseError } from '../utils/errorParser';
import { DAYS, formatDateTime, formatRelative, titleCase } from '../utils/formatters';

const minutes = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
// TimeSlot.dayOfWeek: 0 = Sunday … 6 = Saturday. Displayed Monday first.
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/**
 * Week view of class meetings. items: [{ id, dayOfWeek, startTime, endTime, title, subtitle, room }]
 * Weekend columns appear only when something is scheduled on them.
 */
export function WeeklyTimetable({ items = [], emptyMessage = 'Nothing on your timetable this week.' }) {
  if (items.length === 0) return <EmptyState title="No classes" message={emptyMessage} />;
  const today = new Date().getDay();
  const days = WEEK.filter((d) => d >= 1 && d <= 5 || items.some((i) => Number(i.dayOfWeek) === d));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {days.map((d) => {
        const list = items.filter((i) => Number(i.dayOfWeek) === d).sort((a, b) => minutes(a.startTime) - minutes(b.startTime));
        return (
          <section key={d} className={`rounded-2xl border bg-white p-3 ${d === today ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}>
            <h4 className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              {titleCase(DAYS[(d + 6) % 7])}
              {d === today && <Badge tone="brand">Today</Badge>}
            </h4>
            {list.length === 0 ? <p className="text-xs text-[var(--text-muted)]">Free</p> : (
              <ul className="space-y-2">
                {list.map((i) => (
                  <li key={i.id} className="rounded-xl bg-[var(--surface-soft)] p-2.5 text-xs">
                    <div className="font-semibold text-[var(--brand-strong)]">{i.startTime}–{i.endTime}</div>
                    <div className="mt-0.5 font-semibold text-[var(--text)]">{i.title}</div>
                    {(i.subtitle || i.room) && <div className="text-[var(--text-muted)]">{[i.subtitle, i.room].filter(Boolean).join(' · ')}</div>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Classes still to come today, from the same item shape as WeeklyTimetable. */
export function todaysClasses(items = [], now = new Date()) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return items.filter((i) => Number(i.dayOfWeek) === now.getDay() && minutes(i.endTime) >= nowMin).sort((a, b) => minutes(a.startTime) - minutes(b.startTime));
}

/** Announcements for a section, pinned first. `canDelete(a)` shows a delete button. */
export function AnnouncementsFeed({ sectionId, canDelete, onDelete, limit = 20 }) {
  const api = useApi();
  const q = useQuery({ queryKey: ['content', 'announcements', sectionId, limit], queryFn: () => contentApi(api).announcements(sectionId, { limit }) });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;
  if (q.data.items.length === 0) return <EmptyState title="No announcements" />;
  return (
    <ul className="space-y-3">
      {q.data.items.map((a) => (
        <li key={a._id} className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {a.isPinned && <Badge tone="warning">Pinned</Badge>}
              <h4 className="font-semibold text-[var(--brand-strong)]">{a.title}</h4>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]" title={formatDateTime(a.createdAt)}>{formatRelative(a.createdAt)}</span>
              {canDelete?.(a) && <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={() => onDelete(a)}>Delete</Button>}
            </div>
          </div>
          <Markdown className="mt-2">{a.body}</Markdown>
        </li>
      ))}
    </ul>
  );
}

/** Live sessions for a section with join links; `onEnd(session)` adds an End button for hosts. */
export function LiveSessionsList({ sectionId, canEnd, onEnd }) {
  const api = useApi();
  const q = useQuery({ queryKey: ['content', 'live', sectionId], queryFn: () => contentApi(api).liveSessions(sectionId) });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;
  const list = [...(q.data?.liveSessions || [])].sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  if (list.length === 0) return <EmptyState title="No live sessions scheduled" />;
  const now = Date.now();
  return (
    <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white">
      {list.map((s) => {
        const live = s.status !== 'ENDED' && s.status !== 'CANCELLED' && new Date(s.startTime) - 15 * 60_000 <= now && new Date(s.endTime) >= now;
        return (
          <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="font-semibold">{s.title}</div>
              <div className="text-xs text-[var(--text-muted)]">{formatDateTime(s.startTime)} – {formatDateTime(s.endTime)}</div>
              {s.description && <div className="mt-1 text-sm text-[var(--text-muted)]">{s.description}</div>}
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={live ? 'LIVE' : s.status} />
              {s.status !== 'ENDED' && s.status !== 'CANCELLED' && <Button as="a" size="sm" href={s.meetingLink} target="_blank" rel="noopener noreferrer" variant={live ? 'primary' : 'secondary'}>Join</Button>}
              {s.recordingUrl && <Button as="a" size="sm" variant="ghost" href={s.recordingUrl} target="_blank" rel="noopener noreferrer">Recording</Button>}
              {canEnd?.(s) && s.status !== 'ENDED' && <Button size="sm" variant="ghost" onClick={() => onEnd(s)}>End</Button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** True when a URL points at a file stored in document-service (downloads need the bearer token). */
export const isStoredFile = (url) => /\/api\/v1\/documents\/files\/[a-f\d]{24}/i.test(String(url || ''));

/** Renders one lesson's body by content type. */
export function LessonBody({ lesson }) {
  const api = useApi();
  if (!lesson) return null;
  const stored = isStoredFile(lesson.fileUrl);
  const isVideo = lesson.contentType === 'VIDEO' && lesson.fileUrl && !stored;
  const yt = isVideo && /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(lesson.fileUrl);
  return (
    <div className="space-y-4">
      {yt && (
        <div className="aspect-video overflow-hidden rounded-2xl bg-black">
          <iframe title={lesson.title} src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} className="h-full w-full" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" />
        </div>
      )}
      {isVideo && !yt && <video controls src={lesson.fileUrl} className="w-full rounded-2xl" />}
      {lesson.content && <Markdown>{lesson.content}</Markdown>}
      {stored && (
        <Button variant="secondary" onClick={() => downloadFile(api, lesson.fileUrl, lesson.title)}>Download attached material</Button>
      )}
      {lesson.fileUrl && !isVideo && !stored && (
        <a href={lesson.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--brand)]">
          Open attached material
        </a>
      )}
    </div>
  );
}

/** "Coming soon" placeholder (AI assistant). */
export function ComingSoon({ title = 'AI study assistant', message = 'An assistant that answers questions about your courses is on the way. It is not available yet.' }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="portal-card max-w-lg rounded-3xl p-8 text-center">
        <Badge tone="brand">Coming soon</Badge>
        <h2 className="mt-4 text-2xl font-semibold text-[var(--brand-strong)]">{title}</h2>
        <p className="mt-3 text-sm text-[var(--text-muted)]">{message}</p>
      </div>
    </div>
  );
}
