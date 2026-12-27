import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, ConfirmDialog, EntityFormModal, Table, formatDateTime, toDateTimeLocal, useAction } from '@ulms/shared-ui';
import { assignments } from '../../api/faculty';
import { keys } from '../../hooks/useTeaching';

export default function AssignmentsTab({ sectionId }) {
  const q = useQuery({ queryKey: keys.assignments(sectionId), queryFn: () => assignments.list(sectionId) });
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const invalidate = [keys.assignments(sectionId)];
  const save = useAction(
    ({ _id, ...v }) => (_id ? assignments.update({ id: _id, ...v }) : assignments.create({ sectionId, ...v })),
    { invalidate, success: 'Assignment saved', onSuccess: () => setForm(null) },
  );
  const remove = useAction(assignments.remove, { invalidate, success: 'Assignment deleted', onSuccess: () => setDeleting(null) });
  const rows = [...(q.data?.items || [])].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setForm({})}>New assignment</Button></div>
      <Table
        loading={q.isPending}
        rows={rows}
        emptyMessage="No assignments yet."
        columns={[
          { key: 'title', label: 'Title', render: (a) => <Link className="font-semibold text-[var(--brand)]" to={`/sections/${sectionId}/assignments/${a._id}`}>{a.title}</Link> },
          { key: 'due', label: 'Due', render: (a) => <span className={new Date(a.dueDate) < new Date() ? 'text-[var(--text-muted)]' : ''}>{formatDateTime(a.dueDate)}</span> },
          { key: 'max', label: 'Max marks', render: (a) => a.maxMarks },
          { key: 'act', label: '', render: (a) => (
            <div className="flex justify-end gap-1">
              <Button as={Link} size="sm" variant="secondary" to={`/sections/${sectionId}/assignments/${a._id}`}>Submissions</Button>
              <Button size="sm" variant="ghost" onClick={() => setForm({ ...a, dueDate: toDateTimeLocal(a.dueDate) })}>Edit</Button>
              <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={() => setDeleting(a)}>Delete</Button>
            </div>
          ) },
        ]}
      />
      <EntityFormModal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?._id ? 'Edit assignment' : 'New assignment'}
        size="lg"
        initial={form || {}}
        loading={save.isPending}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'dueDate', label: 'Due', type: 'datetime', required: true },
          { name: 'maxMarks', label: 'Max marks', type: 'number', required: true, min: 1 },
          { name: 'description', label: 'Instructions (Markdown)', type: 'textarea', required: true, rows: 8 },
        ]}
        onSubmit={(v) => save.mutate({ _id: form?._id, title: v.title, description: v.description, maxMarks: v.maxMarks, dueDate: new Date(v.dueDate).toISOString() })}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete assignment?"
        message="Assignments that already have submissions cannot be deleted."
        danger
        confirmLabel="Delete"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(deleting._id)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
