import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, Input, Modal, PageHeader, Pagination, Table, formatDateTime, useDebounce } from '@ulms/shared-ui';
import { reports } from '../api/admin';

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const [userId, setUserId] = useState('');
  const [detail, setDetail] = useState(null);
  const uid = useDebounce(userId.trim(), 400);
  const q = useQuery({ queryKey: ['reports', 'audit', page, uid], queryFn: () => reports.audit({ page, limit: 25, userId: uid || undefined }), placeholderData: (p) => p });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Insights" title="Audit trail" description="Every domain event recorded by the reporting service, newest first." />
      <Card className="p-6">
        <div className="mb-4 max-w-md">
          <Input placeholder="Filter by user id…" value={userId} onChange={(e) => { setUserId(e.target.value); setPage(1); }} aria-label="Filter by user id" />
        </div>
        {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
          <>
            <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No audit events." onRowClick={setDetail}
              columns={[
                { key: 'timestamp', label: 'When', render: (r) => formatDateTime(r.timestamp || r.createdAt) },
                { key: 'action', label: 'Event', render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span> },
                { key: 'userId', label: 'User', render: (r) => <span className="font-mono text-xs">{r.userId || 'system'}</span> },
                { key: 'ipAddress', label: 'IP', render: (r) => r.ipAddress || '-' },
              ]} />
            <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
          </>
        )}
      </Card>
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.action} footer={<Button variant="secondary" onClick={() => setDetail(null)}>Close</Button>}>
        <pre className="max-h-[60vh] overflow-auto rounded-xl bg-[var(--surface-soft)] p-4 text-xs">{JSON.stringify(detail?.details ?? {}, null, 2)}</pre>
      </Modal>
    </div>
  );
}
