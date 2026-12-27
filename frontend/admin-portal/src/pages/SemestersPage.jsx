import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge, Table, Tabs, formatDate, formatDateTime } from '@ulms/shared-ui';
import { academics, grading } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { useUserEmails } from '../components/pickers';

const SEM_STATUSES = ['UPCOMING', 'ACTIVE', 'COMPLETED', 'ARCHIVED'];
const afterStart = (v, vals) => (v && vals.startDate && v <= vals.startDate ? 'Must be after the start date' : null);
const toDate = (v) => (v ? String(v).slice(0, 10) : '');

function Sections({ semester }) {
  const navigate = useNavigate();
  const facultyEmails = useUserEmails('FACULTY');
  const courses = useQuery({ queryKey: ['academics', 'courses', 'all'], queryFn: () => academics.courses({ limit: 100 }) });
  const q = useQuery({ queryKey: ['academics', 'sections', semester._id], queryFn: () => academics.semesterSections(semester._id) });
  const [open, setOpen] = useState(false);
  const create = useAction((v) => academics.createSection({ ...v, semesterId: semester._id }), {
    invalidate: [['academics', 'sections']], success: 'Section created', onSuccess: () => setOpen(false),
  });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Sections</h3>
        <Button size="sm" onClick={() => setOpen(true)}>New section</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" onRowClick={(s) => navigate(`/semesters/sections/${s._id}`)} rows={q.data?.sections || []} emptyMessage="No sections in this semester yet."
          columns={[
            { key: 'course', label: 'Course', render: (s) => <span className="font-semibold">{s.courseId?.code} · {s.courseId?.title}</span> },
            { key: 'sectionCode', label: 'Section' },
            { key: 'facultyId', label: 'Instructor', render: (s) => (s.facultyId ? facultyEmails[s.facultyId] || s.facultyId : <span className="text-[var(--accent)]">Unassigned</span>) },
            { key: 'seats', label: 'Seats', render: (s) => `${s.enrolled}/${s.capacity}${s.waitlisted ? ` (+${s.waitlisted} waitlist)` : ''}` },
            { key: 'deliveryMode', label: 'Mode', render: (s) => s.deliveryMode?.replace('_', ' ').toLowerCase() },
            { key: 'isActive', label: 'Status', render: (s) => <StatusBadge status={s.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title={`New section · ${semester.name}`} initial={{ capacity: 40, deliveryMode: 'IN_PERSON' }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'courseId', label: 'Course', type: 'select', required: true, full: true, options: (courses.data?.items || []).map((c) => ({ value: c._id, label: `${c.code} · ${c.title}` })) },
          { name: 'sectionCode', label: 'Section code', placeholder: 'A', hint: 'Leave blank to generate one', transform: (v) => v.toUpperCase() },
          { name: 'capacity', label: 'Capacity', type: 'number', required: true, min: 1, max: 500, transform: Math.round },
          { name: 'facultyId', label: 'Instructor', type: 'select', options: Object.entries(facultyEmails).map(([value, label]) => ({ value, label })) },
          { name: 'deliveryMode', label: 'Delivery', type: 'select', required: true, options: ['IN_PERSON', 'ONLINE', 'HYBRID'] },
          { name: 'room', label: 'Room' },
          { name: 'schedule', label: 'Schedule note', placeholder: 'Mon/Wed 09:00' },
        ]} />
    </div>
  );
}

function Windows({ semester }) {
  const q = useQuery({ queryKey: ['academics', 'windows', semester._id], queryFn: () => academics.windows({ semesterId: semester._id }) });
  const [open, setOpen] = useState(false);
  const keys = [['academics', 'windows']];
  const create = useAction((v) => academics.createWindow({ ...v, semesterId: semester._id, openDate: new Date(v.openDate).toISOString(), closeDate: new Date(v.closeDate).toISOString() }), {
    invalidate: keys, success: 'Registration window created', onSuccess: () => setOpen(false),
  });
  const close = useAction(academics.closeWindow, { invalidate: keys, success: 'Window closed' });
  const now = Date.now();
  const state = (w) => (!w.isActive ? 'CLOSED' : new Date(w.openDate) > now ? 'UPCOMING' : new Date(w.closeDate) < now ? 'EXPIRED' : 'OPEN');

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[var(--brand-strong)]">Registration windows</h3>
          <p className="text-xs text-[var(--text-muted)]">Once a semester has any window, students can enroll only while one is open.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>New window</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={q.data?.windows || []} emptyMessage="No windows: enrollment is unrestricted for this semester."
          columns={[
            { key: 'type', label: 'Type' },
            { key: 'openDate', label: 'Opens', render: (w) => formatDateTime(w.openDate) },
            { key: 'closeDate', label: 'Closes', render: (w) => formatDateTime(w.closeDate) },
            { key: 'state', label: 'State', render: (w) => <StatusBadge status={state(w)} /> },
            { key: 'actions', label: '', render: (w) => (w.isActive && state(w) !== 'EXPIRED' ? <Button size="sm" variant="secondary" loading={close.isPending && close.variables === w._id} onClick={() => close.mutate(w._id)}>Close now</Button> : null) },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New registration window" initial={{ type: 'REGULAR' }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'type', label: 'Type', type: 'select', required: true, options: ['REGULAR', 'LATE', 'ADD_DROP'], full: true },
          { name: 'openDate', label: 'Opens', type: 'datetime', required: true },
          { name: 'closeDate', label: 'Closes', type: 'datetime', required: true, validate: (v, vals) => (v && vals.openDate && v <= vals.openDate ? 'Must be after the opening time' : null) },
        ]} />
    </div>
  );
}

