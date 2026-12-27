import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, FormField, Input, PageHeader, Pagination, Table, Tabs, formatCurrency, formatDateTime, formatPercent } from '@ulms/shared-ui';
import { reports } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { SemesterSelect } from '../components/pickers';

function Academic() {
  const [page, setPage] = useState(1);
  const [semesterId, setSemesterId] = useState('');
  const q = useQuery({ queryKey: ['reports', 'academic', page], queryFn: () => reports.academic({ page, limit: 10 }) });
  const gen = useAction(() => reports.generateAcademic(semesterId), { invalidate: [['reports'], ['bff']], success: 'Academic report generated' });
  return (
    <Card className="p-6">
      <div className="mb-5 grid items-end gap-3 sm:grid-cols-[1fr_auto]">
        <FormField label="Semester"><SemesterSelect value={semesterId} onChange={setSemesterId} /></FormField>
        <Button disabled={!semesterId} loading={gen.isPending} onClick={() => gen.mutate()}>Generate academic report</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No academic reports yet."
            columns={[
              { key: 'createdAt', label: 'Generated', render: (r) => formatDateTime(r.createdAt) },
              { key: 'semesterId', label: 'Semester', render: (r) => <span className="font-mono text-xs">{r.semesterId}</span> },
              { key: 'totalStudents', label: 'Students' },
              { key: 'averageCgpa', label: 'Avg CGPA', render: (r) => Number(r.averageCgpa || 0).toFixed(2) },
              { key: 'passPercentage', label: 'Pass rate', render: (r) => formatPercent(r.passPercentage) },
            ]} />
          <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
        </>
      )}
    </Card>
  );
}

function Financial() {
  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const q = useQuery({ queryKey: ['reports', 'financial', page], queryFn: () => reports.financial({ page, limit: 10 }) });
  const gen = useAction(() => reports.generateFinancial(name.trim() || `Financial summary ${new Date().toLocaleDateString()}`), { invalidate: [['reports'], ['bff']], success: 'Financial report generated', onSuccess: () => setName('') });
  return (
    <Card className="p-6">
      <div className="mb-5 grid items-end gap-3 sm:grid-cols-[1fr_auto]">
        <FormField label="Report name" hint="Optional"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Q4 collections" /></FormField>
        <Button loading={gen.isPending} onClick={() => gen.mutate()}>Generate financial report</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No financial reports yet."
            columns={[
              { key: 'reportName', label: 'Report', render: (r) => <span className="font-semibold">{r.reportName || 'Financial report'}</span> },
              { key: 'createdAt', label: 'Generated', render: (r) => formatDateTime(r.createdAt) },
              { key: 'totalBilled', label: 'Billed', render: (r) => formatCurrency(r.totalBilled, r.currency || 'USD') },
              { key: 'totalPaid', label: 'Collected', render: (r) => formatCurrency(r.totalPaid, r.currency || 'USD') },
              { key: 'totalUnpaid', label: 'Outstanding', render: (r) => formatCurrency(r.totalUnpaid, r.currency || 'USD') },
            ]} />
          <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
        </>
      )}
    </Card>
  );
}

export default function ReportsPage() {
  const [tab, setTab] = useState('academic');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Insights" title="Reports" description="Point-in-time academic and financial snapshots. The dashboard KPIs use the latest of each." />
      <Tabs tabs={[{ key: 'academic', label: 'Academic' }, { key: 'financial', label: 'Financial' }]} value={tab} onChange={setTab} />
      {tab === 'academic' ? <Academic /> : <Financial />}
    </div>
  );
}
