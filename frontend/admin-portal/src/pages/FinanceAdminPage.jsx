import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, ErrorState, PageHeader, Pagination, Select, Spinner, StatCard, StatusBadge, Table, Tabs, formatCurrency, formatDate, useAuth, usePagination } from '@ulms/shared-ui';
import { finance } from '../api/admin';
import { PickedUser, UserLookup, useUserEmails } from '../components/pickers';

const STATUSES = ['UNPAID', 'PAID', 'OVERDUE', 'VOID'];

const invoiceColumns = (emails) => [
  { key: 'referenceId', label: 'Reference', render: (i) => <span className="font-mono text-xs">{i.referenceId || i._id}</span> },
  ...(emails ? [{ key: 'userId', label: 'Student', render: (i) => emails[i.userId] || <span className="font-mono text-xs">{i.userId}</span> }] : []),
  { key: 'purpose', label: 'Purpose', render: (i) => String(i.purpose || '').replace(/_/g, ' ').toLowerCase() },
  { key: 'amount', label: 'Amount', render: (i) => formatCurrency(i.amount, i.currency || 'USD') },
  { key: 'dueDate', label: 'Due', render: (i) => formatDate(i.dueDate) },
  { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
];

function AllInvoices() {
  const emails = useUserEmails('STUDENT');
  const { params, setPage, filters, setFilters } = usePagination({ limit: 20, initialFilters: { status: '' } });
  const q = useQuery({ queryKey: ['finance', 'invoices', params], queryFn: () => finance.invoices(params), placeholderData: (p) => p });
  return (
    <Card className="p-6">
      <div className="mb-4 max-w-xs">
        <Select aria-label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={STATUSES} placeholder="All statuses" />
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} columns={invoiceColumns(emails)} emptyMessage="No invoices." />
          <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
        </>
      )}
    </Card>
  );
}

function StudentAccount({ student, canSeeLedger }) {
  const out = useQuery({ queryKey: ['finance', 'student', student._id], queryFn: () => finance.studentOutstanding(student._id) });
  const bal = useQuery({ queryKey: ['finance', 'balance', student._id], queryFn: () => finance.balance(student._id), enabled: canSeeLedger });
  if (out.isPending) return <Spinner label="Loading account" />;
  if (out.isError) return <ErrorState message={out.error.message} onRetry={out.refetch} />;
  const invoices = out.data.invoices || [];
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total due" value={formatCurrency(out.data.totalDue, out.data.currency || 'USD')} detail={`${invoices.length} open invoices`} accent />
        {canSeeLedger && <StatCard label="Ledger balance" value={bal.data ? formatCurrency(bal.data.balance, bal.data.currency) : '—'} detail="Debits minus credits" />}
      </div>
      <Card className="p-6"><Table rowKey="_id" rows={invoices} columns={invoiceColumns(null)} emptyMessage="Nothing outstanding." /></Card>
    </div>
  );
}

export default function FinanceAdminPage() {
  const { role } = useAuth();
  const [tab, setTab] = useState('all');
  const [student, setStudent] = useState(null);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operations" title="Finance" description="Invoices raised by enrollments, admissions and the library. Students pay from the student portal." />
      <Tabs tabs={[{ key: 'all', label: 'All invoices' }, { key: 'student', label: 'Student account' }]} value={tab} onChange={setTab} />
      {tab === 'all' ? <AllInvoices /> : (
        <>
          <Card className="p-6">{student ? <PickedUser user={student} onClear={() => setStudent(null)} /> : <UserLookup onPick={setStudent} />}</Card>
          {student && <StudentAccount student={student} canSeeLedger={role !== 'STAFF'} />}
        </>
      )}
    </div>
  );
}