export default function SemestersPage() {
  const years = useQuery({ queryKey: ['academics', 'academic-years'], queryFn: academics.academicYears });
  const sems = useQuery({ queryKey: ['academics', 'semesters'], queryFn: academics.semestersAll });
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('sections');
  const [modal, setModal] = useState(null); // 'year' | 'semester' | 'edit'
  const [publishing, setPublishing] = useState(false);

  const list = sems.data?.semesters || [];
  const semester = list.find((s) => s._id === selected);
  useEffect(() => {
    if (!selected && list.length) setSelected((list.find((s) => s.status === 'ACTIVE') || list[0])._id);
  }, [list, selected]);

  const keys = [['academics', 'semesters'], ['academics', 'academic-years']];
  const createYear = useAction(academics.createAcademicYear, { invalidate: keys, success: 'Academic year created', onSuccess: () => setModal(null) });
  const createSem = useAction(academics.createSemester, { invalidate: keys, success: 'Semester created', onSuccess: (d) => { setModal(null); setSelected(d.semester._id); } });
  const updateSem = useAction((v) => academics.updateSemester(semester._id, v), { invalidate: keys, success: 'Semester updated', onSuccess: () => setModal(null) });
  const publish = useAction(() => grading.publish(semester._id), { success: (d) => d?.message || 'Grades published', onSuccess: () => setPublishing(false) });

  if (sems.isPending || years.isPending) return <Spinner label="Loading semesters" />;
  if (sems.isError) return <ErrorState message={sems.error.message} onRetry={sems.refetch} />;

  const yearOptions = (years.data?.academicYears || []).map((y) => ({ value: y._id, label: y.year }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Semesters & sections"
        description="Plan terms, open registration and staff course sections. Only one semester can be active at a time."
        actions={<><Button variant="secondary" onClick={() => setModal('year')}>New academic year</Button><Button onClick={() => setModal('semester')} disabled={!yearOptions.length}>New semester</Button></>}
      />

      {list.length === 0 ? (
        <EmptyState title="No semesters yet" message={yearOptions.length ? 'Create a semester to start scheduling sections.' : 'Create an academic year first, then add semesters to it.'} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
          <Card className="p-3">
            <ul className="space-y-1">
              {list.map((s) => (
                <li key={s._id}>
                  <button type="button" onClick={() => setSelected(s._id)} className={`w-full rounded-2xl px-4 py-3 text-left transition ${s._id === selected ? 'bg-[var(--surface-soft)]' : 'hover:bg-[var(--surface-soft)]/60'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--brand-strong)]">{s.name}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">{s.academicYearId?.year} · {formatDate(s.startDate)} – {formatDate(s.endDate)}</div>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {semester && (
            <div className="space-y-4">
              <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <div className="text-lg font-semibold text-[var(--brand-strong)]">{semester.name}</div>
                  <div className="text-sm text-[var(--text-muted)]">{formatDate(semester.startDate)} – {formatDate(semester.endDate)}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {semester.status !== 'ACTIVE' && <Button size="sm" variant="secondary" loading={updateSem.isPending} onClick={() => updateSem.mutate({ status: 'ACTIVE' })}>Make active</Button>}
                  <Button size="sm" variant="secondary" onClick={() => setModal('edit')}>Edit</Button>
                  <Button size="sm" onClick={() => setPublishing(true)}>Publish grades</Button>
                </div>
              </Card>
              <Tabs tabs={[{ key: 'sections', label: 'Sections' }, { key: 'windows', label: 'Registration windows' }]} value={tab} onChange={setTab} />
              <Card className="p-6">{tab === 'sections' ? <Sections semester={semester} /> : <Windows semester={semester} />}</Card>
            </div>
          )}
        </div>
      )}

      <EntityFormModal open={modal === 'year'} onClose={() => setModal(null)} title="New academic year" loading={createYear.isPending} onSubmit={createYear.mutate}
        fields={[
          { name: 'year', label: 'Label', required: true, placeholder: '2027/28', full: true },
          { name: 'startDate', label: 'Starts', type: 'date', required: true },
          { name: 'endDate', label: 'Ends', type: 'date', required: true, validate: afterStart },
        ]} />
      <EntityFormModal open={modal === 'semester'} onClose={() => setModal(null)} title="New semester" initial={{ number: 1 }} loading={createSem.isPending} onSubmit={createSem.mutate}
        fields={[
          { name: 'academicYearId', label: 'Academic year', type: 'select', required: true, options: yearOptions },
          { name: 'number', label: 'Number in year', type: 'number', required: true, min: 1, transform: Math.round },
          { name: 'name', label: 'Name', required: true, placeholder: 'Fall 2027', full: true },
          { name: 'startDate', label: 'Starts', type: 'date', required: true },
          { name: 'endDate', label: 'Ends', type: 'date', required: true, validate: afterStart },
        ]} />
      {semester && (
        <EntityFormModal open={modal === 'edit'} onClose={() => setModal(null)} title={`Edit ${semester.name}`} loading={updateSem.isPending} onSubmit={updateSem.mutate}
          initial={{ name: semester.name, status: semester.status, startDate: toDate(semester.startDate), endDate: toDate(semester.endDate) }}
          fields={[
            { name: 'name', label: 'Name', required: true, full: true },
            { name: 'startDate', label: 'Starts', type: 'date', required: true },
            { name: 'endDate', label: 'Ends', type: 'date', required: true, validate: afterStart },
            { name: 'status', label: 'Status', type: 'select', required: true, options: SEM_STATUSES, hint: 'Activating this semester completes the current active one.' },
          ]} />
      )}
      <ConfirmDialog open={publishing} title={`Publish grades for ${semester?.name}?`} message="Students will see every submitted grade for this semester, and published grades can only change through an appeal." confirmLabel="Publish" loading={publish.isPending} onConfirm={() => publish.mutate()} onCancel={() => setPublishing(false)} />
    </div>
  );
}
