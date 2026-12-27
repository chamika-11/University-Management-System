import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { Button } from './ui/Button';
import { Spinner, ErrorState } from './ui/basics';
import { useToast } from './ui/overlays';
import { Input, Textarea } from './forms/fields';
import { parseError } from '../utils/errorParser';
import { formatDateTime } from '../utils/formatters';

const empty = { topics: [], learningOutcomes: [], textbooks: [], assessmentBreakdown: [] };

// Defined at module level so React keeps the inputs mounted between keystrokes.
function Section({ title, children, onAdd, readOnly }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-[var(--brand-strong)]">{title}</h4>
        {!readOnly && onAdd && <Button size="sm" variant="ghost" onClick={onAdd}>+ Add</Button>}
      </div>
      {children}
    </section>
  );
}

function RemoveBtn({ onClick, readOnly }) {
  return readOnly ? null : <Button size="sm" variant="ghost" onClick={onClick} aria-label="Remove">×</Button>;
}

/**
 * Edits a course syllabus (PUT /academics/courses/:id/syllabus, which saves a
 * new version each time). Used by admins and faculty; `readOnly` shows it only.
 */
export function SyllabusEditor({ courseId, readOnly = false }) {
  const api = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const key = ['academics', 'syllabus', courseId];

  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      try {
        return (await api.get(`/api/v1/academics/courses/${courseId}/syllabus`)).data.data.syllabus;
      } catch (err) {
        if (err.response?.status === 404) return null; // no syllabus yet
        throw err;
      }
    },
  });

  const [draft, setDraft] = useState(empty);
  useEffect(() => {
    if (q.data !== undefined) {
      const s = q.data || empty;
      setDraft({
        topics: (s.topics || []).map(({ week, title, description }) => ({ week, title, description: description || '' })),
        learningOutcomes: [...(s.learningOutcomes || [])],
        textbooks: (s.textbooks || []).map(({ title, author, edition, isbn }) => ({ title, author: author || '', edition: edition || '', isbn: isbn || '' })),
        assessmentBreakdown: (s.assessmentBreakdown || []).map(({ type, weightPercent }) => ({ type, weightPercent })),
      });
    }
  }, [q.data]);

  const save = useMutation({
    mutationFn: (body) => api.put(`/api/v1/academics/courses/${courseId}/syllabus`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: key }); toast.success('Syllabus saved as a new version'); },
    onError: (err) => toast.error(parseError(err)),
  });

  if (q.isPending) return <Spinner label="Loading syllabus" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;

  const totalWeight = draft.assessmentBreakdown.reduce((n, a) => n + (Number(a.weightPercent) || 0), 0);
  const setList = (name, list) => setDraft((d) => ({ ...d, [name]: list }));
  const update = (name, i, patch) => setList(name, draft[name].map((x, j) => (j === i ? (typeof x === 'string' ? patch : { ...x, ...patch }) : x)));
  const remove = (name, i) => setList(name, draft[name].filter((_, j) => j !== i));

  const onSave = () => {
    save.mutate({
      topics: draft.topics.filter((t) => t.title.trim()).map((t) => ({ ...t, week: Number(t.week) || 1 })),
      learningOutcomes: draft.learningOutcomes.map((s) => s.trim()).filter(Boolean),
      textbooks: draft.textbooks.filter((t) => t.title.trim()),
      assessmentBreakdown: draft.assessmentBreakdown.filter((a) => a.type.trim()).map((a) => ({ ...a, weightPercent: Number(a.weightPercent) || 0 })),
    });
  };

  return (
    <div className="space-y-8">
      <p className="text-xs text-[var(--text-muted)]">
        {q.data ? `Version ${q.data.version} · updated ${formatDateTime(q.data.updatedAt || q.data.createdAt)}` : 'No syllabus has been published for this course yet.'}
      </p>

      <Section readOnly={readOnly} title="Weekly topics" onAdd={() => setList('topics', [...draft.topics, { week: draft.topics.length + 1, title: '', description: '' }])}>
        {draft.topics.length === 0 && <p className="text-sm text-[var(--text-muted)]">No topics.</p>}
        {draft.topics.map((t, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[80px_1fr_auto]">
            <Input type="number" min={1} aria-label="Week" value={t.week} readOnly={readOnly} onChange={(e) => update('topics', i, { week: e.target.value })} />
            <div className="space-y-2">
              <Input placeholder="Topic title" aria-label="Topic title" value={t.title} readOnly={readOnly} onChange={(e) => update('topics', i, { title: e.target.value })} />
              <Textarea rows={2} placeholder="What is covered" aria-label="Topic description" value={t.description} readOnly={readOnly} onChange={(e) => update('topics', i, { description: e.target.value })} />
            </div>
            <RemoveBtn readOnly={readOnly} onClick={() => remove('topics', i)} />
          </div>
        ))}
      </Section>

      <Section readOnly={readOnly} title="Learning outcomes" onAdd={() => setList('learningOutcomes', [...draft.learningOutcomes, ''])}>
        {draft.learningOutcomes.length === 0 && <p className="text-sm text-[var(--text-muted)]">No outcomes.</p>}
        {draft.learningOutcomes.map((o, i) => (
          <div key={i} className="flex gap-2">
            <Input aria-label={`Outcome ${i + 1}`} placeholder="Students will be able to…" value={o} readOnly={readOnly} onChange={(e) => update('learningOutcomes', i, e.target.value)} />
            <RemoveBtn readOnly={readOnly} onClick={() => remove('learningOutcomes', i)} />
          </div>
        ))}
      </Section>

      <Section readOnly={readOnly} title="Textbooks" onAdd={() => setList('textbooks', [...draft.textbooks, { title: '', author: '', edition: '', isbn: '' }])}>
        {draft.textbooks.length === 0 && <p className="text-sm text-[var(--text-muted)]">No textbooks.</p>}
        {draft.textbooks.map((b, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[2fr_1.4fr_0.8fr_1fr_auto]">
            <Input placeholder="Title" aria-label="Book title" value={b.title} readOnly={readOnly} onChange={(e) => update('textbooks', i, { title: e.target.value })} />
            <Input placeholder="Author" aria-label="Author" value={b.author} readOnly={readOnly} onChange={(e) => update('textbooks', i, { author: e.target.value })} />
            <Input placeholder="Edition" aria-label="Edition" value={b.edition} readOnly={readOnly} onChange={(e) => update('textbooks', i, { edition: e.target.value })} />
            <Input placeholder="ISBN" aria-label="ISBN" value={b.isbn} readOnly={readOnly} onChange={(e) => update('textbooks', i, { isbn: e.target.value })} />
            <RemoveBtn readOnly={readOnly} onClick={() => remove('textbooks', i)} />
          </div>
        ))}
      </Section>

      <Section readOnly={readOnly} title={`Assessment breakdown (${totalWeight}% of 100%)`} onAdd={() => setList('assessmentBreakdown', [...draft.assessmentBreakdown, { type: '', weightPercent: 0 }])}>
        {draft.assessmentBreakdown.length === 0 && <p className="text-sm text-[var(--text-muted)]">No assessment weights.</p>}
        {draft.assessmentBreakdown.map((a, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
            <Input placeholder="e.g. Final exam" aria-label="Assessment" value={a.type} readOnly={readOnly} onChange={(e) => update('assessmentBreakdown', i, { type: e.target.value })} />
            <Input type="number" min={0} max={100} aria-label="Weight percent" value={a.weightPercent} readOnly={readOnly} onChange={(e) => update('assessmentBreakdown', i, { weightPercent: e.target.value })} />
            <RemoveBtn readOnly={readOnly} onClick={() => remove('assessmentBreakdown', i)} />
          </div>
        ))}
        {totalWeight !== 100 && draft.assessmentBreakdown.length > 0 && <p className="text-xs font-medium text-[var(--accent)]">Weights add up to {totalWeight}%, not 100%.</p>}
      </Section>

      {!readOnly && (
        <div className="flex justify-end">
          <Button loading={save.isPending} onClick={onSave}>Save syllabus</Button>
        </div>
      )}
    </div>
  );
}
