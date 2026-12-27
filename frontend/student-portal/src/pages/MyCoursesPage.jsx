import React from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { Card, EmptyState, PageHeader, ProgressBar, QueryState } from '@ulms/shared-ui';
import { learning } from '../api/student';
import { courseOf, idOf, keys, useMyEnrollments } from '../hooks/useStudent';

export default function MyCoursesPage() {
  const q = useMyEnrollments();
  const progress = useQueries({
    queries: q.active.map((e) => {
      const cid = idOf(courseOf(e.sectionId));
      return { queryKey: keys.progress(cid), queryFn: () => learning.progress(cid), enabled: !!cid };
    }),
  });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learning" title="My courses" description="Courses you are enrolled in this term." />
      <QueryState query={q} isEmpty={() => !q.active.length} empty={<EmptyState title="No courses yet" message="Enroll from the course catalog." action={<Link className="font-semibold text-[var(--brand)]" to="/catalog">Open catalog</Link>} />}>
        {() => (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {q.active.map((e, i) => {
              const c = courseOf(e.sectionId);
              const p = progress[i]?.data;
              return (
                <Link key={e._id} to={`/courses/${idOf(e.sectionId)}`}>
                  <Card className="h-full p-5 transition hover:-translate-y-0.5">
                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">{c?.code} · Section {e.sectionId.sectionCode}</div>
                    <h3 className="mt-1 text-lg font-semibold text-[var(--brand-strong)]">{c?.title}</h3>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{c?.credits} credits · {String(e.sectionId.deliveryMode || '').replace('_', ' ').toLowerCase()}</p>
                    <div className="mt-4">
                      <ProgressBar value={p?.percent || 0} label={p ? `${p.completedLessons}/${p.totalLessons} lessons` : 'Progress'} />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </QueryState>
    </div>
  );
}
