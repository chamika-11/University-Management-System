import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Button, Card, EntityFormModal, ErrorState, Markdown, PageHeader, Pagination, Spinner, StatCard, StatusBadge, Table,
  downloadFile, formatDateTime, parseError, useAction, useApi,
} from '@ulms/shared-ui';
import { assignments } from '../api/faculty';
import { keys, useRoster } from '../hooks/useTeaching';

export default function SubmissionsPage() {
  const api = useApi();
  const { sectionId, assignmentId } = useParams();
  const [page, setPage] = useState(1);
  const [grading, setGrading] = useState(null);
  const a = useQuery({ queryKey: ['assignments', 'detail', assignmentId], queryFn: () => assignments.get(assignmentId) });
  const subs = useQuery({ queryKey: [...keys.submissions(assignmentId), page], queryFn: () => assignments.submissions(assignmentId, { page, limit: 50 }), placeholderData: (p) => p });
  const roster = useRoster(sectionId);
  const grade = useAction(assignments.grade, {
    invalidate: [keys.submissions(assignmentId), keys.pending],
    success: 'Grade saved. The student is notified.',
    onSuccess: () => setGrading(null),
  });

  if (a.isPending) return <Spinner />;
  if (a.isError) return <ErrorState message={parseError(a.error)} onRetry={a.refetch} />;
  const assignment = a.data;
  const rows = subs.data?.items || [];
  const total = subs.data?.pagination?.total ?? rows.length;
  const graded = rows.filter((s) => s.status === 'GRADED').length;
  const submitted = new Set(rows.map((s) => s.studentId));
  const missing = roster.students.filter((e) => !submitted.has(e.studentId));

  return (
    <div className="space-y-6">
      <Link to={`/sections/${sectionId}?tab=assignments`} className="text-sm font-semibold text-[var(--brand)]">← Assignments</Link>
      <PageHeader eyebrow="Assignment" title={assignment.title} description={`Due ${formatDateTime(assignment.dueDate)} · out of ${assignment.maxMarks}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Submissions" value={`${total}/${roster.students.length || '—'}`} accent />
        <StatCard label="Graded (this page)" value={`${graded}/${rows.length}`} />
        <StatCard label="Late" value={rows.filter((s) => s.isLate).length} />
      </div>
      <Card className="p-5"><Markdown>{assignment.description}</Markdown></Card>
      <Table
        loading={subs.isPending}
        rows={rows}
        emptyMessage="No submissions yet."
        columns={[
          { key: 'student', label: 'Student', render: (s) => <span className="font-semibold">{roster.name(s.studentId)}</span> },
          { key: 'at', label: 'Submitted', render: (s) => <>{formatDateTime(s.submittedAt)} {s.isLate && <Badge tone="danger">late</Badge>}</> },
          { key: 'status', label: 'Status', render: (s) => <StatusBadge status={s.status} /> },
          { key: 'marks', label: 'Marks', render: (s) => (s.marksObtained == null ? '—' : `${s.marksObtained}/${assignment.maxMarks}`) },
          { key: 'act', label: '', render: (s) => (
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="ghost" onClick={() => downloadFile(api, s.fileUrl, `${roster.regNo(s.studentId) || s.studentId}-${assignment.title}`)}>Download</Button>
              <Button size="sm" variant={s.status === 'GRADED' ? 'secondary' : 'primary'} onClick={() => setGrading(s)}>{s.status === 'GRADED' ? 'Regrade' : 'Grade'}</Button>
            </div>
          ) },
        ]}
      />
      <Pagination pagination={subs.data?.pagination} onPageChange={setPage} />
      {missing.length > 0 && page === 1 && subs.data?.pagination?.totalPages <= 1 && (
        <Card className="p-5">
          <h3 className="font-semibold">Not submitted ({missing.length})</h3>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{missing.map((e) => roster.name(e.studentId)).join(', ')}</p>
        </Card>
      )}
      <EntityFormModal
        open={!!grading}
        onClose={() => setGrading(null)}
        title={grading ? `Grade ${roster.name(grading.studentId)}` : ''}
        loading={grade.isPending}
        submitLabel="Save grade"
        initial={{ marksObtained: grading?.marksObtained ?? '', feedback: grading?.feedback || '' }}
        fields={[
          { name: 'marksObtained', label: `Marks (out of ${assignment.maxMarks})`, type: 'number', required: true, min: 0, max: assignment.maxMarks },
          { name: 'feedback', label: 'Feedback', type: 'textarea', rows: 6 },
        ]}
        onSubmit={(v) => grade.mutate({ submissionId: grading._id, marksObtained: v.marksObtained, feedback: v.feedback || '' })}
      />
    </div>
  );
}
