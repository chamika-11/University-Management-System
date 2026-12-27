import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Badge, Button, Card, Checkbox, DatePicker, ErrorState, FormField, Input, PageHeader, Select, Spinner, Table, Tabs, Textarea,
  errorCode, formatDateTime, parseError, toDateTimeLocal, useAction, useToast,
} from '@ulms/shared-ui';
import { quizzes } from '../api/faculty';
import { keys, useStudentNames } from '../hooks/useTeaching';

const blankQuestion = () => ({ key: Math.random().toString(36).slice(2), text: '', type: 'MCQ', options: ['', ''], correctIndex: 0, marks: 1 });
const TF = ['True', 'False'];

function fromQuiz(q) {
  return {
    title: q.title, description: q.description || '', timeLimitMin: q.timeLimitMin ?? '', maxAttempts: q.maxAttempts ?? 1,
    opensAt: toDateTimeLocal(q.opensAt), closesAt: toDateTimeLocal(q.closesAt), isPublished: !!q.isPublished,
    questions: (q.questions || []).map((x) => ({ key: x._id, text: x.text, type: x.type, options: x.options, correctIndex: x.correctIndex ?? 0, marks: x.marks })),
  };
}

/** Returns a list of problems; empty means the quiz can be saved. */
function problems(form) {
  const out = [];
  if (!form.title.trim()) out.push('Give the quiz a title.');
  if (!form.questions.length) out.push('Add at least one question.');
  form.questions.forEach((q, i) => {
    if (!q.text.trim()) out.push(`Question ${i + 1} has no text.`);
    if (q.options.some((o) => !o.trim())) out.push(`Question ${i + 1} has an empty option.`);
    if (q.correctIndex >= q.options.length) out.push(`Question ${i + 1} needs a correct answer.`);
  });
  if (form.opensAt && form.closesAt && new Date(form.closesAt) <= new Date(form.opensAt)) out.push('The closing time must be after the opening time.');
  return out;
}

function QuestionEditor({ q, index, count, onChange, onRemove, onMove }) {
  const set = (patch) => onChange({ ...q, ...patch });
  const setOption = (i, v) => set({ options: q.options.map((o, j) => (j === i ? v : o)) });
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold">Question {index + 1}</h4>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-label="Move question up" disabled={index === 0} onClick={() => onMove(-1)}>↑</Button>
          <Button size="sm" variant="ghost" aria-label="Move question down" disabled={index === count - 1} onClick={() => onMove(1)}>↓</Button>
          <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={onRemove}>Remove</Button>
        </div>
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_160px_100px]">
        <FormField label="Question"><Textarea rows={2} value={q.text} onChange={(e) => set({ text: e.target.value })} /></FormField>
        <FormField label="Type">
          <Select value={q.type} onChange={(e) => set(e.target.value === 'TRUE_FALSE' ? { type: 'TRUE_FALSE', options: TF, correctIndex: Math.min(q.correctIndex, 1) } : { type: 'MCQ', options: q.type === 'TRUE_FALSE' ? ['', ''] : q.options })}
            options={[{ value: 'MCQ', label: 'Multiple choice' }, { value: 'TRUE_FALSE', label: 'True / false' }]} />
        </FormField>
        <FormField label="Marks"><Input type="number" min={0} step="any" value={q.marks} onChange={(e) => set({ marks: e.target.value === '' ? '' : Number(e.target.value) })} /></FormField>
      </div>
      <fieldset className="mt-3 space-y-2">
        <legend className="mb-1 text-sm font-medium">Options (select the correct one)</legend>
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name={`correct-${q.key}`} checked={q.correctIndex === i} onChange={() => set({ correctIndex: i })} aria-label={`Option ${i + 1} is correct`} />
            <Input value={o} disabled={q.type === 'TRUE_FALSE'} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${i + 1}`} />
            {q.type === 'MCQ' && q.options.length > 2 && (
              <Button size="sm" variant="ghost" aria-label={`Remove option ${i + 1}`} onClick={() => set({ options: q.options.filter((_, j) => j !== i), correctIndex: q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex === i ? 0 : q.correctIndex })}>×</Button>
            )}
          </div>
        ))}
        {q.type === 'MCQ' && q.options.length < 10 && <Button size="sm" variant="ghost" onClick={() => set({ options: [...q.options, ''] })}>+ Add option</Button>}
      </fieldset>
    </Card>
  );
}

function Results({ quizId, quiz }) {
  const q = useQuery({ queryKey: keys.attempts(quizId), queryFn: () => quizzes.attempts(quizId) });
  const rows = q.data?.items || [];
  const names = useStudentNames(rows.map((a) => a.studentId));
  const done = rows.filter((a) => a.status !== 'IN_PROGRESS');
  const avg = done.length ? done.reduce((s, a) => s + (a.totalMarks ? a.score / a.totalMarks : 0), 0) / done.length : 0;
  const total = (quiz.questions || []).reduce((s, x) => s + (x.marks || 0), 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-muted)]">{done.length} submitted attempts · average {Math.round(avg * 100)}% · {total} marks available</p>
      <Table loading={q.isPending} rows={rows} emptyMessage="Nobody has attempted this quiz yet." columns={[
        { key: 's', label: 'Student', render: (a) => names.name(a.studentId) },
        { key: 'n', label: 'Attempt', render: (a) => `#${a.attemptNo}` },
        { key: 'st', label: 'Status', render: (a) => <Badge tone={a.status === 'SUBMITTED' ? 'success' : a.status === 'EXPIRED' ? 'danger' : 'warning'}>{a.status.replace('_', ' ').toLowerCase()}</Badge> },
        { key: 'sc', label: 'Score', render: (a) => (a.status === 'IN_PROGRESS' ? '—' : `${a.score}/${a.totalMarks}`) },
        { key: 'at', label: 'Submitted', render: (a) => formatDateTime(a.submittedAt) },
      ]} />
    </div>
  );
}

