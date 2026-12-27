import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Button, Card, ErrorState, FileUpload, Markdown, PageHeader, Spinner,
  downloadFile, fileUrl, formatDateTime, formatRelative, parseError, useAction, useApi,
} from '@ulms/shared-ui';
import { assignments } from '../api/student';
import { keys } from '../hooks/useStudent';

export default function AssignmentPage() {
  const api = useApi();
  const { sectionId, assignmentId } = useParams();
  const [file, setFile] = useState(null);
  const a = useQuery({ queryKey: keys.assignment(assignmentId), queryFn: () => assignments.get(assignmentId) });
  const mine = useQuery({ queryKey: keys.mySubmission(assignmentId), queryFn: () => assignments.mySubmission(assignmentId) });
  const submit = useAction(assignments.submit, {
    invalidate: [keys.mySubmission(assignmentId), ['assignments', 'mine', 'all']],
    success: 'Submitted. Your instructor has been notified.',
    onSuccess: () => setFile(null),
  });

  if (a.isPending || mine.isPending) return <Spinner />;
  if (a.isError) return <ErrorState message={parseError(a.error)} onRetry={a.refetch} />;
  const asg = a.data;
  const sub = mine.data;
  const late = new Date() > new Date(asg.dueDate);

  return (
    <div className="space-y-5">
      <Link to={`/courses/${sectionId}?tab=assignments`} className="text-sm font-semibold text-[var(--brand)]">← Assignments</Link>
      <PageHeader eyebrow="Assignment" title={asg.title} description={`Due ${formatDateTime(asg.dueDate)} (${formatRelative(asg.dueDate)}) · ${asg.maxMarks} marks`} />
      <Card className="p-5"><Markdown>{asg.description}</Markdown></Card>

      <Card className="space-y-4 p-5">
        <h3 className="text-lg font-semibold">Your work</h3>
        {sub ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone={sub.status === 'GRADED' ? 'success' : 'brand'}>{sub.status === 'GRADED' ? 'Graded' : 'Submitted'}</Badge>
              {sub.isLate && <Badge tone="danger">Late</Badge>}
              <span className="text-[var(--text-muted)]">on {formatDateTime(sub.submittedAt)}</span>
              <Button size="sm" variant="ghost" onClick={() => downloadFile(api, sub.fileUrl, asg.title)}>Download my file</Button>
            </div>
            {sub.status === 'GRADED' && (
              <div className="rounded-2xl bg-[var(--surface-soft)] p-4">
                <div className="text-3xl font-semibold text-[var(--brand-strong)]">{sub.marksObtained}<span className="text-base text-[var(--text-muted)]"> / {asg.maxMarks}</span></div>
                {sub.feedback ? <div className="mt-2"><Markdown>{sub.feedback}</Markdown></div> : <p className="mt-2 text-sm text-[var(--text-muted)]">No written feedback.</p>}
              </div>
            )}
            <p className="text-xs text-[var(--text-muted)]">Each assignment accepts one submission. Contact your instructor if you need to replace it.</p>
          </>
        ) : (
          <>
            {late && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">The deadline has passed. You can still submit, but it will be marked late.</p>}
            <FileUpload label={file ? 'Choose a different file' : 'Choose your file'} onUploaded={setFile} />
            {file && <p className="text-sm">Ready to submit: <span className="font-semibold">{file.originalName || file.filename || 'uploaded file'}</span></p>}
            <Button disabled={!file} loading={submit.isPending} onClick={() => submit.mutate({ id: assignmentId, fileUrl: fileUrl(file) })}>Submit assignment</Button>
          </>
        )}
      </Card>
    </div>
  );
}
