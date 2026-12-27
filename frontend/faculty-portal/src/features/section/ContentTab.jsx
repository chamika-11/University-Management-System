import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, EntityFormModal, ErrorState, FileUpload, LessonBody, Modal, Spinner,
  fileUrl, parseError, useAction, useApi, useToast,
} from '@ulms/shared-ui';
import { content } from '../../api/faculty';
import { keys } from '../../hooks/useTeaching';

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || new Date(a.createdAt) - new Date(b.createdAt);
const CONTENT_TYPES = [
  { value: 'TEXT', label: 'Reading (Markdown)' },
  { value: 'VIDEO', label: 'Video (YouTube or file link)' },
  { value: 'DOCUMENT', label: 'Document / slides' },
];

/** Moves item `index` by `delta` and returns the PATCH calls needed so `order` matches positions. */
function reorder(list, index, delta, update) {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return Promise.all(next.map((x, i) => (x.order === i ? null : update({ id: x._id, order: i }))).filter(Boolean));
}

function LessonForm({ open, onClose, initial, onSubmit, loading }) {
  const api = useApi();
  return (
    <EntityFormModal
      open={open}
      onClose={onClose}
      title={initial?._id ? 'Edit lesson' : 'New lesson'}
      size="lg"
      loading={loading}
      initial={initial || { contentType: 'TEXT' }}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'contentType', label: 'Type', type: 'select', required: true, options: CONTENT_TYPES },
        { name: 'content', label: 'Lesson text (Markdown)', type: 'textarea', rows: 10 },
        {
          name: 'fileUrl', label: 'Link or attached file', type: 'custom', full: true,
          hint: 'Paste a link (for example a YouTube URL) or upload a file of up to 10 MB.',
          validate: (v) => (v && !/^https?:\/\//.test(v) ? 'Enter a full https:// link' : null),
          render: (value, set) => (
            <div className="space-y-2">
              <input className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm" placeholder="https://…" value={value} onChange={(e) => set(e.target.value)} />
              <FileUpload label="Upload a file instead" onUploaded={(f) => set(`${api.defaults.baseURL}${fileUrl(f)}`)} />
            </div>
          ),
        },
        { name: 'durationMin', label: 'Duration (minutes)', type: 'number', min: 0, step: 1 },
        ...(initial?._id ? [] : [{ name: 'isPublished', label: 'Publish now (students are notified)', type: 'checkbox' }]),
      ]}
      onSubmit={(v) => onSubmit({ ...v, fileUrl: v.fileUrl || (initial?._id ? null : undefined) })}
    />
  );
}

