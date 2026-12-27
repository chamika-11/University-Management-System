import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, ErrorState, PageHeader, Select, Spinner, StatusBadge, SyllabusEditor, Table, Tabs, FormField } from '@ulms/shared-ui';
import { academics } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { CourseSelect } from '../components/pickers';
import { COURSE_LEVELS, COURSE_TYPES } from './CatalogPage';

function Prerequisites({ courseId }) {
  const q = useQuery({ queryKey: ['academics', 'prerequisites', courseId], queryFn: () => academics.prerequisites(courseId) });
  const [requires, setRequires] = useState('');
  const [grade, setGrade] = useState('PASS');
  const add = useAction(() => academics.addPrerequisite(courseId, { requiresCourseId: requires, minimumGrade: grade }), {
    invalidate: [['academics', 'prerequisites', courseId]], success: 'Prerequisite added', onSuccess: () => setRequires(''),
  });
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  return (
    <div className="space-y-5">
      <Table loading={q.isPending} rowKey="_id" rows={q.data?.prerequisites || []} emptyMessage="This course has no prerequisites."
        columns={[
          { key: 'code', label: 'Requires', render: (p) => <span className="font-semibold">{p.requiresCourseId?.code} · {p.requiresCourseId?.title}</span> },
          { key: 'minimumGrade', label: 'Minimum grade' },
        ]} />
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_160px_auto]">
        <FormField label="Add prerequisite"><CourseSelect value={requires} onChange={setRequires} /></FormField>
        <FormField label="Minimum grade"><Select value={grade} onChange={(e) => setGrade(e.target.value)} options={['PASS', 'D', 'C', 'B', 'A']} /></FormField>
        <Button disabled={!requires || requires === courseId} loading={add.isPending} onClick={() => add.mutate()}>Add</Button>
      </div>
      {requires === courseId && <p className="text-xs text-[var(--danger)]">A course can’t require itself.</p>}
    </div>
  );
}

export default function CourseDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState('syllabus');
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ['academics', 'course', id], queryFn: () => academics.course(id) });
  const course = q.data?.course;
  const save = useAction((v) => academics.updateCourse(id, v), { invalidate: [['academics', 'course', id], ['academics', 'courses']], success: 'Course updated', onSuccess: () => setEditing(false) });

  if (q.isPending) return <Spinner label="Loading course" />;
  if (q.isError) return <ErrorState message={q.error.response?.status === 404 ? 'Course not found.' : q.error.message} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link to="/catalog">← Catalog</Link>}
        title={`${course.code} · ${course.title}`}
        description={`${course.credits} credits · ${course.type} · ${course.level} · ${course.departmentId?.name || ''}`}
        actions={<><StatusBadge status={course.isActive === false ? 'INACTIVE' : 'ACTIVE'} /><Button variant="secondary" onClick={() => setEditing(true)}>Edit details</Button></>}
      />
      {course.description && <Card className="p-6 text-sm leading-6 text-[var(--text)]">{course.description}</Card>}
      <Tabs tabs={[{ key: 'syllabus', label: 'Syllabus' }, { key: 'prereqs', label: 'Prerequisites' }]} value={tab} onChange={setTab} />
      <Card className="p-6">{tab === 'syllabus' ? <SyllabusEditor courseId={id} /> : <Prerequisites courseId={id} />}</Card>

      <EntityFormModal open={editing} onClose={() => setEditing(false)} title="Edit course" initial={course} loading={save.isPending} onSubmit={save.mutate}
        fields={[
          { name: 'title', label: 'Title', required: true, full: true },
          { name: 'credits', label: 'Credits', type: 'number', required: true, min: 0, max: 20 },
          { name: 'type', label: 'Type', type: 'select', required: true, options: COURSE_TYPES },
          { name: 'level', label: 'Level', type: 'select', required: true, options: COURSE_LEVELS },
          { name: 'isActive', label: 'Active (offered)', type: 'checkbox' },
          { name: 'description', label: 'Description', type: 'textarea' },
        ]} />
    </div>
  );
}
