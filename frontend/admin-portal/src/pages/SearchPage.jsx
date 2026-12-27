import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, Select, Spinner } from '@ulms/shared-ui';
import { search } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';

const TYPES = ['COURSE', 'FACULTY', 'STUDENT', 'LIBRARY_BOOK', 'FORUM_POST'];

export default function SearchPage() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ q: '', type: '', page: 1 });
  const [indexing, setIndexing] = useState(false);
  const q = useQuery({ queryKey: ['search', query], queryFn: () => search.query({ q: query.q, type: query.type || undefined, page: query.page, limit: 20 }), enabled: !!query.q });
  const index = useAction(search.index, { success: 'Entity indexed', onSuccess: () => setIndexing(false), invalidate: [['search']] });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="Search" description="Full-text search across indexed courses, people, books and forum posts." actions={<Button variant="secondary" onClick={() => setIndexing(true)}>Index an entity</Button>} />
      <Card className="p-6">
        <form className="grid gap-3 sm:grid-cols-[1fr_200px_auto]" onSubmit={(e) => { e.preventDefault(); setQuery((s) => ({ ...s, q: text.trim(), page: 1 })); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search…" aria-label="Search" />
          <Select aria-label="Type" value={query.type} onChange={(e) => setQuery((s) => ({ ...s, type: e.target.value, page: 1 }))} options={TYPES.map((t) => ({ value: t, label: t.replace('_', ' ').toLowerCase() }))} placeholder="Everything" />
          <Button type="submit" disabled={!text.trim()}>Search</Button>
        </form>
      </Card>

      {!query.q ? <EmptyState title="Search the platform" message="Type a word or phrase and press Search." /> : q.isPending ? <Spinner label="Searching" /> : q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Card className="p-6">
          {(q.data.items || []).length === 0 ? <p className="text-sm text-[var(--text-muted)]">No results for “{query.q}”.</p> : (
            <ul className="divide-y divide-[var(--border)]">
              {q.data.items.map((r) => (
                <li key={r._id || r.entityId} className="py-4">
                  <div className="flex items-center gap-2">
                    <Badge tone="brand">{String(r.entityType).replace('_', ' ').toLowerCase()}</Badge>
                    <span className="font-semibold text-[var(--brand-strong)]">{r.title}</span>
                  </div>
                  {r.content && <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{r.content}</p>}
                  <div className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">{r.entityId}</div>
                </li>
              ))}
            </ul>
          )}
          <Pagination pagination={q.data.pagination} onPageChange={(page) => setQuery((s) => ({ ...s, page }))} />
        </Card>
      )}

      <EntityFormModal open={indexing} onClose={() => setIndexing(false)} title="Index an entity" submitLabel="Index" loading={index.isPending} onSubmit={index.mutate}
        fields={[
          { name: 'entityType', label: 'Type', type: 'select', required: true, options: TYPES },
          { name: 'entityId', label: 'Entity id', required: true },
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'category', label: 'Category' },
          { name: 'content', label: 'Searchable text', type: 'textarea' },
        ]} />
    </div>
  );
}
