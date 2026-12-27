import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, EntityFormModal, PageHeader, Pagination, StatCard, StatusBadge, Table, formatCurrency, formatDate, titleCase, useAction } from '@ulms/shared-ui';
import { finance } from '../api/student';
import { keys } from '../hooks/useStudent';

export default function FeesPage() {
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState(null);
  const inv = useQuery({ queryKey: [...keys.invoices, page], queryFn: () => finance.invoices({ page, limit: 20 }), placeholderData: (p) => p });
  const bal = useQuery({ queryKey: keys.balance, queryFn: finance.balance });
  const pay = useAction(finance.pay, { invalidate: [keys.invoices, keys.balance, keys.dashboard], success: 'Payment received. Thank you.', onSuccess: () => setPaying(null) });
  const rows = inv.data?.items || [];
  const due = rows.filter((i) => ['UNPAID', 'OVERDUE'].includes(i.status));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Services" title="Fees" description="Invoices and payments on your student account." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Account balance" value={bal.data ? formatCurrency(bal.data.balance, bal.data.currency) : '—'} accent />
        <StatCard label="Due on this page" value={formatCurrency(due.reduce((s, i) => s + i.amount, 0), due[0]?.currency)} detail={`${due.length} unpaid`} />
      </div>
      <Table
        loading={inv.isPending}
        rows={rows}
        emptyMessage="No invoices."
        columns={[
          { key: 'purpose', label: 'For', render: (i) => titleCase(String(i.purpose).replace(/_/g, ' ').toLowerCase()) },
          { key: 'amount', label: 'Amount', render: (i) => formatCurrency(i.amount, i.currency) },
          { key: 'due', label: 'Due', render: (i) => formatDate(i.dueDate) },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
          { key: 'act', label: '', render: (i) => (['UNPAID', 'OVERDUE'].includes(i.status) ? <Button size="sm" onClick={() => setPaying(i)}>Pay</Button> : i.paidAt ? <span className="text-xs text-[var(--text-muted)]">paid {formatDate(i.paidAt)}</span> : null) },
        ]}
      />
      <Pagination pagination={inv.data?.pagination} onPageChange={setPage} />
      <EntityFormModal
        open={!!paying}
        onClose={() => setPaying(null)}
        title={paying ? `Pay ${formatCurrency(paying.amount, paying.currency)}` : ''}
        submitLabel="Pay now"
        loading={pay.isPending}
        fields={[
          { name: 'note', label: 'Test payment gateway', type: 'custom', full: true, render: () => <p className="rounded-xl bg-[var(--surface-soft)] p-3 text-sm text-[var(--text-muted)]">This environment uses a simulated gateway. Use 4111 1111 1111 1111; cards starting 4000 are declined. No real money moves.</p> },
          { name: 'cardNumber', label: 'Card number', required: true, full: true, placeholder: '4111 1111 1111 1111', validate: (v) => (v && !/^[\d ]{12,23}$/.test(v) ? 'Enter 12–19 digits' : null) },
        ]}
        onSubmit={(v) => pay.mutate({ invoiceId: paying._id, cardNumber: v.cardNumber.replace(/\s/g, '') })}
      />
    </div>
  );
}
