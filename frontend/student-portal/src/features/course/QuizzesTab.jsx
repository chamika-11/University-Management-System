import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, EmptyState, QueryState, formatDateTime } from '@ulms/shared-ui';
import { quizzes } from '../../api/student';
import { keys } from '../../hooks/useStudent';

export const quizState = (q, now = Date.now()) => {
  if (q.opensAt && new Date(q.opensAt) > now) return { label: `Opens ${formatDateTime(q.opensAt)}`, tone: 'default', open: false };
  if (q.closesAt && new Date(q.closesAt) < now) return { label: 'Closed', tone: 'default', open: false };
  return { label: q.closesAt ? `Open until ${formatDateTime(q.closesAt)}` : 'Open', tone: 'success', open: true };
};

export default function QuizzesTab({ sectionId }) {
  const q = useQuery({ queryKey: keys.quizzes(sectionId), queryFn: () => quizzes.list(sectionId) });
  return (
    <QueryState query={q} isEmpty={(d) => !d.items.length} empty={<EmptyState title="No quizzes" />}>
      {(d) => (
        <ul className="space-y-3">
          {d.items.map((z) => {
            const st = quizState(z);
            return (
              <li key={z._id}>
                <Link to={`/courses/${sectionId}/quizzes/${z._id}`} className="block rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:border-[var(--brand)]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[var(--brand-strong)]">{z.title}</div>
                      <div className="text-sm text-[var(--text-muted)]">
                        {z.questions?.length} questions · {z.totalMarks ?? '—'} marks · {z.timeLimitMin ? `${z.timeLimitMin} min` : 'untimed'} · {z.maxAttempts} {z.maxAttempts === 1 ? 'attempt' : 'attempts'}
                      </div>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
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
