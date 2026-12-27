import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, EmptyState, PageHeader, QueryState, downloadFile, formatDate, isStoredFile, titleCase, useApi } from '@ulms/shared-ui';
import { documents } from '../api/student';

export default function CertificatesPage() {
  const api = useApi();
  const q = useQuery({ queryKey: ['certificates'], queryFn: documents.certificates });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Services" title="Certificates" description="Official documents issued to you. Each has a verification code employers can check." />
      <QueryState query={q} isEmpty={(d) => !d.length} empty={<EmptyState title="No certificates yet" message="Certificates such as enrollment verification letters appear here when the registrar issues them." />}>
        {(list) => (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((c) => (
              <li key={c._id} className="rounded-2xl border border-[var(--border)] bg-white p-5">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">{formatDate(c.issueDate)}</div>
                <div className="mt-1 text-lg font-semibold text-[var(--brand-strong)]">{titleCase(c.certificateType.replace(/_/g, ' ').toLowerCase())}</div>
                <div className="mt-2 break-all font-mono text-[11px] text-[var(--text-muted)]">Verification: {c.verificationToken}</div>
                <div className="mt-3 flex gap-2">
                  {isStoredFile(c.fileUrl)
                    ? <Button size="sm" onClick={() => downloadFile(api, c.fileUrl, c.certificateType)}>Download</Button>
                    : <Button as="a" size="sm" href={c.fileUrl} target="_blank" rel="noopener noreferrer">Open</Button>}
                  <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(c.verificationToken)}>Copy code</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}
