import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, ErrorState, PageHeader, ProgressBar, Spinner, StatCard, StatusBadge, Table, formatDate, formatPercent } from '@ulms/shared-ui';
import { attendance } from '../api/admin';
import { PickedUser, UserLookup } from '../components/pickers';

function StudentAttendance({ student }) {
  const summary = useQuery({ queryKey: ['attendance', 'summary', student._id], queryFn: () => attendance.summary(student._id) });
  const records = useQuery({ queryKey: ['attendance', 'records', student._id], queryFn: () => attendance.records(student._id) });

  if (summary.isPending) return <Spinner label="Loading attendance" />;
  if (summary.isError) return <ErrorState message={summary.error.message} onRetry={summary.refetch} />;
  const s = summary.data.summary;
  const low = (s.sections || []).filter((x) => x.isLow);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Overall attendance" value={formatPercent(s.overallPercentage)} accent />
        <StatCard label="Sections tracked" value={(s.sections || []).length} />
        <StatCard label="Below threshold" value={low.length} detail={low.length ? 'Needs follow-up' : 'All sections fine'} />
      </div>
      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold text-[var(--brand-strong)]">By section</h3>
        {(s.sections || []).length === 0 ? <p className="text-sm text-[var(--text-muted)]">No closed attendance sessions for this student yet.</p> : (
          <ul className="space-y-4">
            {s.sections.map((sec) => (
              <li key={sec.sectionId}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-mono text-xs">{sec.sectionId}</span>
                  <span>{sec.present + sec.late}/{sec.totalSessions - sec.excused} sessions attended {sec.isLow && <StatusBadge status="LOW" />}</span>
                </div>
                <ProgressBar value={sec.percentage} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold text-[var(--brand-strong)]">Records</h3>
        {records.isError ? <ErrorState message={records.error.message} onRetry={records.refetch} /> : (
          <Table loading={records.isPending} rowKey="_id" rows={records.data?.records || []} emptyMessage="No attendance records."
            columns={[
              { key: 'date', label: 'Date', render: (r) => formatDate(r.markedAt || r.createdAt) },
              { key: 'sectionId', label: 'Section', render: (r) => <span className="font-mono text-xs">{r.sectionId}</span> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'note', label: 'Note', render: (r) => r.note || '-' },
            ]} />
        )}
      </Card>
    </div>
  );
}

export default function AttendanceAdminPage() {
  const [student, setStudent] = useState(null);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academics" title="Attendance" description="Look up a student’s attendance across all of their sections." />
      <Card className="p-6">{student ? <PickedUser user={student} onClear={() => setStudent(null)} /> : <UserLookup onPick={setStudent} />}</Card>
      {student ? <StudentAttendance student={student} /> : <EmptyState title="Pick a student" message="Search by email to see their attendance summary and history." />}
    </div>
  );
}
