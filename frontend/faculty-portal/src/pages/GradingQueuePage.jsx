import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, PageHeader, Pagination, Table, formatDateTime, formatRelative } from '@ulms/shared-ui';
import { assignments } from '../api/faculty';
import { keys, useStudentNames } from '../hooks/useTeaching';

export default function GradingQueuePage() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: [...keys.pending, page], queryFn: () => assignments.pending({ page, limit: 20 }), placeholderData: (p) => p });
  const rows = q.data?.items || [];
  const names = useStudentNames(rows.map((s) => s.studentId));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Teaching" title="Grading queue" description="Ungraded submissions across all your assignments, oldest first." />
      <Table
        loading={q.isPending}
        rows={rows}
        emptyMessage="Nothing waiting. Every submission is graded."
        columns={[
          { key: 'assignment', label: 'Assignment', render: (s) => <span className="font-semibold">{s.assignmentId?.title}</span> },
          { key: 'student', label: 'Student', render: (s) => names.name(s.studentId) },
          { key: 'submitted', label: 'Submitted', render: (s) => <span title={formatDateTime(s.submittedAt)}>{formatRelative(s.submittedAt)} {s.isLate && <Badge tone="danger">late</Badge>}</span> },
          { key: 'due', label: 'Due', render: (s) => formatDateTime(s.assignmentId?.dueDate) },
          { key: 'go', label: '', render: (s) => s.assignmentId && (
            <Link className="font-semibold text-[var(--brand)]" to={`/sections/${s.assignmentId.sectionId}/assignments/${s.assignmentId._id}`}>Open</Link>
          ) },
        ]}
      />
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </div>
  );
}
