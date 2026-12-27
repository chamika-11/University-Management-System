import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge, Button, Card, ConfirmDialog, ErrorState, Markdown, PageHeader, Spinner, Table,
  formatDateTime, parseError, useCountdown, useToast,
} from '@ulms/shared-ui';
import { quizzes } from '../api/student';
import { keys } from '../hooks/useStudent';
import { quizState } from '../features/course/QuizzesTab';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function AttemptRunner({ quiz, attempt, onDone }) {
  const toast = useToast();
  const [answers, setAnswers] = useState(() => Object.fromEntries((attempt.answers || []).map((a) => [String(a.questionId), a.selectedIndex])));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useCountdown(attempt.deadline);
  const sent = useRef(false);
  const answered = quiz.questions.filter((q) => answers[q._id] != null).length;

  const send = async () => {
    if (sent.current) return;
    sent.current = true;
    setBusy(true);
    try {
      const result = await quizzes.submit({ attemptId: attempt._id, answers: quiz.questions.map((q) => ({ questionId: q._id, selectedIndex: answers[q._id] ?? null })) });
      onDone(result);
    } catch (e) {
      sent.current = false;
      toast.error(parseError(e));
      if (['ATTEMPT_CLOSED', 'TIME_LIMIT_EXCEEDED'].includes(e.response?.data?.code)) onDone(null);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  useEffect(() => { if (left === 0) send(); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <span className="text-sm font-semibold">{answered}/{quiz.questions.length} answered</span>
        {left != null && <span role="timer" aria-live="off" className={`font-mono text-lg font-semibold ${left < 60 ? 'text-[var(--danger)]' : ''}`}>{clock(left)}</span>}
        <Button size="sm" loading={busy} onClick={() => setConfirming(true)}>Submit</Button>
      </div>
      {quiz.questions.map((q, i) => (
        <Card key={q._id} className="p-5">
          <fieldset>
            <legend className="font-semibold">{i + 1}. <span className="font-normal">{q.text}</span> <span className="text-xs text-[var(--text-muted)]">({q.marks} {q.marks === 1 ? 'mark' : 'marks'})</span></legend>
            <div className="mt-3 space-y-2">
              {q.options.map((o, j) => (
                <label key={j} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${answers[q._id] === j ? 'border-[var(--brand)] bg-indigo-50' : 'border-[var(--border)] hover:bg-[var(--surface-soft)]'}`}>
                  <input type="radio" name={q._id} checked={answers[q._id] === j} onChange={() => setAnswers((a) => ({ ...a, [q._id]: j }))} />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>
        </Card>
      ))}
      <Button className="w-full sm:w-auto" loading={busy} onClick={() => setConfirming(true)}>Submit answers</Button>
      <ConfirmDialog
        open={confirming}
        title="Submit your answers?"
        message={answered < quiz.questions.length ? `${quiz.questions.length - answered} questions are unanswered.` : 'You cannot change answers after submitting.'}
        confirmLabel="Submit"
        loading={busy}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

function Result({ attempt, quiz }) {
  const byQ = Object.fromEntries((attempt.answers || []).map((a) => [String(a.questionId), a]));
  return (
    <Card className="space-y-4 p-5">
      <div>
        <div className="text-sm text-[var(--text-muted)]">Attempt #{attempt.attemptNo} · {formatDateTime(attempt.submittedAt)}</div>
        <div className="text-4xl font-semibold text-[var(--brand-strong)]">{attempt.score}<span className="text-lg text-[var(--text-muted)]"> / {attempt.totalMarks}</span></div>
      </div>
      <ol className="space-y-2 text-sm">
        {quiz.questions.map((q, i) => {
          const a = byQ[q._id];
          return (
            <li key={q._id} className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-soft)] px-3 py-2">
              <span>{i + 1}. {q.text}{a?.selectedIndex != null && <span className="text-[var(--text-muted)]"> — you chose “{q.options[a.selectedIndex]}”</span>}</span>
              {a?.selectedIndex == null ? <Badge>skipped</Badge> : a.isCorrect ? <Badge tone="success">correct</Badge> : <Badge tone="danger">incorrect</Badge>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export default function QuizPage() {
  const { sectionId, quizId } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const quizQ = useQuery({ queryKey: keys.quiz(quizId), queryFn: () => quizzes.get(quizId) });
  const attemptsQ = useQuery({ queryKey: keys.attempts(quizId), queryFn: () => quizzes.myAttempts(quizId) });
  const [running, setRunning] = useState(null);
  const [starting, setStarting] = useState(false);
  const [shown, setShown] = useState(null);

  if (quizQ.isPending || attemptsQ.isPending) return <Spinner />;
  if (quizQ.isError) return <ErrorState message={parseError(quizQ.error)} onRetry={quizQ.refetch} />;
  const quiz = quizQ.data;
  const attempts = attemptsQ.data?.items || [];
  const submitted = attempts.filter((a) => a.status === 'SUBMITTED');
  const inProgress = attempts.find((a) => a.status === 'IN_PROGRESS' && (!a.deadline || new Date(a.deadline) > Date.now()));
  const usedUp = attempts.filter((a) => a.status !== 'IN_PROGRESS').length >= quiz.maxAttempts;
  const st = quizState(quiz);
  const best = submitted.reduce((b, a) => (!b || a.score > b.score ? a : b), null);

  const start = async () => {
    setStarting(true);
    try {
      const r = await quizzes.start(quizId);
      setRunning({ attempt: r.attempt, quiz: r.quiz });
    } catch (e) {
      toast.error(parseError(e));
    } finally {
      setStarting(false);
    }
  };
  const finished = (attempt) => {
    setRunning(null);
    if (attempt) { setShown(attempt); toast.success(`Submitted: ${attempt.score}/${attempt.totalMarks}`); }
    qc.invalidateQueries({ queryKey: keys.attempts(quizId) });
  };

  return (
    <div className="space-y-5">
      {!running && <Link to={`/courses/${sectionId}?tab=quizzes`} className="text-sm font-semibold text-[var(--brand)]">← Quizzes</Link>}
      <PageHeader eyebrow="Quiz" title={quiz.title} description={`${quiz.questions.length} questions · ${quiz.totalMarks ?? ''} marks · ${quiz.timeLimitMin ? `${quiz.timeLimitMin} minutes` : 'no time limit'}`} />
      {running ? <AttemptRunner quiz={running.quiz} attempt={running.attempt} onDone={finished} /> : (
        <>
          <Card className="space-y-4 p-5">
            {quiz.description && <Markdown>{quiz.description}</Markdown>}
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge tone={st.tone}>{st.label}</Badge>
              <Badge>{submitted.length}/{quiz.maxAttempts} attempts used</Badge>
              {best && <Badge tone="success">Best {best.score}/{best.totalMarks}</Badge>}
            </div>
            {inProgress ? (
              <Button loading={starting} onClick={start}>Resume attempt</Button>
            ) : st.open && !usedUp ? (
              <Button loading={starting} onClick={start}>{submitted.length ? 'Try again' : 'Start quiz'}</Button>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">{usedUp ? 'You have used all your attempts.' : 'This quiz is not open right now.'}</p>
            )}
            {quiz.timeLimitMin > 0 && !inProgress && st.open && !usedUp && <p className="text-xs text-[var(--text-muted)]">The timer starts when you press Start and keeps running if you leave the page. Answers are submitted automatically when time runs out.</p>}
          </Card>
          {shown && <Result attempt={shown} quiz={quiz} />}
          {submitted.length > 0 && (
            <Table
              rows={submitted}
              emptyMessage=""
              onRowClick={setShown}
              columns={[
                { key: 'n', label: 'Attempt', render: (a) => `#${a.attemptNo}` },
                { key: 's', label: 'Score', render: (a) => `${a.score}/${a.totalMarks}` },
                { key: 't', label: 'Submitted', render: (a) => formatDateTime(a.submittedAt) },
                { key: 'v', label: '', render: () => <span className="text-sm font-semibold text-[var(--brand)]">Review</span> },
              ]}
            />
          )}
        </>
      )}
    </div>
  );
}
