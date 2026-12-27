import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button, Card, DatePicker, ErrorState, FormField, Input, Modal, PageHeader, Pagination, Select, StatCard, StatusBadge, Table, Tabs, formatDate, usePagination, Checkbox,
} from '@ulms/shared-ui';
import { admissions } from '../api/admin';
import { useAction } from '../hooks/useAction';

export const APPLICATION_STATUSES = ['APPLIED', 'DOCUMENT_SUBMITTED', 'ELIGIBILITY_CHECKED', 'OFFER_GENERATED', 'OFFER_ACCEPTED', 'FEE_PAID', 'CONFIRMED', 'REJECTED'];

function Applications() {
  const navigate = useNavigate();
  const { params, setPage, filters, setFilters } = usePagination({ limit: 20, initialFilters: { status: '' } });
  const q = useQuery({ queryKey: ['admissions', 'applications', params], queryFn: () => admissions.list(params), placeholderData: (p) => p });
  const stats = useQuery({ queryKey: ['admissions', 'stats'], queryFn: () => admissions.stats() });
  const by = stats.data?.byStatus || {};

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Applications" value={stats.data?.total ?? '—'} detail={stats.data?.cycleName || 'All cycles'} accent />
        <StatCard label="Awaiting review" value={(by.APPLIED || 0) + (by.DOCUMENT_SUBMITTED || 0)} detail="Applied or documents in" />
        <StatCard label="Offers out" value={(by.OFFER_GENERATED || 0) + (by.OFFER_ACCEPTED || 0)} detail="Generated or accepted" />
        <StatCard label="Confirmed" value={by.CONFIRMED || 0} detail={`${by.REJECTED || 0} rejected`} />
      </div>
      <Card className="p-6">
        <div className="mb-4 max-w-xs">
          <Select aria-label="Status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} options={APPLICATION_STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, ' ') }))} placeholder="All statuses" />
        </div>
        {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
          <>
            <Table
              loading={q.isPending}
              rowKey="_id"
              onRowClick={(a) => navigate(`/admissions/${a._id}`)}
              columns={[
                { key: 'name', label: 'Applicant', render: (a) => <div><div className="font-semibold">{a.firstName} {a.lastName}</div><div className="text-xs text-[var(--text-muted)]">{a.email}</div></div> },
                { key: 'programId', label: 'Program', render: (a) => <span className="font-mono text-xs">{a.programId}</span> },
                { key: 'meritScore', label: 'Merit', render: (a) => (a.meritScore ? a.meritScore : '-') },
                { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
                { key: 'createdAt', label: 'Applied', render: (a) => formatDate(a.createdAt) },
              ]}
              rows={q.data?.items || []}
              emptyMessage="No applications yet."
            />
            <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}

function Cycles() {
  const [open, setOpen] = useState(false);
  const empty = { name: '', code: '', startDate: '', endDate: '', isActive: true };
  const [form, setForm] = useState(empty);
  const q = useQuery({ queryKey: ['admissions', 'cycles'], queryFn: admissions.cycles });
  const create = useAction(admissions.createCycle, { invalidate: [['admissions']], success: 'Cycle created', onSuccess: () => { setOpen(false); setForm(empty); } });
  const valid = form.name && form.code && form.startDate && form.endDate && form.endDate > form.startDate;

  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)}>New cycle</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table
          loading={q.isPending}
          rowKey="_id"
          columns={[
            { key: 'name', label: 'Cycle' },
            { key: 'code', label: 'Code', render: (c) => <span className="font-mono text-xs">{c.code}</span> },
            { key: 'startDate', label: 'Opens', render: (c) => formatDate(c.startDate) },
            { key: 'endDate', label: 'Closes', render: (c) => formatDate(c.endDate) },
            { key: 'isActive', label: 'Status', render: (c) => <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
          ]}
          rows={q.data?.cycles || []}
          emptyMessage="No admission cycles. Applicants can't apply until one is active."
        />
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New admission cycle"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!valid} loading={create.isPending} onClick={() => create.mutate(form)}>Create</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" required className="sm:col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Fall 2027 intake" /></FormField>
          <FormField label="Code" required hint="Applicants quote this code"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="FALL-2027" /></FormField>
          <div className="flex items-end pb-2"><Checkbox label="Active now" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /></div>
          <FormField label="Opens" required><DatePicker value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></FormField>
          <FormField label="Closes" required error={form.endDate && form.startDate && form.endDate <= form.startDate ? 'Must be after the opening date' : null}><DatePicker value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></FormField>
        </div>
      </Modal>
    </Card>
  );
}

export default function AdmissionsPage() {
  const [tab, setTab] = useState('applications');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="People" title="Admissions" description="Review applications, score eligibility, issue offers and confirm admissions." />
      <Tabs tabs={[{ key: 'applications', label: 'Applications' }, { key: 'cycles', label: 'Admission cycles' }]} value={tab} onChange={setTab} />
      {tab === 'applications' ? <Applications /> : <Cycles />}
    </div>
  );
}
