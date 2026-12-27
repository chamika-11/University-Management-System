import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, Input, PageHeader, Pagination, Spinner, StatusBadge, Table, formatDate, useAction, useDebounce } from '@ulms/shared-ui';
import { library } from '../api/student';
import { keys } from '../hooks/useStudent';

export default function LibraryPage() {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounce(text.trim(), 300);
  const books = useQuery({ queryKey: ['library', 'books', search, page], queryFn: () => library.books({ page, limit: 20, ...(search ? { search } : {}) }), placeholderData: (p) => p });
  const loans = useQuery({ queryKey: keys.loans, queryFn: library.loans });
  const checkout = useAction(library.checkout, { invalidate: [keys.loans, ['library', 'books']], success: (l) => `Borrowed. Due back ${formatDate(l.dueDate)}.` });
  const renew = useAction(library.renew, { invalidate: [keys.loans], success: 'Loan renewed' });
  const active = (loans.data || []).filter((l) => l.status !== 'RETURNED');
  const borrowed = new Set(active.map((l) => String(l.bookId?._id ?? l.bookId)));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Services" title="Library" description="Search the catalogue, borrow books and renew loans (up to two renewals each)." />
      <Card className="p-5">
        <h3 className="font-semibold">My loans</h3>
        {loans.isPending ? <Spinner /> : !active.length ? <p className="mt-2 text-sm text-[var(--text-muted)]">Nothing borrowed.</p> : (
          <ul className="mt-3 space-y-2">
            {active.map((l) => {
              const overdue = new Date(l.dueDate) < new Date();
              return (
                <li key={l._id} className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold">{l.bookId?.title}</div>
                    <div className="text-sm text-[var(--text-muted)]">{l.bookId?.author} · due {formatDate(l.dueDate)} · renewed {l.renewCount}/2</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {overdue ? <Badge tone="danger">Overdue</Badge> : <StatusBadge status={l.status} />}
                    <Button size="sm" variant="secondary" disabled={l.renewCount >= 2} loading={renew.isPending && renew.variables === l._id} onClick={() => renew.mutate(l._id)}>Renew</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <div className="space-y-3">
        <Input aria-label="Search books" placeholder="Search by title, author or ISBN" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} />
        <Table
          loading={books.isPending}
          rows={books.data?.items || []}
          emptyMessage="No books found."
          columns={[
            { key: 'title', label: 'Title', render: (b) => <><div className="font-semibold">{b.title}</div><div className="text-xs text-[var(--text-muted)]">{b.author}</div></> },
            { key: 'cat', label: 'Category', render: (b) => b.category },
            { key: 'shelf', label: 'Shelf', render: (b) => b.shelfLocation },
            { key: 'avail', label: 'Available', render: (b) => <Badge tone={b.availableCopies ? 'success' : 'default'}>{b.availableCopies}/{b.totalCopies}</Badge> },
            { key: 'act', label: '', render: (b) => (borrowed.has(String(b._id)) ? <Badge tone="brand">Borrowed</Badge> : (
              <Button size="sm" disabled={!b.availableCopies} loading={checkout.isPending && checkout.variables === b.isbn} onClick={() => checkout.mutate(b.isbn)}>Borrow</Button>
            )) },
          ]}
        />
        <Pagination pagination={books.data?.pagination} onPageChange={setPage} />
      </div>
    </div>
  );
}
