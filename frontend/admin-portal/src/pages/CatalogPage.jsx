import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, Input, PageHeader, Pagination, Select, StatusBadge, Table, Tabs, useDebounce, usePagination } from '@ulms/shared-ui';
import { academics } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';

const DEGREES = ['BACHELOR', 'MASTER', 'DOCTORATE', 'DIPLOMA', 'CERTIFICATE'];
export const COURSE_TYPES = ['CORE', 'ELECTIVE', 'LAB', 'PROJECT', 'SEMINAR'];
export const COURSE_LEVELS = ['INTRODUCTORY', 'INTERMEDIATE', 'ADVANCED'];
const idOf = (x) => (x && typeof x === 'object' ? x._id : x);

function useCatalogLists() {
  const colleges = useQuery({ queryKey: ['academics', 'colleges'], queryFn: academics.colleges });
  const departments = useQuery({ queryKey: ['academics', 'departments'], queryFn: () => academics.departmentsAll() });
  return {
    colleges: colleges.data?.colleges || [],
    departments: departments.data?.departments || [],
    collegesQ: colleges,
    departmentsQ: departments,
  };
}

function Colleges() {
  const { colleges, collegesQ } = useCatalogLists();
  const [editing, setEditing] = useState(null); // null | {} | college
  const save = useAction((v) => (editing?._id ? academics.updateCollege(editing._id, v) : academics.createCollege(v)), {
    invalidate: [['academics', 'colleges']], success: 'College saved', onSuccess: () => setEditing(null),
  });
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing({})}>New college</Button></div>
      {collegesQ.isError ? <ErrorState message={collegesQ.error.message} onRetry={collegesQ.refetch} /> : (
        <Table loading={collegesQ.isPending} rowKey="_id" onRowClick={setEditing} rows={colleges} emptyMessage="No colleges yet."
          columns={[
            { key: 'code', label: 'Code', render: (c) => <span className="font-mono text-xs">{c.code}</span> },
            { key: 'name', label: 'Name', render: (c) => <span className="font-semibold">{c.name}</span> },
            { key: 'dean', label: 'Dean' },
            { key: 'isActive', label: 'Status', render: (c) => <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? 'Edit college' : 'New college'} initial={editing || {}} loading={save.isPending} onSubmit={save.mutate}
        fields={[
          { name: 'name', label: 'Name', required: true, full: true },
          { name: 'code', label: 'Code', required: true, transform: (v) => v.toUpperCase() },
          { name: 'dean', label: 'Dean' },
          { name: 'established', label: 'Established (year)', type: 'number', min: 1800, max: 2100 },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]} />
    </Card>
  );
}

function Departments() {
  const { colleges, departments, departmentsQ } = useCatalogLists();
  const [open, setOpen] = useState(false);
  const create = useAction(academics.createDepartment, { invalidate: [['academics', 'departments']], success: 'Department created', onSuccess: () => setOpen(false) });
  const collegeName = (id) => colleges.find((c) => c._id === idOf(id))?.code || '-';
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)} disabled={!colleges.length}>New department</Button></div>
      {departmentsQ.isError ? <ErrorState message={departmentsQ.error.message} onRetry={departmentsQ.refetch} /> : (
        <Table loading={departmentsQ.isPending} rowKey="_id" rows={departments} emptyMessage={colleges.length ? 'No departments yet.' : 'Create a college first.'}
          columns={[
            { key: 'code', label: 'Code', render: (d) => <span className="font-mono text-xs">{d.code}</span> },
            { key: 'name', label: 'Name', render: (d) => <span className="font-semibold">{d.name}</span> },
            { key: 'collegeId', label: 'College', render: (d) => collegeName(d.collegeId) },
            { key: 'isActive', label: 'Status', render: (d) => <StatusBadge status={d.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New department" loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'name', label: 'Name', required: true, full: true },
          { name: 'code', label: 'Code', required: true, transform: (v) => v.toUpperCase() },
          { name: 'collegeId', label: 'College', type: 'select', required: true, options: colleges.map((c) => ({ value: c._id, label: `${c.code} · ${c.name}` })) },
        ]} />
    </Card>
  );
}

function Programs() {
  const { departments } = useCatalogLists();
  const q = useQuery({ queryKey: ['academics', 'programs'], queryFn: () => academics.programsAll() });
  const [editing, setEditing] = useState(null);
  const save = useAction(
    (v) => {
      if (!editing?._id) return academics.createProgram(v);
      const { code, departmentId, ...patch } = v; // code and department are fixed after creation
      return academics.updateProgram(editing._id, patch);
    },
    { invalidate: [['academics', 'programs']], success: 'Program saved', onSuccess: () => setEditing(null) },
  );
  const deptCode = (id) => departments.find((d) => d._id === idOf(id))?.code || '-';
  const isEdit = !!editing?._id;
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing({})} disabled={!departments.length}>New program</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" onRowClick={(p) => setEditing({ ...p, departmentId: idOf(p.departmentId) })} rows={q.data?.programs || []} emptyMessage="No programs yet."
          columns={[
            { key: 'code', label: 'Code', render: (p) => <span className="font-mono text-xs">{p.code}</span> },
            { key: 'name', label: 'Name', render: (p) => <span className="font-semibold">{p.name}</span> },
            { key: 'degreeType', label: 'Degree' },
            { key: 'departmentId', label: 'Department', render: (p) => deptCode(p.departmentId) },
            { key: 'durationYears', label: 'Years' },
            { key: 'totalCredits', label: 'Credits' },
            { key: 'isActive', label: 'Status', render: (p) => <StatusBadge status={p.isActive === false ? 'INACTIVE' : 'ACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={!!editing} onClose={() => setEditing(null)} title={isEdit ? 'Edit program' : 'New program'} initial={editing || { degreeType: 'BACHELOR', isActive: true }} loading={save.isPending} onSubmit={save.mutate}
        fields={[
          { name: 'name', label: 'Name', required: true, full: true },
          ...(isEdit ? [] : [
            { name: 'code', label: 'Code', required: true, transform: (v) => v.toUpperCase() },
            { name: 'departmentId', label: 'Department', type: 'select', required: true, options: departments.map((d) => ({ value: d._id, label: `${d.code} · ${d.name}` })) },
          ]),
          { name: 'degreeType', label: 'Degree', type: 'select', required: true, options: DEGREES },
          { name: 'durationYears', label: 'Duration (years)', type: 'number', required: true, min: 1, max: 10, transform: Math.round },
          { name: 'totalCredits', label: 'Total credits', type: 'number', required: true, min: 1, transform: Math.round },
          ...(isEdit ? [{ name: 'isActive', label: 'Accepting students', type: 'checkbox' }] : []),
          { name: 'description', label: 'Description', type: 'textarea' },
        ]} />
    </Card>
  );
}

function Courses() {
  const navigate = useNavigate();
  const { departments } = useCatalogLists();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 350);
  const { params, setPage, filters, setFilters } = usePagination({ limit: 20, initialFilters: { departmentId: '', type: '' } });
  const q = useQuery({
    queryKey: ['academics', 'courses', { ...params, search }],
    queryFn: () => academics.courses(search ? { search } : params),
    placeholderData: (p) => p,
  });
  // search returns { courses } without pagination; the list endpoint returns a page
  const rows = Array.isArray(q.data?.items) ? q.data.items : q.data?.items?.courses || [];
  const create = useAction(academics.createCourse, { invalidate: [['academics', 'courses']], success: 'Course created', onSuccess: (d) => { setOpen(false); navigate(`/catalog/courses/${d.course._id}`); } });
  const deptCode = (id) => departments.find((d) => d._id === idOf(id))?.code || '-';

  return (
    <Card className="p-6">
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_160px_auto]">
        <Input placeholder="Search code or title…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search courses" />
        <Select aria-label="Department" value={filters.departmentId} onChange={(e) => setFilters((f) => ({ ...f, departmentId: e.target.value }))} options={departments.map((d) => ({ value: d._id, label: d.code }))} placeholder="All departments" disabled={!!search} />
        <Select aria-label="Type" value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))} options={COURSE_TYPES} placeholder="All types" disabled={!!search} />
        <Button onClick={() => setOpen(true)} disabled={!departments.length}>New course</Button>
      </div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" onRowClick={(c) => navigate(`/catalog/courses/${c._id}`)} rows={rows} emptyMessage="No courses found."
            columns={[
              { key: 'code', label: 'Code', render: (c) => <span className="font-mono text-xs font-semibold">{c.code}</span> },
              { key: 'title', label: 'Title', render: (c) => <span className="font-semibold">{c.title}</span> },
              { key: 'departmentId', label: 'Dept', render: (c) => deptCode(c.departmentId) },
              { key: 'credits', label: 'Credits' },
              { key: 'type', label: 'Type' },
              { key: 'level', label: 'Level' },
              { key: 'isActive', label: 'Status', render: (c) => <StatusBadge status={c.isActive === false ? 'INACTIVE' : 'ACTIVE'} /> },
            ]} />
          {!search && <Pagination pagination={q.data?.pagination} onPageChange={setPage} />}
        </>
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New course" initial={{ type: 'CORE', level: 'INTRODUCTORY', credits: 3 }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'code', label: 'Code', required: true, placeholder: 'CS101', transform: (v) => v.toUpperCase() },
          { name: 'credits', label: 'Credits', type: 'number', required: true, min: 0, max: 20 },
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'departmentId', label: 'Department', type: 'select', required: true, options: departments.map((d) => ({ value: d._id, label: `${d.code} · ${d.name}` })) },
          { name: 'type', label: 'Type', type: 'select', required: true, options: COURSE_TYPES },
          { name: 'level', label: 'Level', type: 'select', required: true, options: COURSE_LEVELS },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]} />
    </Card>
  );
}

const TABS = [
  { key: 'courses', label: 'Courses' },
  { key: 'programs', label: 'Programs' },
  { key: 'departments', label: 'Departments' },
  { key: 'colleges', label: 'Colleges' },
];

export default function CatalogPage() {
  const [tab, setTab] = useState('courses');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academics" title="Catalog" description="Colleges, departments, degree programs and the course catalog." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'courses' && <Courses />}
      {tab === 'programs' && <Programs />}
      {tab === 'departments' && <Departments />}
      {tab === 'colleges' && <Colleges />}
    </div>
  );
}
