import React from 'react';
import { Link } from 'react-router-dom';
import {
  Card, ErrorState, PageHeader, Spinner, StatCard, StatusBadge, Table, formatCurrency, formatDateTime, formatNumber, useAuth,
} from '@ulms/shared-ui';
import { useQuery } from '@tanstack/react-query';
import { bff } from '../api/admin';

const FUNNEL = ['APPLIED', 'DOCUMENT_SUBMITTED', 'ELIGIBILITY_CHECKED', 'OFFER_GENERATED', 'OFFER_ACCEPTED', 'FEE_PAID', 'CONFIRMED', 'REJECTED'];

export default function DashboardPage() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['bff', 'admin', 'dashboard'], queryFn: bff.adminDashboard, refetchInterval: 60_000 });

  if (query.isPending) return <Spinner label="Loading dashboard" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />;

  const { data = {}, errors = {}, status } = query.data;
  const admissions = data.admissionsStats?.data;
  const kpis = data.kpis?.data;
  const audit = data.recentAudit?.data || [];
  const unread = data.notifications?.data?.count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title={`Welcome back${user?.email ? `, ${user.email.split('@')[0]}` : ''}`} description="Live figures from admissions, reporting and the audit trail." />

      {status === 'degraded' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Some panels could not load: {Object.keys(errors).join(', ')}. The rest of the dashboard is up to date.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Applications this cycle" value={admissions ? formatNumber(admissions.total) : '—'} detail={admissions?.cycleName || 'No active cycle'} accent />
        <StatCard label="Students (last report)" value={kpis?.academic ? formatNumber(kpis.academic.totalStudents) : '—'} detail={kpis?.academic ? `Avg CGPA ${Number(kpis.academic.averageCgpa || 0).toFixed(2)}` : 'Generate an academic report'} />
        <StatCard label="Fee collection" value={kpis?.financial?.collectionRate != null ? `${kpis.financial.collectionRate}%` : '—'} detail={kpis?.financial ? `${formatCurrency(kpis.financial.totalUnpaid, kpis.financial.currency || 'USD')} outstanding` : 'Generate a financial report'} />
        <StatCard label="Audit events (24h)" value={kpis ? formatNumber(kpis.auditEventsLast24h) : '—'} detail={`${unread} unread notifications`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.5fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Admissions funnel</h3>
            <Link to="/admissions" className="text-sm font-semibold text-[var(--brand)]">Open</Link>
          </div>
          {!admissions ? (
            <p className="mt-4 text-sm text-[var(--text-muted)]">Admissions data is unavailable.</p>
          ) : (
            <ul className="mt-5 space-y-3">
              {FUNNEL.map((s) => {
                const n = admissions.byStatus?.[s] || 0;
                const pct = admissions.total ? (n / admissions.total) * 100 : 0;
                return (
                  <li key={s}>
                    <div className="flex justify-between text-sm">
                      <StatusBadge status={s} />
                      <span className="font-semibold">{n}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-[var(--surface-strong)]">
                      <div className="h-2 rounded-full bg-[var(--brand)]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Recent activity</h3>
            <Link to="/reports/audit" className="text-sm font-semibold text-[var(--brand)]">Audit trail</Link>
          </div>
          <div className="mt-5">
            <Table
              rowKey="_id"
              columns={[
                { key: 'action', label: 'Action' },
                { key: 'userId', label: 'User', render: (r) => <span className="font-mono text-xs">{r.userId || 'system'}</span> },
                { key: 'timestamp', label: 'When', render: (r) => formatDateTime(r.timestamp || r.createdAt) },
              ]}
              rows={audit}
              emptyMessage="No audit events recorded yet."
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