export default function QuizBuilderPage() {
  const { sectionId, quizId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const isNew = !quizId;
  const existing = useQuery({ queryKey: keys.quiz(quizId), queryFn: () => quizzes.get(quizId), enabled: !isNew });
  const [form, setForm] = useState(isNew ? { title: '', description: '', timeLimitMin: 15, maxAttempts: 1, opensAt: '', closesAt: '', isPublished: false, questions: [blankQuestion()] } : null);
  const [tab, setTab] = useState('build');
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => { if (existing.data) setForm(fromQuiz(existing.data)); }, [existing.data]);

  const save = useAction(
    (body) => (isNew ? quizzes.create({ sectionId, ...body }) : quizzes.update({ id: quizId, ...body })),
    {
      invalidate: [keys.quizzes(sectionId), keys.quiz(quizId)],
      success: 'Quiz saved',
      silent: true,
      onSuccess: (quiz) => isNew && navigate(`/sections/${sectionId}/quizzes/${quiz._id}`, { replace: true }),
    },
  );
  useEffect(() => {
    if (save.error) toast.error(errorCode(save.error) === 'QUIZ_HAS_ATTEMPTS' ? 'Students have already attempted this quiz, so its questions can no longer change.' : parseError(save.error));
  }, [save.error]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isNew && existing.isPending) return <Spinner />;
  if (!isNew && existing.isError) return <ErrorState message={parseError(existing.error)} onRetry={existing.refetch} />;
  if (!form) return <Spinner />;

  const issues = problems(form);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setQ = (i, q) => set({ questions: form.questions.map((x, j) => (j === i ? q : x)) });
  const moveQ = (i, d) => { const qs = [...form.questions]; const [x] = qs.splice(i, 1); qs.splice(i + d, 0, x); set({ questions: qs }); };
  const totalMarks = form.questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

  const submit = (publish) => {
    setShowErrors(true);
    if (issues.length) return;
    const closesAt = form.closesAt ? new Date(form.closesAt).toISOString() : null;
    const isPublished = publish ?? form.isPublished;
    // Once students have attempted a quiz only publication and the closing time may change,
    // so send just those when nothing else was edited.
    if (!isNew && existing.data) {
      const strip = ({ isPublished: _p, closesAt: _c, ...rest }) => JSON.stringify({ ...rest, questions: rest.questions.map(({ key: _k, ...q }) => q) });
      if (strip(form) === strip(fromQuiz(existing.data))) {
        save.mutate({ isPublished, closesAt });
        return;
      }
    }
    save.mutate({
      title: form.title.trim(),
      description: form.description,
      timeLimitMin: form.timeLimitMin === '' ? 0 : Number(form.timeLimitMin),
      maxAttempts: Number(form.maxAttempts) || 1,
      opensAt: form.opensAt ? new Date(form.opensAt).toISOString() : null,
      closesAt,
      isPublished,
      questions: form.questions.map(({ text, type, options, correctIndex, marks }) => ({ text: text.trim(), type, options: options.map((o) => o.trim()), correctIndex, marks: Number(marks) || 0 })),
    });
  };

  return (
    <div className="space-y-6">
      <Link to={`/sections/${sectionId}?tab=quizzes`} className="text-sm font-semibold text-[var(--brand)]">← Quizzes</Link>
      <PageHeader
        eyebrow={isNew ? 'New quiz' : form.isPublished ? 'Published quiz' : 'Draft quiz'}
        title={form.title || 'Untitled quiz'}
        description={`${form.questions.length} questions · ${totalMarks} marks`}
        actions={(
          <>
            <Button variant="secondary" loading={save.isPending} onClick={() => submit()}>Save</Button>
            {!form.isPublished
              ? <Button loading={save.isPending} onClick={() => { set({ isPublished: true }); submit(true); }}>Save &amp; publish</Button>
              : <Button variant="ghost" loading={save.isPending} onClick={() => { set({ isPublished: false }); submit(false); }}>Unpublish</Button>}
          </>
        )}
      />
      {!isNew && <Tabs tabs={[{ key: 'build', label: 'Questions & settings' }, { key: 'results', label: 'Results' }]} value={tab} onChange={setTab} />}
      {tab === 'results' && !isNew ? <Results quizId={quizId} quiz={existing.data} /> : (
        <>
          {showErrors && issues.length > 0 && (
            <ul className="list-disc rounded-2xl border border-red-200 bg-red-50 px-8 py-3 text-sm text-red-900">{issues.map((m) => <li key={m}>{m}</li>)}</ul>
          )}
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <FormField label="Title" required className="sm:col-span-2"><Input value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} /></FormField>
            <FormField label="Instructions" className="sm:col-span-2"><Textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} /></FormField>
            <FormField label="Time limit (minutes)" hint="0 means no limit."><Input type="number" min={0} max={600} value={form.timeLimitMin} onChange={(e) => set({ timeLimitMin: e.target.value })} /></FormField>
            <FormField label="Attempts allowed"><Input type="number" min={1} max={20} value={form.maxAttempts} onChange={(e) => set({ maxAttempts: e.target.value })} /></FormField>
            <FormField label="Opens" hint="Leave empty to open as soon as it is published."><DatePicker withTime value={form.opensAt} onChange={(e) => set({ opensAt: e.target.value })} /></FormField>
            <FormField label="Closes" hint="Leave empty for no deadline."><DatePicker withTime value={form.closesAt} onChange={(e) => set({ closesAt: e.target.value })} /></FormField>
            <div className="sm:col-span-2"><Checkbox label="Published (visible to students)" checked={form.isPublished} onChange={(e) => set({ isPublished: e.target.checked })} /></div>
          </Card>
          {form.questions.map((q, i) => (
            <QuestionEditor key={q.key} q={q} index={i} count={form.questions.length} onChange={(x) => setQ(i, x)} onRemove={() => set({ questions: form.questions.filter((_, j) => j !== i) })} onMove={(d) => moveQ(i, d)} />
          ))}
          <Button variant="secondary" onClick={() => set({ questions: [...form.questions, blankQuestion()] })}>+ Add question</Button>
        </>
      )}
    </div>
  );
}
