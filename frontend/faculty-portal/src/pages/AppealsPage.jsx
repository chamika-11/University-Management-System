import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EntityFormModal, PageHeader, Select, StatusBadge, Table, formatDate, useAction } from '@ulms/shared-ui';
import { Button } from '@ulms/shared-ui';
import { grades } from '../api/faculty';
import { keys, useStudentNames } from '../hooks/useTeaching';

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'];

export default function AppealsPage() {
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const q = useQuery({ queryKey: [...keys.appeals, status], queryFn: () => grades.appeals(status ? { status } : undefined) });
  const rows = q.data || [];
  const names = useStudentNames(rows.map((a) => a.studentId));
  const resolve = useAction(grades.resolveAppeal, { invalidate: [keys.appeals, ['grades']], success: 'Appeal updated', onSuccess: () => setOpen(null) });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="Grade appeals"
        description="Appeals students filed against grades you entered."
        actions={<Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ').toLowerCase() }))} className="w-48" />}
      />
      <Table
        loading={q.isPending}
        rows={rows}
        emptyMessage="No appeals."
        columns={[
          { key: 'student', label: 'Student', render: (a) => names.name(a.studentId) },
          { key: 'grade', label: 'Current grade', render: (a) => a.gradeId ? `${a.gradeId.marks} (${a.gradeId.letterGrade})` : '—' },
          { key: 'reason', label: 'Reason', render: (a) => <span className="line-clamp-2 max-w-md">{a.reason}</span> },
          { key: 'filed', label: 'Filed', render: (a) => formatDate(a.createdAt) },
          { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
          { key: 'act', label: '', render: (a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status) && <Button size="sm" variant="secondary" onClick={() => setOpen(a)}>Review</Button> },
        ]}
      />
      <EntityFormModal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `Appeal from ${names.name(open.studentId)}` : ''}
        loading={resolve.isPending}
        initial={{ status: 'RESOLVED', facultyNotes: open?.facultyNotes || '', newMarks: open?.gradeId?.marks }}
        submitLabel="Save decision"
        fields={[
          { name: 'reason', label: 'Student’s reason', type: 'custom', full: true, render: () => <p className="rounded-xl bg-[var(--surface-soft)] p-3 text-sm">{open?.reason}</p> },
          { name: 'status', label: 'Decision', type: 'select', required: true, options: [
            { value: 'UNDER_REVIEW', label: 'Mark under review' }, { value: 'RESOLVED', label: 'Resolve (change marks)' }, { value: 'REJECTED', label: 'Reject (keep marks)' },
          ] },
          { name: 'newMarks', label: 'New marks (0–100)', type: 'number', min: 0, max: 100, hint: 'Used when resolving.' },
          { name: 'facultyNotes', label: 'Notes to the student', type: 'textarea', full: true },
        ]}
        onSubmit={(v) => resolve.mutate({
          id: open._id,
          status: v.status,
          facultyNotes: v.facultyNotes,
          ...(v.status === 'RESOLVED' && v.newMarks !== undefined ? { newMarks: v.newMarks } : {}),
        })}
      />
    </div>
  );
}
