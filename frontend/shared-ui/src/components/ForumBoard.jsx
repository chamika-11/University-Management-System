import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../api/ApiProvider';
import { forumApi } from '../api/clients';
import { useAuth } from '../auth/useAuth';
import { Button } from './ui/Button';
import { Badge, EmptyState, ErrorState, Spinner } from './ui/basics';
import { ConfirmDialog, Modal, Pagination, useToast } from './ui/overlays';
import { FormField, Input, Select, Textarea } from './forms/fields';
import { Markdown } from './Markdown';
import { parseError } from '../utils/errorParser';
import { formatRelative } from '../utils/formatters';

const CATEGORIES = ['GENERAL', 'ACADEMIC', 'HELP', 'ANNOUNCEMENT'];
const MODERATORS = ['FACULTY', 'ADMIN', 'SUPER_ADMIN'];

function PostEditor({ open, onClose, initial, onSave, saving, canAnnounce }) {
  const [form, setForm] = useState(initial);
  React.useEffect(() => { if (open) setForm(initial); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = CATEGORIES.filter((c) => c !== 'ANNOUNCEMENT' || canAnnounce);
  return (
    <Modal open={open} onClose={onClose} title={initial._id ? 'Edit post' : 'New post'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!form.title?.trim() || !form.content?.trim()} loading={saving} onClick={() => onSave(form)}>{initial._id ? 'Save' : 'Post'}</Button></>}>
      <div className="space-y-4">
        <FormField label="Title" required><Input value={form.title || ''} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} /></FormField>
        <FormField label="Category"><Select value={form.category || 'GENERAL'} onChange={(e) => setForm({ ...form, category: e.target.value })} options={cats.map((c) => ({ value: c, label: c.toLowerCase() }))} /></FormField>
        <FormField label="Message" required hint="Markdown is supported: **bold**, lists, `code`, links."><Textarea rows={8} value={form.content || ''} onChange={(e) => setForm({ ...form, content: e.target.value })} /></FormField>
      </div>
    </Modal>
  );
}

function PostThread({ post, onBack }) {
  const api = useApi();
  const client = forumApi(api);
  const qc = useQueryClient();
  const toast = useToast();
  const { user, role } = useAuth();
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const postQ = useQuery({ queryKey: ['forum', 'post', post._id], queryFn: () => client.post(post._id), initialData: { post } });
  const p = postQ.data.post;
  const comments = useQuery({ queryKey: ['forum', 'comments', post._id], queryFn: () => client.comments(post._id) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['forum'] });
  const onErr = (e) => toast.error(parseError(e));

  const addComment = useMutation({ mutationFn: () => client.addComment(post._id, { content: comment.trim() }), onSuccess: () => { setComment(''); refresh(); }, onError: onErr });
  const upvote = useMutation({ mutationFn: () => client.upvote(post._id), onSuccess: refresh, onError: onErr });
  const pin = useMutation({ mutationFn: () => client.togglePin(post._id), onSuccess: refresh, onError: onErr });
  const update = useMutation({ mutationFn: (f) => client.update(post._id, { title: f.title, content: f.content, category: f.category }), onSuccess: () => { setEditing(false); refresh(); toast.success('Post updated'); }, onError: onErr });
  const remove = useMutation({ mutationFn: () => client.remove(post._id), onSuccess: () => { refresh(); toast.success('Post deleted'); onBack(); }, onError: onErr });

  const isAuthor = String(p.authorId) === String(user?.id);
  const isMod = MODERATORS.includes(role);
  const voted = (p.upvotes || []).includes(String(user?.id));

  return (
    <div className="space-y-5">
      <button type="button" className="text-sm font-semibold text-[var(--brand)]" onClick={onBack}>← All posts</button>
      <article className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          {p.isPinned && <Badge tone="warning">Pinned</Badge>}
          <Badge tone="brand">{String(p.category).toLowerCase()}</Badge>
          <span className="text-xs text-[var(--text-muted)]">{p.authorName} · {formatRelative(p.createdAt)}</span>
        </div>
        <h3 className="mt-3 text-xl font-semibold text-[var(--brand-strong)]">{p.title}</h3>
        <Markdown className="mt-2">{p.content}</Markdown>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant={voted ? 'primary' : 'secondary'} loading={upvote.isPending} onClick={() => upvote.mutate()} aria-pressed={voted}>▲ {(p.upvotes || []).length}</Button>
          {isAuthor && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>}
          {isMod && <Button size="sm" variant="ghost" loading={pin.isPending} onClick={() => pin.mutate()}>{p.isPinned ? 'Unpin' : 'Pin'}</Button>}
          {(isAuthor || isMod) && <Button size="sm" variant="ghost" className="text-[var(--danger)]" onClick={() => setDeleting(true)}>Delete</Button>}
        </div>
      </article>

      <section>
        <h4 className="mb-3 text-sm font-semibold">Replies</h4>
        {comments.isPending ? <Spinner /> : comments.isError ? <ErrorState message={parseError(comments.error)} onRetry={comments.refetch} /> : (
          <ul className="space-y-3">
            {comments.data.length === 0 && <li className="text-sm text-[var(--text-muted)]">No replies yet. Start the discussion.</li>}
            {comments.data.map((c) => (
              <li key={c._id} className="rounded-2xl bg-[var(--surface-soft)] p-4">
                <div className="text-xs text-[var(--text-muted)]">{c.authorName} · {formatRelative(c.createdAt)}</div>
                <Markdown className="mt-1">{c.content}</Markdown>
              </li>
            ))}
          </ul>
        )}
        <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) addComment.mutate(); }}>
          <Textarea rows={3} placeholder="Write a reply…" aria-label="Reply" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={5000} />
          <div className="flex justify-end"><Button type="submit" size="sm" disabled={!comment.trim()} loading={addComment.isPending}>Reply</Button></div>
        </form>
      </section>

      <PostEditor open={editing} onClose={() => setEditing(false)} initial={p} saving={update.isPending} onSave={update.mutate} canAnnounce={isMod} />
      <ConfirmDialog open={deleting} title="Delete this post?" message="The post and all of its replies will be removed." confirmLabel="Delete" danger loading={remove.isPending} onConfirm={() => remove.mutate()} onCancel={() => setDeleting(false)} />
    </div>
  );
}

