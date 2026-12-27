import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, ProgressBar, Spinner, StatCard, Table, parseError } from '@ulms/shared-ui';
import { content } from '../../api/faculty';
import { keys, useStudentNames } from '../../hooks/useTeaching';

export default function ProgressTab({ sectionId, courseId }) {
  const q = useQuery({ queryKey: keys.progress(courseId, sectionId), queryFn: () => content.classProgress(courseId, sectionId) });
  const students = q.data?.students || [];
  const names = useStudentNames(students.map((s) => s.studentId));
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;
  const avg = students.length ? Math.round(students.reduce((a, s) => a + s.percent, 0) / students.length) : 0;
  const done = students.filter((s) => s.percent === 100).length;
  const rows = [...students].sort((a, b) => a.percent - b.percent);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Published lessons" value={q.data.totalLessons} />
        <StatCard label="Average completion" value={`${avg}%`} accent />
        <StatCard label="Finished everything" value={`${done}/${students.length}`} />
      </div>
      <Table
        rows={rows}
        rowKey="studentId"
        emptyMessage="No students yet."
        columns={[
          { key: 'name', label: 'Student (least progress first)', render: (s) => names.name(s.studentId) },
          { key: 'done', label: 'Lessons done', render: (s) => `${s.completedLessons}/${q.data.totalLessons}` },
          { key: 'pct', label: 'Completion', render: (s) => <div className="w-48"><ProgressBar value={s.percent} label="Complete" /></div> },
        ]}
      />
    </div>
  );
}
