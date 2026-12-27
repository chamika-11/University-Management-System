import React from 'react';

export function Card({ children, className = '', ...rest }) {
  return (
    <section {...rest} className={`portal-card rounded-3xl ${className}`}>
      {children}
    </section>
  );
}

const TONES = {
  default: 'bg-slate-100 text-slate-700',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
  brand: 'bg-sky-100 text-sky-800',
};

export function Badge({ children, tone = 'default', className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone] || TONES.default} ${className}`}>
      {children}
    </span>
  );
}

/** Maps common backend status strings to a badge tone. */
export function StatusBadge({ status }) {
  const s = String(status || '').toUpperCase();
  const tone =
    ['ACTIVE', 'CONFIRMED', 'PAID', 'PUBLISHED', 'GRADED', 'APPROVED', 'ACCEPTED', 'COMPLETED', 'SENT', 'PRESENT', 'OPEN', 'RESOLVED', 'ENROLLED', 'RETURNED', 'COMPLETE', 'OFFER_ACCEPTED', 'FEE_PAID', 'UP', 'LIVE'].includes(s) ? 'success'
      : ['PENDING', 'SUBMITTED', 'WAITLISTED', 'DRAFT', 'UNDER_REVIEW', 'PARTIAL', 'LATE', 'IN_PROGRESS', 'UPCOMING', 'SCHEDULED', 'OFFERED', 'BORROWED', 'APPLIED', 'DOCUMENT_SUBMITTED', 'ELIGIBILITY_CHECKED', 'OFFER_GENERATED', 'UNPAID'].includes(s) ? 'warning'
        : ['DROPPED', 'REJECTED', 'FAILED', 'OVERDUE', 'VOID', 'LOCKED', 'SUSPENDED', 'ABSENT', 'CANCELLED', 'EXPIRED', 'CLOSED', 'INACTIVE', 'DENIED', 'DOWN'].includes(s) ? 'danger'
          : 'default';
  return <Badge tone={tone}>{s.replace(/_/g, ' ') || '-'}</Badge>;
}

export function Spinner({ label = 'Loading', className = '' }) {
  return (
    <div role="status" className={`flex items-center gap-2 text-sm text-[var(--text-muted)] ${className}`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent" aria-hidden />
      {label}…
    </div>
  );
}

export function FullPageSpinner({ label }) {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label={label} />
    </div>
  );
}

export function ErrorState({ title = 'Unable to load content', message = 'Please try again.', onRetry }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <div className="font-semibold">{title}</div>
      <div className="mt-1 text-red-800">{message}</div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-3 text-sm font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-white/60 px-6 py-10 text-center">
      <div className="text-base font-semibold text-[var(--brand-strong)]">{title}</div>
      {message && <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonRow({ lines = 3 }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-4 animate-pulse rounded bg-[var(--surface-strong)]" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function StatCard({ label, value, detail, accent = false }) {
  return (
    <div className={`rounded-3xl border p-5 ${accent ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-[var(--border)] bg-white'}`}>
      <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${accent ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>{label}</div>
      <div className="mt-3 text-3xl font-semibold">{value}</div>
      {detail && <div className={`mt-2 text-sm ${accent ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>{detail}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--accent)]">{eyebrow}</p>}
        <h2 className="mt-1 text-2xl font-semibold text-[var(--brand-strong)]">{title}</h2>
        {description && <p className="mt-1 text-sm text-[var(--text-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value = 0, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-xs text-[var(--text-muted)]">
          <span>{label}</span>
          <span>{pct.toFixed(0)}%</span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-strong)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Renders a React Query result: spinner, error with retry, or children(data). */
export function QueryState({ query, children, empty, isEmpty, loadingLabel }) {
  if (query.isPending) return <div className="py-6"><Spinner label={loadingLabel} /></div>;
  if (query.isError) {
    const msg = query.error?.response?.data?.message || query.error?.message;
    return <ErrorState message={msg} onRetry={() => query.refetch()} />;
  }
  if (isEmpty && isEmpty(query.data)) return empty || <EmptyState />;
  return children(query.data);
}
