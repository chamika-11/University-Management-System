import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge, SyllabusEditor, formatDate, parseError, useAction,
} from '@ulms/shared-ui';
import { catalog, enrollment } from '../api/student';
import { idOf, keys, useMyEnrollments } from '../hooks/useStudent';

/** Registration is open when the semester has no windows at all, or one is active right now. */
export function registrationState(windows, semesterId, now = Date.now()) {
  const mine = (windows || []).filter((w) => idOf(w.semesterId) === String(semesterId));
  if (!mine.length) return { open: true, label: 'Registration open' };
  const live = mine.find((w) => w.isActive && new Date(w.openDate) <= now && new Date(w.closeDate) >= now);
  if (live) return { open: true, label: `Registration open until ${formatDate(live.closeDate)}` };
  const nextW = mine.filter((w) => w.isActive && new Date(w.openDate) > now).sort((a, b) => new Date(a.openDate) - new Date(b.openDate))[0];
  return { open: false, label: nextW ? `Registration opens ${formatDate(nextW.openDate)}` : 'Registration closed' };
}

export default function CatalogCoursePage() {
  const { courseId } = useParams();
  const course = useQuery({ queryKey: keys.course(courseId), queryFn: () => catalog.course(courseId) });
  const prereqs = useQuery({ queryKey: ['catalog', 'prereqs', courseId], queryFn: () => catalog.prerequisites(courseId) });
  const sections = useQuery({ queryKey: keys.sections(courseId), queryFn: () => catalog.sections(courseId) });
  const windows = useQuery({ queryKey: keys.windows, queryFn: catalog.windows });
  const mine = useMyEnrollments();
  const waits = useQuery({ queryKey: keys.waitlists, queryFn: enrollment.waitlists });
  const enroll = useAction(enrollment.enroll, {
    invalidate: [keys.enrollments, keys.waitlists, keys.sections(courseId), keys.dashboard, keys.timetable],
    success: (r) => r?.waitlistEntry ? r.message : 'Enrolled. The course is now in My courses.',
  });

  if (course.isPending) return <Spinner />;
  if (course.isError) return <ErrorState message={parseError(course.error)} onRetry={course.refetch} />;
  const c = course.data;
  const statusBySection = Object.fromEntries(mine.all.map((e) => [idOf(e.sectionId), e.status]));
  const waitlisted = new Set((waits.data || []).map((w) => idOf(w.sectionId)));
  const current = (sections.data || []).filter((s) => s.isActive && ['ACTIVE', 'UPCOMING'].includes(s.semesterId?.status));

  return (
    <div className="space-y-6">
      <Link to="/catalog" className="text-sm font-semibold text-[var(--brand)]">← Catalog</Link>
      <PageHeader eyebrow={c.code} title={c.title} description={c.departmentId?.name} actions={<><Badge>{c.credits} credits</Badge><Badge tone="brand">{String(c.type).toLowerCase()}</Badge></>} />
      {c.description && <Card className="p-5 text-sm leading-6">{c.description}</Card>}

      <Card className="p-5">
        <h3 className="text-lg font-semibold">Sections</h3>
        {sections.isPending ? <Spinner /> : current.length === 0 ? <p className="mt-2 text-sm text-[var(--text-muted)]">No sections are offered this term.</p> : (
          <ul className="mt-3 space-y-3">
            {current.map((s) => {
              const reg = registrationState(windows.data, idOf(s.semesterId));
              const status = statusBySection[s._id];
              const inIt = ['CONFIRMED', 'PENDING'].includes(status);
              const onWait = waitlisted.has(String(s._id)) || status === 'WAITLISTED';
              return (
                <li key={s._id} className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold">Section {s.sectionCode} <span className="font-normal text-[var(--text-muted)]">· {s.semesterId?.name}</span></div>
                    <div className="text-sm text-[var(--text-muted)]">{[String(s.deliveryMode).replace('_', ' ').toLowerCase(), s.room !== 'TBD' ? s.room : null, s.schedule].filter(Boolean).join(' · ')}</div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      <Badge tone={s.isFull ? 'danger' : 'success'}>{s.isFull ? 'Full' : `${s.availableSeats} seats left`}</Badge>
                      {s.waitlisted > 0 && <Badge>{s.waitlisted} waiting</Badge>}
                      <Badge tone={reg.open ? 'brand' : 'default'}>{reg.label}</Badge>
                    </div>
                  </div>
                  {inIt ? <StatusBadge status={status} /> : onWait ? <Badge tone="warning">On waitlist</Badge> : (
                    <Button disabled={!reg.open} loading={enroll.isPending && enroll.variables?.sectionId === s._id} onClick={() => enroll.mutate({ sectionId: s._id, semesterId: idOf(s.semesterId) })}>
                      {s.isFull ? 'Join waitlist' : 'Enroll'}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="text-lg font-semibold">Prerequisites</h3>
        {prereqs.isPending ? <Spinner /> : !(prereqs.data || []).length ? <p className="mt-2 text-sm text-[var(--text-muted)]">None.</p> : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {prereqs.data.map((p) => {
              const pc = p.requiresCourseId || {};
              return <li key={p._id}><Link to={`/catalog/${idOf(pc)}`}><Badge tone="brand">{pc.code || 'Course'} {pc.title ? `· ${pc.title}` : ''}</Badge></Link></li>;
            })}
          </ul>
        )}
      </Card>

      <div>
        <h3 className="mb-3 text-lg font-semibold">Syllabus</h3>
        <SyllabusEditor courseId={courseId} readOnly />
      </div>
      {!sections.isPending && !(sections.data || []).length && <EmptyState title="Not offered yet" />}
    </div>
  );
}
