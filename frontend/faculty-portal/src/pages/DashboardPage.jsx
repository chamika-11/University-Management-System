import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, StatCard, WeeklyTimetable, formatDateTime, parseError, todaysClasses, useAuth,
} from '@ulms/shared-ui';
import { bff } from '../api/faculty';
import { courseOf, useMySchedule, useStudentNames } from '../hooks/useTeaching';

export default function DashboardPage() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['bff', 'faculty'], queryFn: bff.dashboard, refetchInterval: 60_000 });
  const schedule = useMySchedule();
  const data = q.data?.data || {};
  const profile = data.profile?.data?.profile || data.profile?.data || {};
  const sections = data.sections?.data?.sections || [];
  const pending = data.pendingGrading?.data || [];
  const pendingTotal = data.pendingGrading?.pagination?.total ?? pending.length;
  const unread = data.notifications?.data?.count ?? 0;
  const names = useStudentNames(pending.map((s) => s.studentId));
  const today = todaysClasses(schedule.items);

  if (q.isPending) return <Spinner label="Loading your dashboard" />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Dashboard" title={`Welcome${profile.firstName ? `, ${profile.firstName}` : ''}`} description={user?.email} />
      {q.data?.status === 'degraded' && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Some information is unavailable right now: {Object.keys(q.data.errors || {}).join(', ')}.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sections this term" value={sections.length} accent />
        <StatCard label="Classes left today" value={today.length} />
        <StatCard label="Awaiting grading" value={pendingTotal} detail={pendingTotal ? 'Oldest first in the grading queue' : 'All caught up'} />
        <StatCard label="Unread notifications" value={unread} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">My sections</h3>
            <Link to="/sections" className="text-sm font-semibold text-[var(--brand)]">All sections</Link>
          </div>
          {sections.length === 0 ? <EmptyState title="No sections assigned" message="Sections appear here once an administrator assigns you to them." /> : (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {sections.map((s) => {
                const c = courseOf(s);
                return (
                  <li key={s._id}>
                    <Link to={`/sections/${s._id}`} className="block rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:border-[var(--brand)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--brand-strong)]">{c?.code} · Sec {s.sectionCode}</span>
                        <Badge>{s.enrolled}/{s.capacity}</Badge>
                      </div>
                      <div className="mt-1 text-sm text-[var(--text-muted)]">{c?.title}</div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold">Today</h3>
          {schedule.isPending ? <Spinner /> : today.length === 0 ? <p className="mt-3 text-sm text-[var(--text-muted)]">No more classes today.</p> : (
            <ul className="mt-3 space-y-2">
              {today.map((c) => (
                <li key={c.id} className="rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
                  <div className="font-semibold">{c.startTime}–{c.endTime} · {c.title}</div>
                  <div className="text-[var(--text-muted)]">{[c.subtitle, c.room].filter(Boolean).join(' · ')}</div>
                  <Link to={`/sections/${c.sectionId}?tab=attendance&schedule=${c.scheduleId}`} className="mt-1 inline-block text-xs font-semibold text-[var(--brand)]">Take attendance</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Waiting for grades</h3>
          <Link to="/grading" className="text-sm font-semibold text-[var(--brand)]">Grading queue</Link>
        </div>
        {pending.length === 0 ? <p className="mt-3 text-sm text-[var(--text-muted)]">No ungraded submissions.</p> : (
          <ul className="mt-3 divide-y divide-[var(--border)]">
            {pending.map((s) => (
              <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <div className="font-semibold">{s.assignmentId?.title}</div>
                  <div className="text-[var(--text-muted)]">{names.name(s.studentId)} · submitted {formatDateTime(s.submittedAt)} {s.isLate && <Badge tone="danger">late</Badge>}</div>
                </div>
                {s.assignmentId?.sectionId && (
                  <Link to={`/sections/${s.assignmentId.sectionId}/assignments/${s.assignmentId._id}`} className="font-semibold text-[var(--brand)]">Grade</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold">This week</h3>
        {schedule.isPending ? <Spinner /> : <WeeklyTimetable items={schedule.items} />}
      </Card>
    </div>
  );
}
