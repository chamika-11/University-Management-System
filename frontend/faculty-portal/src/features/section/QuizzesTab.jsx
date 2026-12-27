import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Table, formatDateTime } from '@ulms/shared-ui';
import { quizzes } from '../../api/faculty';
import { keys } from '../../hooks/useTeaching';

export const quizWindow = (q) => {
  const now = Date.now();
  if (!q.isPublished) return { label: 'Draft', tone: 'default' };
  if (q.opensAt && new Date(q.opensAt) > now) return { label: 'Scheduled', tone: 'warning' };
  if (q.closesAt && new Date(q.closesAt) < now) return { label: 'Closed', tone: 'default' };
  return { label: 'Open', tone: 'success' };
};

export default function QuizzesTab({ sectionId }) {
  const q = useQuery({ queryKey: keys.quizzes(sectionId), queryFn: () => quizzes.list(sectionId) });
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button as={Link} to={`/sections/${sectionId}/quizzes/new`}>New quiz</Button></div>
      <Table
        loading={q.isPending}
        rows={q.data?.items || []}
        emptyMessage="No quizzes yet."
        columns={[
          { key: 'title', label: 'Quiz', render: (z) => <Link className="font-semibold text-[var(--brand)]" to={`/sections/${sectionId}/quizzes/${z._id}`}>{z.title}</Link> },
          { key: 'status', label: 'Status', render: (z) => { const w = quizWindow(z); return <Badge tone={w.tone}>{w.label}</Badge>; } },
          { key: 'q', label: 'Questions', render: (z) => z.questions?.length ?? '—' },
          { key: 'limit', label: 'Time limit', render: (z) => (z.timeLimitMin ? `${z.timeLimitMin} min` : 'None') },
          { key: 'att', label: 'Attempts', render: (z) => z.maxAttempts },
          { key: 'window', label: 'Window', render: (z) => [z.opensAt && `from ${formatDateTime(z.opensAt)}`, z.closesAt && `until ${formatDateTime(z.closesAt)}`].filter(Boolean).join(' ') || 'Always' },
        ]}
      />
    </div>
  );
}
