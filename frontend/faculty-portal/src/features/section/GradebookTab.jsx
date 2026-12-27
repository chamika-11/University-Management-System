import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, ErrorState, Input, Spinner, StatCard, Table, formatNumber, parseError, useAction, useToast } from '@ulms/shared-ui';
import { grades } from '../../api/faculty';
import { keys, semesterIdOf, useRoster } from '../../hooks/useTeaching';

/**
 * Final course marks (0–100) for every student in the section. Unpublished
 * grades can be edited freely; publishing is done by the registrar, after
 * which changes go through appeals.
 */
export default function GradebookTab({ section, sectionId, courseId }) {
  const toast = useToast();
  const roster = useRoster(sectionId);
  const q = useQuery({ queryKey: keys.grades(sectionId), queryFn: () => grades.section(sectionId) });
  const [draft, setDraft] = useState({});
  const byStudent = useMemo(() => Object.fromEntries((q.data || []).map((g) => [g.studentId, g])), [q.data]);
  const save = useAction(grades.bulk, {
    invalidate: [keys.grades(sectionId)],
    onSuccess: (res) => {
      setDraft({});
      if (res.errors?.length) toast.error(`${res.saved.length} saved, ${res.errors.length} failed: ${res.errors.map((e) => `${roster.name(e.studentId)} (${e.message})`).join('; ')}`);
      else toast.success(`${res.saved.length} grades saved`);
    },
  });

  if (q.isPending || roster.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  const changed = Object.entries(draft).filter(([id, v]) => v !== '' && Number(v) !== byStudent[id]?.marks);
  const invalid = changed.some(([, v]) => Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100);
  const all = q.data || [];
  const avg = all.length ? all.reduce((s, g) => s + g.marks, 0) / all.length : null;
  const published = all.filter((g) => g.isPublished).length;

  const onSave = () => save.mutate({
    sectionId,
    courseId,
    semesterId: semesterIdOf(section),
    grades: changed.map(([studentId, v]) => ({ studentId, marks: Number(v) })),
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Graded" value={`${all.length}/${roster.students.length}`} accent />
        <StatCard label="Class average" value={avg == null ? '—' : formatNumber(avg, 1)} />
        <StatCard label="Published" value={published} detail="Published grades change only through appeals." />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-muted)]">Enter final marks out of 100. Letter grades are calculated when you save.</p>
        <div className="flex gap-2">
          {changed.length > 0 && <Button variant="ghost" onClick={() => setDraft({})}>Discard</Button>}
          <Button disabled={!changed.length || invalid} loading={save.isPending} onClick={onSave}>Save {changed.length || ''} {changed.length === 1 ? 'grade' : 'grades'}</Button>
        </div>
      </div>
      <Table
        rows={roster.students}
        rowKey="studentId"
        emptyMessage="No students enrolled."
        columns={[
          { key: 'name', label: 'Student', render: (e) => <><div className="font-semibold">{roster.name(e.studentId)}</div><div className="text-xs text-[var(--text-muted)]">{roster.regNo(e.studentId)}</div></> },
          { key: 'marks', label: 'Marks', render: (e) => {
            const g = byStudent[e.studentId];
            const v = draft[e.studentId] ?? (g ? String(g.marks) : '');
            const bad = v !== '' && (Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100);
            return (
              <Input
                type="number" min={0} max={100} step="any" className={`w-24 ${bad ? 'border-red-400' : ''}`}
                aria-label={`Marks for ${roster.name(e.studentId)}`} aria-invalid={bad}
                value={v} disabled={g?.isPublished}
                onChange={(ev) => setDraft((d) => ({ ...d, [e.studentId]: ev.target.value }))}
              />
            );
          } },
          { key: 'letter', label: 'Grade', render: (e) => { const g = byStudent[e.studentId]; return g ? `${g.letterGrade} (${g.gradePoints})` : '—'; } },
          { key: 'state', label: '', render: (e) => {
            const g = byStudent[e.studentId];
            if (!g) return <Badge>not graded</Badge>;
            return g.isPublished ? <Badge tone="success">published</Badge> : <Badge tone="warning">draft</Badge>;
          } },
        ]}
      />
    </div>
  );
}
