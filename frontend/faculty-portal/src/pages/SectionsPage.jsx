import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, Checkbox, EmptyState, PageHeader, QueryState, StatusBadge } from '@ulms/shared-ui';
import { sections } from '../api/faculty';
import { courseOf } from '../hooks/useTeaching';

export default function SectionsPage() {
  const [all, setAll] = useState(false);
  const q = useQuery({ queryKey: ['sections', 'mine', { all }], queryFn: () => sections.mine(all ? { all: 'true' } : undefined) });
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="My sections"
        description={all ? 'Every section you have taught.' : 'Sections assigned to you this semester.'}
        actions={<Checkbox label="Include past semesters" checked={all} onChange={(e) => setAll(e.target.checked)} />}
      />
      <QueryState query={q} isEmpty={(d) => !d?.length} empty={<EmptyState title="No sections" message="Sections appear here once an administrator assigns you to them." />}>
        {(list) => (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => {
              const c = courseOf(s);
              return (
                <Link key={s._id} to={`/sections/${s._id}`}>
                  <Card className="h-full p-5 transition hover:-translate-y-0.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">{c?.code} · Sec {s.sectionCode}</div>
                        <h3 className="mt-1 text-lg font-semibold text-[var(--brand-strong)]">{c?.title}</h3>
                      </div>
                      <StatusBadge status={s.semesterId?.status} />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <Badge>{s.enrolled}/{s.capacity} enrolled</Badge>
                      {s.waitlisted > 0 && <Badge tone="warning">{s.waitlisted} waitlisted</Badge>}
                      <Badge tone="brand">{String(s.deliveryMode).replace('_', ' ').toLowerCase()}</Badge>
                      {s.room && s.room !== 'TBD' && <Badge>{s.room}</Badge>}
                    </div>
                    <p className="mt-3 text-sm text-[var(--text-muted)]">{s.semesterId?.name}</p>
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
