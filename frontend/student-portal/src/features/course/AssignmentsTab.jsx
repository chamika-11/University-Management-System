import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, EmptyState, QueryState, formatDateTime, formatRelative } from '@ulms/shared-ui';
import { assignments } from '../../api/student';
import { keys } from '../../hooks/useStudent';

export default function AssignmentsTab({ sectionId }) {
  const q = useQuery({ queryKey: keys.assignments(sectionId), queryFn: () => assignments.list(sectionId) });
  const mine = useQuery({ queryKey: ['assignments', 'mine', 'all'], queryFn: () => assignments.mySubmissions({ limit: 100 }) });
  const subBy = Object.fromEntries((mine.data?.items || []).map((s) => [String(s.assignmentId?._id ?? s.assignmentId), s]));
  return (
    <QueryState query={q} isEmpty={(d) => !d.items.length} empty={<EmptyState title="No assignments" />}>
      {(d) => (
        <ul className="space-y-3">
          {[...d.items].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).map((a) => {
            const s = subBy[a._id];
            const overdue = !s && new Date(a.dueDate) < new Date();
            return (
              <li key={a._id}>
                <Link to={`/courses/${sectionId}/assignments/${a._id}`} className="block rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:border-[var(--brand)]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--brand-strong)]">{a.title}</div>
                      <div className="text-sm text-[var(--text-muted)]" title={formatDateTime(a.dueDate)}>Due {formatDateTime(a.dueDate)} · {formatRelative(a.dueDate)}</div>
                    </div>
                    {s ? (s.status === 'GRADED' ? <Badge tone="success">{s.marksObtained}/{a.maxMarks}</Badge> : <Badge tone="brand">Submitted</Badge>) : overdue ? <Badge tone="danger">Missing</Badge> : <Badge tone="warning">To do</Badge>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </QueryState>
  );
}
