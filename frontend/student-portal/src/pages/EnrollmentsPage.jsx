import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, QueryState, StatusBadge, formatDate, useAction } from '@ulms/shared-ui';
import { enrollment } from '../api/student';
import { courseOf, idOf, keys, useCourseMap, useMyEnrollments } from '../hooks/useStudent';

export default function EnrollmentsPage() {
  const q = useMyEnrollments();
  const waits = useQuery({ queryKey: keys.waitlists, queryFn: enrollment.waitlists });
  const courses = useCourseMap();
  const [dropping, setDropping] = useState(null);
  const invalidate = [keys.enrollments, keys.waitlists, keys.dashboard, keys.timetable, ['catalog', 'sections']];
  const drop = useAction(enrollment.drop, { invalidate, success: 'Course dropped', onSuccess: () => setDropping(null) });
  const leave = useAction(enrollment.leaveWaitlist, { invalidate, success: 'Removed from the waitlist' });
  const past = q.all.filter((e) => !['CONFIRMED', 'PENDING'].includes(e.status));

  const row = (e, actions) => {
    const c = courseOf(e.sectionId);
    return (
      <li key={e._id} className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-semibold text-[var(--brand-strong)]">{c ? `${c.code} · ${c.title}` : 'Course'}</div>
          <div className="text-sm text-[var(--text-muted)]">Section {e.sectionId?.sectionCode} · enrolled {formatDate(e.enrolledAt)}{e.droppedAt ? ` · dropped ${formatDate(e.droppedAt)}` : ''}</div>
        </div>
        <div className="flex items-center gap-2"><StatusBadge status={e.status} />{actions}</div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Registration" title="Enrollments" description="Courses you are registered for, waitlists and past enrollments." actions={<Button as={Link} to="/catalog" variant="secondary">Add a course</Button>} />
      <QueryState query={q} isEmpty={() => !q.all.length} empty={<EmptyState title="No enrollments" message="Find a course in the catalog." />}>
        {() => (
          <>
            <section className="space-y-3">
              <h3 className="font-semibold">Current</h3>
              {q.active.length === 0 ? <p className="text-sm text-[var(--text-muted)]">None.</p> : <ul className="space-y-2">{q.active.map((e) => row(e, <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={() => setDropping(e)}>Drop</Button>))}</ul>}
            </section>
            {past.length > 0 && (
              <section className="space-y-3">
                <h3 className="font-semibold">Past and dropped</h3>
                <ul className="space-y-2">{past.map((e) => row(e))}</ul>
              </section>
            )}
          </>
        )}
      </QueryState>
      <Card className="p-5">
        <h3 className="font-semibold">Waitlists</h3>
        {!(waits.data || []).length ? <p className="mt-2 text-sm text-[var(--text-muted)]">You are not on any waitlist.</p> : (
          <ul className="mt-3 space-y-2">
            {waits.data.map((w) => {
              const c = courses[idOf(w.sectionId?.courseId)];
              return (
                <li key={w._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
                  <span><span className="font-semibold">{c ? `${c.code} · ${c.title}` : 'Course'}</span> · Section {w.sectionId?.sectionCode}</span>
                  <span className="flex items-center gap-2"><Badge tone="warning">Position {w.position}</Badge><Button size="sm" variant="ghost" loading={leave.isPending} onClick={() => leave.mutate(idOf(w.sectionId))}>Leave</Button></span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <ConfirmDialog
        open={!!dropping}
        title="Drop this course?"
        message={`${courseOf(dropping?.sectionId)?.code || 'The course'} will be removed from your timetable and your seat goes to the next student on the waitlist.`}
        confirmLabel="Drop course"
        danger
        loading={drop.isPending}
        onConfirm={() => drop.mutate(dropping._id)}
        onCancel={() => setDropping(null)}
      />
    </div>
  );
}
