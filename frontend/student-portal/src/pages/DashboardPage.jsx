import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Card, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, StatCard,
  formatCurrency, formatDateTime, formatNumber, formatRelative, parseError, todaysClasses,
} from '@ulms/shared-ui';
import { bff } from '../api/student';
import { courseOf, idOf, keys, useMyTimetable, useUpcomingWork } from '../hooks/useStudent';

export default function DashboardPage() {
  const q = useQuery({ queryKey: keys.dashboard, queryFn: bff.dashboard, refetchInterval: 60_000 });
  const timetable = useMyTimetable();
  const upcoming = useUpcomingWork();
  if (q.isPending) return <Spinner label="Loading your dashboard" />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  const d = q.data.data || {};
  const profile = d.profile?.data?.profile || {};
  const enrollments = (d.enrollments?.data?.enrollments || []).filter((e) => ['CONFIRMED', 'PENDING'].includes(e.status));
  const gpa = d.gpa?.data?.gpa;
  const att = d.attendance?.data?.summary;
  const fin = d.finances?.data;
  const unread = d.notifications?.data?.count ?? 0;
  const attBySection = Object.fromEntries((att?.sections || []).map((s) => [String(s.sectionId), s]));
  const today = todaysClasses(timetable.items);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Dashboard" title={`Hi${profile.firstName ? `, ${profile.firstName}` : ''}`} description={profile.studentId} />
      {q.data.status === 'degraded' && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Some information is unavailable right now: {Object.keys(q.data.errors || {}).join(', ')}.</p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="CGPA" value={gpa ? formatNumber(gpa.cgpa, 2) : '—'} detail={gpa ? `${gpa.totalCredits} credits earned` : null} accent />
        <StatCard label="Attendance" value={att?.totalSessions === 0 || att?.overallPercentage == null ? '—' : `${Math.round(att.overallPercentage)}%`} detail={att && att.overallPercentage < att.threshold ? `Below ${att.threshold}%` : null} />
        <StatCard label="Fees due" value={fin ? formatCurrency(fin.totalDue, fin.currency) : '—'} detail={fin?.overdueCount ? `${fin.overdueCount} overdue` : null} />
        <StatCard label="Unread" value={unread} detail="notifications" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">My courses</h3>
            <Link to="/courses" className="text-sm font-semibold text-[var(--brand)]">All</Link>
          </div>
          {enrollments.length === 0 ? (
            <EmptyState title="No courses yet" message="Browse the catalog to enroll." action={<Link className="font-semibold text-[var(--brand)]" to="/catalog">Open catalog</Link>} />
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {enrollments.map((e) => {
                const c = courseOf(e.sectionId);
                const a = attBySection[idOf(e.sectionId)];
                return (
                  <li key={e._id}>
                    <Link to={`/courses/${idOf(e.sectionId)}`} className="block rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:border-[var(--brand)]">
                      <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">{c?.code}</div>
                      <div className="mt-1 font-semibold text-[var(--brand-strong)]">{c?.title}</div>
                      {a && a.totalSessions > 0 && <div className="mt-3"><ProgressBar value={a.percentage} label="Attendance" /></div>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-lg font-semibold">Today</h3>
            {timetable.isPending ? <Spinner /> : today.length === 0 ? <p className="mt-2 text-sm text-[var(--text-muted)]">No more classes today.</p> : (
              <ul className="mt-3 space-y-2">
                {today.map((c) => (
                  <li key={c.id} className="rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
                    <div className="font-semibold">{c.startTime}–{c.endTime} · {c.title}</div>
                    <div className="text-[var(--text-muted)]">{[c.subtitle, c.room].filter(Boolean).join(' · ')}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="text-lg font-semibold">Coming up</h3>
            {upcoming.isPending ? <Spinner /> : upcoming.items.length === 0 ? <p className="mt-2 text-sm text-[var(--text-muted)]">Nothing due. Nice.</p> : (
              <ul className="mt-3 space-y-2">
                {upcoming.items.slice(0, 6).map((w) => (
                  <li key={`${w.kind}-${w.id}`}>
                    <Link to={`/courses/${w.sectionId}/${w.kind === 'quiz' ? 'quizzes' : 'assignments'}/${w.id}`} className="block rounded-2xl border border-[var(--border)] p-3 text-sm hover:border-[var(--brand)]">
                      <div className="flex items-center gap-2"><Badge tone={w.kind === 'quiz' ? 'brand' : 'warning'}>{w.kind}</Badge><span className="text-xs text-[var(--text-muted)]">{w.course?.code}</span></div>
                      <div className="mt-1 font-semibold">{w.title}</div>
                      {w.due && <div className="text-xs text-[var(--text-muted)]" title={formatDateTime(w.due)}>due {formatRelative(w.due)}</div>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