function ModuleCard({ mod, index, count, onMove, onEdit, onDelete }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: keys.module(mod._id), queryFn: () => content.module(mod._id) });
  const lessons = [...(q.data?.lessons || [])].sort(byOrder);
  const [form, setForm] = useState(null);
  const [preview, setPreview] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const invalidate = [keys.module(mod._id), ['content', 'progress']];
  const save = useAction(
    (v) => (v._id ? content.updateLesson({ id: v._id, title: v.title, content: v.content, contentType: v.contentType, fileUrl: v.fileUrl, durationMin: v.durationMin }) : content.createLesson({ ...v, moduleId: mod._id, order: lessons.length })),
    { invalidate, success: 'Lesson saved', onSuccess: () => setForm(null) },
  );
  const publish = useAction(content.publishLesson, { invalidate, success: (l) => (l.isPublished ? 'Lesson published' : 'Lesson hidden from students') });
  const remove = useAction(content.deleteLesson, { invalidate, success: 'Lesson deleted', onSuccess: () => setDeleting(null) });
  const move = async (i, d) => {
    try {
      await reorder(lessons, i, d, content.updateLesson);
      await qc.invalidateQueries({ queryKey: keys.module(mod._id) });
    } catch (e) {
      toast.error(parseError(e));
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">Module {index + 1}</div>
          <h3 className="text-lg font-semibold text-[var(--brand-strong)]">{mod.title}</h3>
          {mod.description && <p className="mt-1 text-sm text-[var(--text-muted)]">{mod.description}</p>}
        </div>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" aria-label="Move module up" disabled={index === 0} onClick={() => onMove(index, -1)}>↑</Button>
          <Button size="sm" variant="ghost" aria-label="Move module down" disabled={index === count - 1} onClick={() => onMove(index, 1)}>↓</Button>
          <Button size="sm" variant="ghost" onClick={onEdit}>Edit</Button>
          <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={onDelete}>Delete</Button>
          <Button size="sm" onClick={() => setForm({})}>Add lesson</Button>
        </div>
      </div>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState message={parseError(q.error)} onRetry={q.refetch} /> : lessons.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--text-muted)]">No lessons yet.</p>
      ) : (
        <ol className="mt-4 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
          {lessons.map((l, i) => (
            <li key={l._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <button type="button" className="min-w-0 text-left" onClick={() => setPreview(l)}>
                <div className="font-semibold">{i + 1}. {l.title}</div>
                <div className="text-xs text-[var(--text-muted)]">{l.contentType.toLowerCase()}{l.durationMin ? ` · ${l.durationMin} min` : ''}</div>
              </button>
              <div className="flex flex-wrap items-center gap-1">
                <Badge tone={l.isPublished ? 'success' : 'default'}>{l.isPublished ? 'Published' : 'Draft'}</Badge>
                <Button size="sm" variant="ghost" aria-label="Move lesson up" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button size="sm" variant="ghost" aria-label="Move lesson down" disabled={i === lessons.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button size="sm" variant="secondary" loading={publish.isPending && publish.variables?.id === l._id} onClick={() => publish.mutate({ id: l._id, isPublished: !l.isPublished })}>
                  {l.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setForm(l)}>Edit</Button>
                <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={() => setDeleting(l)}>Delete</Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <LessonForm open={!!form} onClose={() => setForm(null)} initial={form} loading={save.isPending} onSubmit={(v) => save.mutate({ ...v, _id: form?._id })} />
      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title} size="lg"><LessonBody lesson={preview} /></Modal>
      <ConfirmDialog open={!!deleting} title="Delete lesson?" message={`“${deleting?.title}” and its completion records will be removed.`} danger confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} onCancel={() => setDeleting(null)} />
    </Card>
  );
}

export default function ContentTab({ courseId }) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: keys.modules(courseId), queryFn: () => content.modules(courseId) });
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const modules = [...(q.data || [])].sort(byOrder);
  const invalidate = [keys.modules(courseId)];
  const save = useAction(
    (v) => (v._id ? content.updateModule({ id: v._id, title: v.title, description: v.description }) : content.createModule({ courseId, title: v.title, description: v.description, order: modules.length })),
    { invalidate, success: 'Module saved', onSuccess: () => setForm(null) },
  );
  const remove = useAction(content.deleteModule, { invalidate, success: 'Module deleted', onSuccess: () => setDeleting(null) });
  const move = async (i, d) => {
    try {
      await reorder(modules, i, d, content.updateModule);
      await qc.invalidateQueries({ queryKey: keys.modules(courseId) });
    } catch (e) {
      toast.error(parseError(e));
    }
  };

  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-muted)]">Modules are shared by every section of this course. Students only see published lessons.</p>
        <Button onClick={() => setForm({})}>New module</Button>
      </div>
      {modules.length === 0 ? <EmptyState title="No modules yet" message="Create a module, then add lessons to it." /> : modules.map((m, i) => (
        <ModuleCard key={m._id} mod={m} index={i} count={modules.length} onMove={move} onEdit={() => setForm(m)} onDelete={() => setDeleting(m)} />
      ))}
      <EntityFormModal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?._id ? 'Edit module' : 'New module'}
        initial={form || {}}
        loading={save.isPending}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]}
        onSubmit={(v) => save.mutate({ ...v, _id: form?._id })}
      />
      <ConfirmDialog open={!!deleting} title="Delete module?" message={`“${deleting?.title}” and all of its lessons will be hidden from students.`} danger confirmLabel="Delete" loading={remove.isPending} onConfirm={() => remove.mutate(deleting._id)} onCancel={() => setDeleting(null)} />
    </div>
  );
}
