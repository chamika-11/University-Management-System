import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, Select, Spinner, parseError, useDebounce } from '@ulms/shared-ui';
import { catalog } from '../api/student';
import { idOf, useMyEnrollments } from '../hooks/useStudent';

const TYPES = ['CORE', 'ELECTIVE', 'LAB', 'PROJECT'];

export default function CatalogPage() {
  const [text, setText] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounce(text.trim(), 300);
  const params = search ? { search } : { page, limit: 24, ...(departmentId ? { departmentId } : {}), ...(type ? { type } : {}) };
  const q = useQuery({ queryKey: ['catalog', 'courses', params], queryFn: () => catalog.courses(params), placeholderData: (p) => p });
  const depts = useQuery({ queryKey: ['catalog', 'departments'], queryFn: catalog.departments, staleTime: 10 * 60_000 });
  const { active } = useMyEnrollments();
  const enrolledCourses = new Set(active.map((e) => idOf(e.sectionId?.courseId)));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Registration" title="Course catalog" description="Browse courses, read the syllabus and enroll in a section." />
      <Card className="grid gap-3 p-4 sm:grid-cols-[1fr_220px_160px]">
        <Input aria-label="Search courses" placeholder="Search by code or title" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} />
        <Select aria-label="Department" disabled={!!search} value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }} placeholder="All departments" options={(depts.data || []).map((d) => ({ value: d._id, label: d.name }))} />
        <Select aria-label="Type" disabled={!!search} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} placeholder="Any type" options={TYPES.map((t) => ({ value: t, label: t.toLowerCase() }))} />
      </Card>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState message={parseError(q.error)} onRetry={q.refetch} /> : q.data.items.length === 0 ? <EmptyState title="No courses found" /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.items.map((c) => (
            <Link key={c._id} to={`/catalog/${c._id}`}>
              <Card className="h-full p-5 transition hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">{c.code}</span>
                  {enrolledCourses.has(String(c._id)) && <Badge tone="success">Enrolled</Badge>}
                </div>
                <h3 className="mt-1 text-lg font-semibold text-[var(--brand-strong)]">{c.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm text-[var(--text-muted)]">{c.description}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge>{c.credits} credits</Badge><Badge tone="brand">{String(c.type).toLowerCase()}</Badge><Badge>{String(c.level).toLowerCase()}</Badge></div>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </div>
  );
}
