import React from 'react';
import { ErrorState, PageHeader, Spinner, WeeklyTimetable, parseError } from '@ulms/shared-ui';
import { useMySchedule } from '../hooks/useTeaching';

export default function TimetablePage() {
  const schedule = useMySchedule();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="My timetable" description="Your recurring classes for the current term." />
      {schedule.isPending ? <Spinner /> : schedule.isError ? <ErrorState message={parseError(schedule.error)} onRetry={schedule.refetch} /> : <WeeklyTimetable items={schedule.items} />}
    </div>
  );
}
