import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, Spinner, parseError } from '@ulms/shared-ui';
import { search } from '../api/student';

const linkFor = (r) => (r.entityType === 'COURSE' ? `/catalog/${r.entityId}` : r.entityType === 'LIBRARY_BOOK' ? '/library' : r.entityType === 'FORUM_POST' ? '/forum' : null);

export default function SearchPage() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ q: '', page: 1 });
  const q = useQuery({ queryKey: ['search', query], queryFn: () => search.query({ q: query.q, page: query.page, limit: 20 }), enabled: !!query.q });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="Search" description="Find courses, books and forum posts." />
      <Card className="p-4">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery({ q: text.trim(), page: 1 }); }}>
          <Input aria-label="Search" placeholder="Search…" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" disabled={!text.trim()}>Search</Button>
        </form>
      </Card>
      {!query.q ? <EmptyState title="Search ULMS" message="Type a word and press Search." /> : q.isPending ? <Spinner /> : q.isError ? <ErrorState message={parseError(q.error)} onRetry={q.refetch} /> : !q.data.items.length ? <EmptyState title={`No results for “${query.q}”`} /> : (
        <ul className="space-y-2">
          {q.data.items.map((r) => {
            const to = linkFor(r);
            const body = (
              <>
                <div className="flex items-center gap-2"><Badge tone="brand">{String(r.entityType).replace('_', ' ').toLowerCase()}</Badge><span className="font-semibold">{r.title}</span></div>
                {r.content && <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{r.content}</p>}
              </>
            );
            return <li key={r._id || r.entityId} className="rounded-2xl border border-[var(--border)] bg-white p-4">{to ? <Link to={to}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
      <Pagination pagination={q.data?.pagination} onPageChange={(page) => setQuery((s) => ({ ...s, page }))} />
    </div>
  );
}
