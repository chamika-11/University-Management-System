import React, { useEffect, useMemo, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, ErrorState, LessonBody, ProgressBar, Spinner, contentApi, parseError, useAction, useApi } from '@ulms/shared-ui';
import { learning } from '../../api/student';
import { keys } from '../../hooks/useStudent';

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || new Date(a.createdAt) - new Date(b.createdAt);

/** Module outline with a lesson reader. Students only ever receive published lessons. */
export default function ContentTab({ courseId }) {
  const api = useApi();
  const capi = contentApi(api);
  const mods = useQuery({ queryKey: keys.modules(courseId), queryFn: () => capi.modules(courseId) });
  const modules = useMemo(() => [...(mods.data || [])].sort(byOrder), [mods.data]);
  const details = useQueries({ queries: modules.map((m) => ({ queryKey: keys.module(m._id), queryFn: () => capi.module(m._id) })) });
  const progress = useQuery({ queryKey: keys.progress(courseId), queryFn: () => learning.progress(courseId) });
  const done = new Set(progress.data?.completedLessonIds || []);
  const outline = modules.map((m, i) => ({ ...m, lessons: [...(details[i]?.data?.lessons || [])].sort(byOrder) }));
  const flat = outline.flatMap((m) => m.lessons);
  const [openId, setOpenId] = useState(null);
  const current = flat.find((l) => l._id === openId);
  const next = current ? flat[flat.findIndex((l) => l._id === current._id) + 1] : null;

  // Open the first unfinished lesson on desktop; phones start from the outline.
  useEffect(() => {
    if (!openId && flat.length && progress.data && window.matchMedia?.('(min-width: 1024px)').matches) {
      setOpenId((flat.find((l) => !done.has(l._id)) || flat[0])._id);
    }
  }, [flat.length, progress.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const complete = useAction(learning.completeLesson, { invalidate: [keys.progress(courseId)], success: 'Lesson marked complete' });

  if (mods.isPending) return <Spinner />;
  if (mods.isError) return <ErrorState message={parseError(mods.error)} onRetry={mods.refetch} />;
  if (!modules.length) return <EmptyState title="No lessons yet" message="Your instructor hasn’t published course content yet." />;

  const outlineView = (
    <div className="space-y-4">
      {progress.data && <Card className="p-4"><ProgressBar value={progress.data.percent} label={`${progress.data.completedLessons} of ${progress.data.totalLessons} lessons complete`} /></Card>}
      {outline.map((m, i) => (
        <Card key={m._id} className="p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">Module {i + 1}</div>
          <h3 className="font-semibold text-[var(--brand-strong)]">{m.title}</h3>
          {details[i]?.isPending ? <Spinner /> : m.lessons.length === 0 ? <p className="mt-2 text-sm text-[var(--text-muted)]">Coming soon.</p> : (
            <ol className="mt-2 space-y-1">
              {m.lessons.map((l) => (
                <li key={l._id}>
                  <button type="button" onClick={() => setOpenId(l._id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${l._id === openId ? 'bg-[var(--brand)] text-white' : 'hover:bg-[var(--surface-soft)]'}`}>
                    <span className="min-w-0 truncate">{l.title}</span>
                    {done.has(l._id) ? <span aria-label="completed">✓</span> : l.durationMin ? <span className="shrink-0 text-xs opacity-70">{l.durationMin} min</span> : null}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Card>
      ))}
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className={current ? 'hidden lg:block' : ''}>{outlineView}</div>
      {current ? (
        <Card className="min-w-0 p-5 sm:p-6">
          <button type="button" className="mb-3 text-sm font-semibold text-[var(--brand)] lg:hidden" onClick={() => setOpenId(null)}>← Course outline</button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{current.contentType.toLowerCase()}</Badge>
            {done.has(current._id) && <Badge tone="success">Completed</Badge>}
          </div>
          <h2 className="mt-2 text-xl font-semibold text-[var(--brand-strong)]">{current.title}</h2>
          <div className="mt-4"><LessonBody lesson={current} /></div>
          <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
            {!done.has(current._id) && <Button loading={complete.isPending} onClick={() => complete.mutate(current._id)}>Mark complete</Button>}
            {next && <Button variant="secondary" onClick={() => { if (!done.has(current._id)) complete.mutate(current._id); setOpenId(next._id); }}>Next: {next.title}</Button>}
          </div>
        </Card>
      ) : <div className="hidden lg:block"><EmptyState title="Pick a lesson" /></div>}
    </div>
  );
}
