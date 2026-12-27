import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, FileUpload, FormField, Input, PageHeader, Select, StatusBadge, Table, Tabs, downloadFile, fileUrl, formatDate, useApi } from '@ulms/shared-ui';
import { documents } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { PickedUser, UserLookup } from '../components/pickers';

const CERT_TYPES = ['DIPLOMA', 'TRANSCRIPT', 'ENROLLMENT_VERIFICATION', 'SCHOLARSHIP_AWARD'];

function Certificates() {
  const [student, setStudent] = useState(null);
  const [type, setType] = useState('ENROLLMENT_VERIFICATION');
  const q = useQuery({ queryKey: ['documents', 'certs', student?._id], queryFn: () => documents.studentCertificates(student._id), enabled: !!student });
  const issue = useAction(() => documents.issueCertificate({ studentId: student._id, certificateType: type }), { invalidate: [['documents', 'certs']], success: 'Certificate issued' });
  return (
    <Card className="space-y-5 p-6">
      {student ? <PickedUser user={student} onClear={() => setStudent(null)} /> : <UserLookup onPick={setStudent} />}
      {student && (
        <>
          <div className="grid items-end gap-3 sm:grid-cols-[280px_auto]">
            <FormField label="Certificate type"><Select value={type} onChange={(e) => setType(e.target.value)} options={CERT_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ').toLowerCase() }))} /></FormField>
            <div><Button loading={issue.isPending} onClick={() => issue.mutate()}>Issue certificate</Button></div>
          </div>
          {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
            <Table loading={q.isPending} rowKey="_id" rows={q.data?.certificates || []} emptyMessage="No certificates issued."
              columns={[
                { key: 'certificateType', label: 'Type', render: (c) => c.certificateType.replace(/_/g, ' ').toLowerCase() },
                { key: 'issueDate', label: 'Issued', render: (c) => formatDate(c.issueDate) },
                { key: 'verificationToken', label: 'Verification code', render: (c) => <span className="font-mono text-xs">{c.verificationToken}</span> },
                { key: 'fileUrl', label: '', render: (c) => <a className="font-semibold text-[var(--brand)] underline" href={c.fileUrl} target="_blank" rel="noreferrer">Open</a> },
              ]} />
          )}
        </>
      )}
    </Card>
  );
}

function Verify() {
  const [token, setToken] = useState('');
  const [submitted, setSubmitted] = useState('');
  const q = useQuery({ queryKey: ['documents', 'verify', submitted], queryFn: () => documents.verify(submitted), enabled: !!submitted, retry: false });
  return (
    <Card className="space-y-4 p-6">
      <form className="grid items-end gap-3 sm:grid-cols-[1fr_auto]" onSubmit={(e) => { e.preventDefault(); setSubmitted(token.trim()); }}>
        <FormField label="Verification code"><Input value={token} onChange={(e) => setToken(e.target.value)} /></FormField>
        <Button type="submit" disabled={!token.trim()}>Verify</Button>
      </form>
      {submitted && (q.isPending ? null : q.isError ? (
        <ErrorState title="Not verified" message={q.error.response?.status === 404 ? 'No certificate matches this code.' : q.error.message} />
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-semibold"><StatusBadge status="VALID" /> Genuine certificate</div>
          <pre className="mt-2 whitespace-pre-wrap text-xs">{JSON.stringify(q.data, null, 2)}</pre>
        </div>
      ))}
    </Card>
  );
}

function Upload() {
  const api = useApi();
  const [files, setFiles] = useState([]);
  return (
    <Card className="space-y-4 p-6">
      <p className="text-sm text-[var(--text-muted)]">Upload PDFs, images or Office files (10 MB max). Files uploaded here are private to signed-in users.</p>
      <FileUpload onUploaded={(f) => setFiles((list) => [f, ...list])} />
      {files.length > 0 && (
        <Table rowKey="_id" rows={files}
          columns={[
            { key: 'originalName', label: 'File' },
            { key: 'mimeType', label: 'Type' },
            { key: 'sizeBytes', label: 'Size', render: (f) => `${Math.ceil(f.sizeBytes / 1024)} KB` },
            { key: 'id', label: 'File id', render: (f) => <span className="font-mono text-xs">{f._id}</span> },
            { key: 'dl', label: '', render: (f) => <Button size="sm" variant="secondary" onClick={() => downloadFile(api, fileUrl(f), f.originalName)}>Download</Button> },
          ]} />
      )}
    </Card>
  );
}

export default function DocumentsPage() {
  const [tab, setTab] = useState('certs');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operations" title="Documents" description="Issue signed certificates, verify them, and upload files." />
      <Tabs tabs={[{ key: 'certs', label: 'Certificates' }, { key: 'verify', label: 'Verify' }, { key: 'upload', label: 'Upload' }]} value={tab} onChange={setTab} />
      {tab === 'certs' && <Certificates />}
      {tab === 'verify' && <Verify />}
      {tab === 'upload' && <Upload />}
    </div>
  );
}
