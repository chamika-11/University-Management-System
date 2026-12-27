import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, Input, Modal, Spinner, StatusBadge, Table, formatDate, formatNumber, parseError } from '@ulms/shared-ui';
import { grades } from '../../api/faculty';
import { useRoster } from '../../hooks/useTeaching';

function TranscriptModal({ studentId, name, onClose }) {
  const q = useQuery({ queryKey: ['transcript', studentId], queryFn: () => grades.transcript(studentId), enabled: !!studentId, retry: false });
  const t = q.data?.transcript;
  return (
    <Modal open={!!studentId} onClose={onClose} title={`Transcript: ${name}`}>
      {q.isPending ? <Spinner /> : q.isError ? (
        q.error?.response?.status === 404 ? <EmptyState title="No transcript yet" message="It is created when the student’s first grades are published." /> : <ErrorState message={parseError(q.error)} />
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex gap-6">
            <div><div className="text-[var(--text-muted)]">CGPA</div><div className="text-2xl font-semibold">{formatNumber(t.cgpa, 2)}</div></div>
            <div><div className="text-[var(--text-muted)]">Credits</div><div className="text-2xl font-semibold">{t.totalCredits}</div></div>
          </div>
          <Table rows={t.gpaRecords || []} rowKey="semesterId" emptyMessage="No semesters recorded." columns={[
            { key: 'semesterId', label: 'Semester', render: (r) => r.semesterId },
            { key: 'sgpa', label: 'SGPA', render: (r) => formatNumber(r.sgpa, 2) },
            { key: 'creditsEarned', label: 'Credits' },
          ]} />
        </div>
      )}
    </Modal>
  );
}

export default function RosterTab({ sectionId }) {
  const roster = useRoster(sectionId);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(null);
  if (roster.isError) return <ErrorState message={parseError(roster.error)} onRetry={roster.refetch} />;
  const f = filter.trim().toLowerCase();
  const rows = roster.students.filter((e) => !f || roster.name(e.studentId).toLowerCase().includes(f) || roster.regNo(e.studentId).toLowerCase().includes(f));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-muted)]">{roster.students.length} students. Select a student to see their transcript.</p>
        <Input aria-label="Filter students" placeholder="Filter by name or number" value={filter} onChange={(e) => setFilter(e.target.value)} className="w-64" />
      </div>
      <Table
        loading={roster.isPending}
        rows={rows}
        emptyMessage="No students enrolled yet."
        onRowClick={(e) => setOpen(e.studentId)}
        columns={[
          { key: 'name', label: 'Student', render: (e) => <span className="font-semibold">{roster.name(e.studentId)}</span> },
          { key: 'reg', label: 'Number', render: (e) => roster.regNo(e.studentId) },
          { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
          { key: 'since', label: 'Enrolled', render: (e) => formatDate(e.enrolledAt) },
        ]}
      />
      <TranscriptModal studentId={open} name={open ? roster.name(open) : ''} onClose={() => setOpen(null)} />
    </div>
  );
}
