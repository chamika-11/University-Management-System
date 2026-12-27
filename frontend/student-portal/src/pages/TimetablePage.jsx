import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, ErrorState, PageHeader, ProgressBar, Spinner, WeeklyTimetable, parseError, useAuth } from '@ulms/shared-ui';
import { attendance } from '../api/student';
import { courseOf, idOf, useMyEnrollments, useMyTimetable } from '../hooks/useStudent';

export default function TimetablePage() {
  const { user } = useAuth();
  const tt = useMyTimetable();
  const att = useQuery({ queryKey: ['attendance', 'summary', user.id], queryFn: () => attendance.summary(user.id) });
  const { active } = useMyEnrollments();
  const courseBySection = Object.fromEntries(active.map((e) => [idOf(e.sectionId), courseOf(e.sectionId)]));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="Timetable & attendance" description="Your weekly classes and attendance record for each course." />
      {tt.isPending ? <Spinner /> : tt.isError ? <ErrorState message={parseError(tt.error)} onRetry={tt.refetch} /> : <WeeklyTimetable items={tt.items} emptyMessage="Enroll in courses to build your timetable." />}
      <Card className="p-5">
        <h3 className="font-semibold">Attendance</h3>
        {att.isPending ? <Spinner /> : att.isError ? <ErrorState message={parseError(att.error)} onRetry={att.refetch} /> : !att.data.sections.length ? (
          <p className="mt-2 text-sm text-[var(--text-muted)]">No attendance has been taken yet.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Overall {Math.round(att.data.overallPercentage)}%. Minimum required: {att.data.threshold}%. Excused sessions don’t count against you.</p>
            <ul className="mt-4 space-y-4">
              {att.data.sections.map((s) => {
                const c = courseBySection[String(s.sectionId)];
                return (
                  <li key={s.sectionId}>
                    <ProgressBar value={s.percentage} label={`${c?.code || 'Course'}${s.isLow ? ' · below minimum' : ''}`} />
                    <div className="mt-1 text-xs text-[var(--text-muted)]">{s.present} present · {s.late} late · {s.absent} absent · {s.excused} excused of {s.totalSessions} sessions</div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
