import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EntityFormModal, PageHeader, StatCard, StatusBadge, Table, formatDate, formatNumber, useAction, useAuth } from '@ulms/shared-ui';
import { grades } from '../api/student';
import { keys, useCourseMap } from '../hooks/useStudent';

export default function GradesPage() {
  const { user } = useAuth();
  const courses = useCourseMap();
  const list = useQuery({ queryKey: keys.grades, queryFn: () => grades.mine() });
  const gpa = useQuery({ queryKey: [...keys.grades, 'gpa'], queryFn: () => grades.gpa(user.id) });
  const appeals = useQuery({ queryKey: keys.appeals, queryFn: grades.appeals });
  const [appealing, setAppealing] = useState(null);
  const file = useAction(grades.appeal, { invalidate: [keys.appeals], success: 'Appeal filed. Your instructor will review it.', onSuccess: () => setAppealing(null) });
  const openAppeal = new Set((appeals.data || []).filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).map((a) => String(a.gradeId?._id ?? a.gradeId)));
  const course = (id) => courses[String(id)];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learning" title="Grades & transcript" description="Published final grades. Grades appear here after the registrar publishes them." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="CGPA" value={gpa.data ? formatNumber(gpa.data.cgpa, 2) : '—'} detail={`scale of ${gpa.data?.scale ?? 10}`} accent />
        <StatCard label="Credits earned" value={gpa.data?.totalCredits ?? '—'} />
        <StatCard label="Published grades" value={list.data?.items.length ?? '—'} />
      </div>
      <Table
        loading={list.isPending}
        rows={list.data?.items || []}
        emptyMessage="No published grades yet."
        columns={[
          { key: 'course', label: 'Course', render: (g) => { const c = course(g.courseId); return c ? <><div className="font-semibold">{c.code}</div><div className="text-xs text-[var(--text-muted)]">{c.title}</div></> : g.courseId; } },
          { key: 'marks', label: 'Marks', render: (g) => g.marks },
          { key: 'grade', label: 'Grade', render: (g) => <Badge tone={g.letterGrade === 'F' ? 'danger' : 'success'}>{g.letterGrade}</Badge> },
          { key: 'points', label: 'Points', render: (g) => g.gradePoints },
          { key: 'pub', label: 'Published', render: (g) => formatDate(g.publishedAt) },
          { key: 'act', label: '', render: (g) => (openAppeal.has(String(g._id)) ? <Badge tone="warning">Appeal pending</Badge> : <Button size="sm" variant="ghost" onClick={() => setAppealing(g)}>Appeal</Button>) },
        ]}
      />
      {(gpa.data?.semesters || []).length > 0 && (
        <Card className="p-5">
          <h3 className="font-semibold">By semester</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {gpa.data.semesters.map((s, i) => (
              <li key={s.semesterId} className="rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
                <div className="text-[var(--text-muted)]">Semester {i + 1}</div>
                <div className="text-xl font-semibold">{formatNumber(s.sgpa, 2)} SGPA</div>
                <div className="text-xs text-[var(--text-muted)]">{s.creditsEarned} credits</div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="p-5">
        <h3 className="font-semibold">My appeals</h3>
        {!(appeals.data || []).length ? <p className="mt-2 text-sm text-[var(--text-muted)]">No appeals filed.</p> : (
          <ul className="mt-3 space-y-2">
            {appeals.data.map((a) => (
              <li key={a._id} className="rounded-2xl border border-[var(--border)] p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{course(a.gradeId?.courseId)?.code || 'Course'} · filed {formatDate(a.createdAt)}</span>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-1 text-[var(--text-muted)]">{a.reason}</p>
                {a.facultyNotes && <p className="mt-1"><span className="font-semibold">Instructor:</span> {a.facultyNotes}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <EntityFormModal
        open={!!appealing}
        onClose={() => setAppealing(null)}
        title={`Appeal ${course(appealing?.courseId)?.code || ''} grade`}
        submitLabel="File appeal"
        loading={file.isPending}
        fields={[{ name: 'reason', label: 'Why should this grade be reviewed?', type: 'textarea', required: true, rows: 6, validate: (v) => (v && v.trim().length < 10 ? 'Please give a little more detail' : null) }]}
        onSubmit={(v) => file.mutate({ gradeId: appealing._id, reason: v.reason.trim() })}
      />
    </div>
  );
}
