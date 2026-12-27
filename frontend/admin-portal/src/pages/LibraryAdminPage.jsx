import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, Input, PageHeader, Pagination, StatusBadge, Table, Tabs, formatDate, useDebounce, usePagination } from '@ulms/shared-ui';
import { library } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { PickedUser, UserLookup } from '../components/pickers';

function Books() {
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 350);
  const [open, setOpen] = useState(false);
  const { params, setPage } = usePagination({ limit: 20 });
  const q = useQuery({ queryKey: ['library', 'books', params, search], queryFn: () => library.books({ ...params, search: search || undefined }), placeholderData: (p) => p });
  const add = useAction((v) => library.addBook({ ...v, availableCopies: v.totalCopies }), { invalidate: [['library', 'books']], success: 'Book added', onSuccess: () => setOpen(false) });
  return (
    <Card className="p-6">
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input placeholder="Search title, author or ISBN…" value={text} onChange={(e) => { setText(e.target.value); setPage(1); }} aria-label="Search books" />
        <Button onClick={() => setOpen(true)}>Add book</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No books found."
            columns={[
              { key: 'title', label: 'Title', render: (b) => <div><div className="font-semibold">{b.title}</div><div className="text-xs text-[var(--text-muted)]">{b.author}</div></div> },
              { key: 'isbn', label: 'ISBN', render: (b) => <span className="font-mono text-xs">{b.isbn}</span> },
              { key: 'category', label: 'Category' },
              { key: 'copies', label: 'Available', render: (b) => `${b.availableCopies}/${b.totalCopies}` },
              { key: 'shelfLocation', label: 'Shelf' },
            ]} />
          <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
        </>
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="Add book" initial={{ totalCopies: 1, category: 'General' }} loading={add.isPending} onSubmit={add.mutate}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'author', label: 'Author', required: true },
          { name: 'isbn', label: 'ISBN', required: true, transform: (v) => v.replace(/[\s-]/g, '').toUpperCase() },
          { name: 'category', label: 'Category' },
          { name: 'totalCopies', label: 'Copies', type: 'number', required: true, min: 1, transform: Math.round },
          { name: 'shelfLocation', label: 'Shelf location' },
        ]} />
    </Card>
  );
}

function Loans() {
  const [student, setStudent] = useState(null);
  const q = useQuery({ queryKey: ['library', 'loans', student?._id], queryFn: () => library.studentLoans(student._id), enabled: !!student });
  const ret = useAction(library.returnLoan, { invalidate: [['library']], success: (d) => (d?.fine ? 'Returned late: a fine was raised' : 'Book returned') });
  return (
    <Card className="space-y-5 p-6">
      {student ? <PickedUser user={student} onClear={() => setStudent(null)} /> : <UserLookup onPick={setStudent} />}
      {student && (q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={q.data?.loans || []} emptyMessage="No books on loan."
          columns={[
            { key: 'book', label: 'Book', render: (l) => <span className="font-semibold">{l.bookId?.title || l.bookId}</span> },
            { key: 'loanDate', label: 'Borrowed', render: (l) => formatDate(l.loanDate) },
            { key: 'dueDate', label: 'Due', render: (l) => formatDate(l.dueDate) },
            { key: 'status', label: 'Status', render: (l) => <StatusBadge status={new Date(l.dueDate) < Date.now() ? 'OVERDUE' : l.status} /> },
            { key: 'renewCount', label: 'Renewals' },
            { key: 'actions', label: '', render: (l) => <Button size="sm" variant="secondary" loading={ret.isPending && ret.variables === l._id} onClick={() => ret.mutate(l._id)}>Check in</Button> },
          ]} />
      ))}
    </Card>
  );
}

export default function LibraryAdminPage() {
  const [tab, setTab] = useState('books');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operations" title="Library" description="Catalog books and check in returns. Students borrow and renew from their portal." />
      <Tabs tabs={[{ key: 'books', label: 'Catalog' }, { key: 'loans', label: 'Student loans' }]} value={tab} onChange={setTab} />
      {tab === 'books' ? <Books /> : <Loans />}
    </div>
  );
}
