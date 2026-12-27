import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, EmptyState, PageHeader, QueryState, StatusBadge, formatDate, useAction } from '@ulms/shared-ui';
import { admissions } from '../api/student';

const STEPS = ['APPLIED', 'DOCUMENT_SUBMITTED', 'ELIGIBILITY_CHECKED', 'OFFER_GENERATED', 'OFFER_ACCEPTED', 'FEE_PAID', 'CONFIRMED'];
const LABEL = { APPLIED: 'Applied', DOCUMENT_SUBMITTED: 'Documents', ELIGIBILITY_CHECKED: 'Evaluated', OFFER_GENERATED: 'Offer', OFFER_ACCEPTED: 'Accepted', FEE_PAID: 'Fee paid', CONFIRMED: 'Confirmed' };

export default function AdmissionPage() {
  const q = useQuery({ queryKey: ['admissions', 'mine'], queryFn: admissions.mine });
  const accept = useAction(admissions.accept, { invalidate: [['admissions', 'mine'], ['finance']], success: 'Offer accepted. Your admission fee invoice is under Fees.' });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Registration" title="Admission" description="Track your application and respond to offers." />
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No applications" message="Applications made with your account email appear here." />}>
        {(list) => list.map((a) => {
          const at = STEPS.indexOf(a.status);
          return (
            <Card key={a._id} className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--brand-strong)]">{a.firstName} {a.lastName}</div>
                  <div className="text-sm text-[var(--text-muted)]">Applied {formatDate(a.createdAt)}{a.meritScore ? ` · merit score ${a.meritScore}` : ''}</div>
                </div>
                <StatusBadge status={a.status} />
              </div>
              {a.status === 'REJECTED' ? <p className="text-sm text-[var(--text-muted)]">This application was not successful.</p> : (
                <ol className="flex flex-wrap gap-2">
                  {STEPS.map((s, i) => (
                    <li key={s} className={`rounded-full px-3 py-1 text-xs font-semibold ${i <= at ? 'bg-[var(--brand)] text-white' : 'bg-[var(--surface-soft)] text-[var(--text-muted)]'}`}>{i + 1}. {LABEL[s]}</li>
                  ))}
                </ol>
              )}
              {a.status === 'OFFER_GENERATED' && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-indigo-50 p-4">
                  <p className="text-sm">You have an offer of admission.</p>
                  <Button loading={accept.isPending} onClick={() => accept.mutate(a._id)}>Accept offer</Button>
                </div>
              )}
            </Card>
          );
        })}
      </QueryState>
    </div>
  );
}