/**
 * Discussion board. With `courseId` it shows and creates posts for that course
 * only; without it, campus-wide posts.
 */
export function ForumBoard({ courseId, title = 'Discussion' }) {
  const api = useApi();
  const client = forumApi(api);
  const qc = useQueryClient();
  const toast = useToast();
  const { role } = useAuth();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);

  const params = { page, limit: 15, courseId: courseId || 'none', ...(category ? { category } : {}) };
  const q = useQuery({ queryKey: ['forum', 'posts', params], queryFn: () => client.posts(params), placeholderData: (p) => p });
  const create = useMutation({
    mutationFn: (f) => client.create({ title: f.title.trim(), content: f.content, category: f.category || 'GENERAL', ...(courseId ? { courseId } : {}) }),
    onSuccess: () => { setCreating(false); qc.invalidateQueries({ queryKey: ['forum'] }); toast.success('Posted'); },
    onError: (e) => toast.error(parseError(e)),
  });

  if (open) return <PostThread post={open} onBack={() => setOpen(null)} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-[var(--brand-strong)]">{title}</h3>
        <div className="flex gap-2">
          <Select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} options={CATEGORIES.map((c) => ({ value: c, label: c.toLowerCase() }))} placeholder="All categories" className="w-44" />
          <Button onClick={() => setCreating(true)}>New post</Button>
        </div>
      </div>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState message={parseError(q.error)} onRetry={q.refetch} /> : q.data.items.length === 0 ? (
        <EmptyState title="No posts yet" message="Ask a question or share something with the class." />
      ) : (
        <ul className="space-y-2">
          {q.data.items.map((p) => (
            <li key={p._id}>
              <button type="button" onClick={() => setOpen(p)} className="block w-full rounded-2xl border border-[var(--border)] bg-white p-4 text-left transition hover:border-[var(--brand)]">
                <div className="flex flex-wrap items-center gap-2">
                  {p.isPinned && <Badge tone="warning">Pinned</Badge>}
                  <Badge tone="brand">{String(p.category).toLowerCase()}</Badge>
                  <span className="text-xs text-[var(--text-muted)]">{p.authorName} · {formatRelative(p.createdAt)} · ▲ {(p.upvotes || []).length}</span>
                </div>
                <div className="mt-2 font-semibold text-[var(--text)]">{p.title}</div>
                <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{p.content}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
      <PostEditor open={creating} onClose={() => setCreating(false)} initial={{ title: '', content: '', category: 'GENERAL' }} saving={create.isPending} onSave={create.mutate} canAnnounce={MODERATORS.includes(role)} />
    </div>
  );
}
