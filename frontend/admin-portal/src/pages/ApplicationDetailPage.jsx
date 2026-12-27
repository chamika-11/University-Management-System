import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, FormField, Input, PageHeader, Spinner, StatusBadge, formatDate, formatDateTime, useAuth } from '@ulms/shared-ui';
import { academics, admissions } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { APPLICATION_STATUSES } from './AdmissionsPage';

const STEPS = APPLICATION_STATUSES.filter((s) => s !== 'REJECTED');

function Stepper({ status }) {
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex flex-wrap gap-2">
      {STEPS.map((s, i) => (
        <li key={s} className={`rounded-full px-3 py-1 text-xs font-semibold ${status === 'REJECTED' ? 'bg-slate-100 text-slate-500' : i < current ? 'bg-emerald-100 text-emerald-800' : i === current ? 'bg-[var(--brand)] text-white' : 'bg-slate-100 text-slate-500'}`}>
          {i + 1}. {s.replace(/_/g, ' ').toLowerCase()}
        </li>
      ))}
    </ol>
  );
}

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
  const [merit, setMerit] = useState('');

  const q = useQuery({ queryKey: ['admissions', 'application', id], queryFn: () => admissions.get(id) });
  const app = q.data?.application;
  const program = useQuery({ queryKey: ['academics', 'program', app?.programId], queryFn: () => academics.programsAll().then((d) => (d.programs || []).find((p) => p._id === app.programId)), enabled: !!app?.programId });

  const keys = [['admissions']];
  const evaluate = useAction((score) => admissions.evaluate(id, score), { invalidate: keys, success: (d) => `Eligibility recorded: ${d.application.status.replace(/_/g, ' ').toLowerCase()}` });
  const offer = useAction(() => admissions.offer(id), { invalidate: keys, success: 'Offer letter generated' });
  const confirm = useAction(() => admissions.confirm(id), { invalidate: keys, success: 'Admission confirmed' });

  if (q.isPending) return <Spinner label="Loading application" />;
  if (q.isError) return <ErrorState message={q.error.response?.status === 404 ? 'Application not found.' : q.error.message} />;

  const s = app.status;
  const meritNum = Number(merit);
  const meritValid = merit !== '' && meritNum >= 0 && meritNum <= 100;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={<Link to="/admissions">← Admissions</Link>} title={`${app.firstName} ${app.lastName}`} description={`${app.email}${app.phone ? ` · ${app.phone}` : ''} · applied ${formatDate(app.createdAt)}`} actions={<StatusBadge status={s} />} />
      <Card className="p-6"><Stepper status={s} /></Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Application</h3>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
            <div><dt className="text-[var(--text-muted)]">Program</dt><dd className="font-semibold">{program.data ? `${program.data.code} · ${program.data.name}` : app.programId}</dd></div>
            <div><dt className="text-[var(--text-muted)]">Cycle</dt><dd className="font-semibold">{app.cycleId?.name || app.cycleId}</dd></div>
            <div><dt className="text-[var(--text-muted)]">Merit score</dt><dd className="font-semibold">{app.meritScore || '-'}</dd></div>
            <div><dt className="text-[var(--text-muted)]">Last update</dt><dd className="font-semibold">{formatDateTime(app.updatedAt)}</dd></div>
            {app.offerLetterUrl && <div className="sm:col-span-2"><dt className="text-[var(--text-muted)]">Offer letter</dt><dd><a className="font-semibold text-[var(--brand)] underline" href={app.offerLetterUrl} target="_blank" rel="noreferrer">Open offer letter</a></dd></div>}
            {app.feeInvoiceId && <div className="sm:col-span-2"><dt className="text-[var(--text-muted)]">Fee invoice</dt><dd className="font-mono text-xs">{app.feeInvoiceId}</dd></div>}
          </dl>
          <h4 className="mt-6 text-sm font-semibold">Documents</h4>
          {(app.documents || []).length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">The applicant hasn’t uploaded documents yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white">
              {app.documents.map((d, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold">{d.docType}</span>
                  <a className="text-[var(--brand)] underline" href={d.fileUrl} target="_blank" rel="noreferrer">View</a>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Next step</h3>
          {!isAdmin && <p className="mt-3 text-sm text-[var(--text-muted)]">Staff can review applications; an administrator records decisions.</p>}
          {isAdmin && (s === 'APPLIED' || s === 'DOCUMENT_SUBMITTED') && (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-[var(--text-muted)]">Score the application. The service decides eligibility from the merit score.</p>
              <FormField label="Merit score (0–100)" error={merit !== '' && !meritValid ? 'Enter a number from 0 to 100' : null}>
                <Input type="number" min={0} max={100} value={merit} onChange={(e) => setMerit(e.target.value)} />
              </FormField>
              <Button disabled={!meritValid} loading={evaluate.isPending} onClick={() => evaluate.mutate(meritNum)}>Record eligibility</Button>
            </div>
          )}
          {isAdmin && s === 'ELIGIBILITY_CHECKED' && (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-[var(--text-muted)]">The applicant is eligible. Generate the offer letter; they accept it from the applicant flow.</p>
              <Button loading={offer.isPending} onClick={() => offer.mutate()}>Generate offer</Button>
            </div>
          )}
          {isAdmin && s === 'OFFER_GENERATED' && (
            <p className="mt-4 text-sm text-[var(--text-muted)]">Waiting for the applicant to accept the offer.</p>
          )}
          {isAdmin && (s === 'OFFER_ACCEPTED' || s === 'FEE_PAID') && (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-[var(--text-muted)]">
                {s === 'FEE_PAID' ? 'Fee received.' : 'Offer accepted. The admission fee has not been recorded as paid yet; confirm only if it was waived or paid offline.'} Confirming admits the applicant.
              </p>
              <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>Confirm admission</Button>
            </div>
          )}
          {s === 'CONFIRMED' && <p className="mt-4 text-sm font-semibold text-[var(--success)]">Admission confirmed.</p>}
          {s === 'REJECTED' && <p className="mt-4 text-sm font-semibold text-[var(--danger)]">This application was rejected.</p>}
        </Card>
      </div>
    </div>
  );
}
