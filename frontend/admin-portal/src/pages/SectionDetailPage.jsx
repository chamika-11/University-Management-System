import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, DAYS, ErrorState, PageHeader, Pagination, Spinner, StatCard, StatusBadge, Table, Tabs, formatDate, titleCase } from '@ulms/shared-ui';
import { academics, timetable } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { useUserEmails } from '../components/pickers';

const dayName = (n) => titleCase(DAYS[(Number(n) + 6) % 7] || ''); // TimeSlot.dayOfWeek: 0 = Sunday

function Roster({ sectionId }) {
  const [page, setPage] = useState(1);
  const studentEmails = useUserEmails('STUDENT');
  const q = useQuery({ queryKey: ['academics', 'roster', sectionId, page], queryFn: () => academics.sectionEnrollments(sectionId, { page, limit: 25 }) });
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  return (
    <>
      <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No students enrolled."
        columns={[
          { key: 'studentId', label: 'Student', render: (e) => (<Link className="font-semibold text-[var(--brand)]" to={`/users/${e.studentId}`}>{studentEmails[e.studentId] || e.studentId}</Link>) },
          { key: 'status', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
          { key: 'type', label: 'Type', render: (e) => e.type || '-' },
          { key: 'enrolledAt', label: 'Enrolled', render: (e) => formatDate(e.enrolledAt || e.createdAt) },
        ]} />
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </>
  );
}

function Schedule({ section }) {
  const facultyEmails = useUserEmails('FACULTY');
  const q = useQuery({ queryKey: ['timetable', 'section', section._id], queryFn: () => timetable.sectionSchedules(section._id) });
  const slots = useQuery({ queryKey: ['timetable', 'timeslots'], queryFn: timetable.timeSlots });
  const rooms = useQuery({ queryKey: ['timetable', 'classrooms'], queryFn: timetable.classrooms });
  const [open, setOpen] = useState(false);
  const create = useAction(
    (v) => timetable.createSchedule({ ...v, sectionId: section._id, semesterId: section.semesterId._id, courseId: section.courseId._id, facultyId: section.facultyId }),
    { invalidate: [['timetable']], success: 'Class scheduled', onSuccess: () => setOpen(false) },
  );
  if (q.isError) return <ErrorState message={q.error.message} onRetry={q.refetch} />;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--text-muted)]">Weekly meetings for this section.</p>
        <Button size="sm" disabled={!section.facultyId} onClick={() => setOpen(true)} title={section.facultyId ? undefined : 'Assign an instructor first'}>Add meeting</Button>
      </div>
      <Table loading={q.isPending} rowKey="_id" rows={q.data?.schedules || []} emptyMessage="Not on the timetable yet."
        columns={[
          { key: 'day', label: 'Day', render: (s) => dayName(s.timeSlotId?.dayOfWeek) },
          { key: 'time', label: 'Time', render: (s) => `${s.timeSlotId?.startTime || ''}–${s.timeSlotId?.endTime || ''}` },
          { key: 'room', label: 'Room', render: (s) => s.classroomId?.code || '-' },
          { key: 'faculty', label: 'Instructor', render: (s) => facultyEmails[s.facultyId] || s.facultyId },
          { key: 'range', label: 'Effective', render: (s) => `${formatDate(s.effectiveFrom)} – ${formatDate(s.effectiveTo)}` },
        ]} />
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="Add weekly meeting" loading={create.isPending} onSubmit={create.mutate}
        initial={{ effectiveFrom: String(section.semesterId?.startDate || '').slice(0, 10), effectiveTo: String(section.semesterId?.endDate || '').slice(0, 10) }}
        fields={[
          { name: 'timeSlotId', label: 'Time slot', type: 'select', required: true, options: (slots.data?.timeSlots || []).map((t) => ({ value: t._id, label: `${dayName(t.dayOfWeek)} ${t.startTime}–${t.endTime}` })) },
          { name: 'classroomId', label: 'Classroom', type: 'select', required: true, options: (rooms.data?.classrooms || []).map((r) => ({ value: r._id, label: `${r.code} · ${r.name} (${r.capacity})` })) },
          { name: 'effectiveFrom', label: 'From', type: 'date', required: true },
          { name: 'effectiveTo', label: 'To', type: 'date', required: true },
        ]} />
    </div>
  );
}

export default function SectionDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState('roster');
  const [editing, setEditing] = useState(false);
  const facultyEmails = useUserEmails('FACULTY');
  const q = useQuery({ queryKey: ['academics', 'section', id], queryFn: () => academics.section(id) });
  const section = q.data?.section;
  const save = useAction((v) => academics.updateSection(id, v), { invalidate: [['academics', 'section', id], ['academics', 'sections']], success: 'Section updated', onSuccess: () => setEditing(false) });

  if (q.isPending) return <Spinner label="Loading section" />;
  if (q.isError) return <ErrorState message={q.error.response?.status === 404 ? 'Section not found.' : q.error.message} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<Link to="/semesters">← Semesters</Link>}
        title={`${section.courseId?.code} · Section ${section.sectionCode}`}
        description={`${section.courseId?.title} · ${section.semesterId?.name}`}
        actions={<><StatusBadge status={section.isActive ? 'ACTIVE' : 'INACTIVE'} /><Button variant="secondary" onClick={() => setEditing(true)}>Edit section</Button></>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Enrolled" value={`${section.enrolled}/${section.capacity}`} detail={`${Math.max(0, section.capacity - section.enrolled)} seats left`} accent />
        <StatCard label="Waitlist" value={section.waitlisted || 0} detail="Promoted automatically when a seat opens" />
        <StatCard label="Instructor" value={<span className="text-base">{section.facultyId ? facultyEmails[section.facultyId] || 'Assigned' : 'Unassigned'}</span>} detail={section.deliveryMode?.replace('_', ' ').toLowerCase()} />
        <StatCard label="Room" value={<span className="text-base">{section.room || 'TBD'}</span>} detail={section.schedule || 'No schedule note'} />
      </div>
      <Tabs tabs={[{ key: 'roster', label: 'Roster' }, { key: 'schedule', label: 'Timetable' }]} value={tab} onChange={setTab} />
      <Card className="p-6">{tab === 'roster' ? <Roster sectionId={id} /> : <Schedule section={section} />}</Card>

      <EntityFormModal open={editing} onClose={() => setEditing(false)} title="Edit section" loading={save.isPending} onSubmit={save.mutate}
        initial={{ facultyId: section.facultyId || '', capacity: section.capacity, room: section.room, schedule: section.schedule, deliveryMode: section.deliveryMode, isActive: section.isActive }}
        fields={[
          { name: 'facultyId', label: 'Instructor', type: 'select', options: Object.entries(facultyEmails).map(([value, label]) => ({ value, label })), full: true },
          { name: 'capacity', label: 'Capacity', type: 'number', required: true, min: Math.max(1, section.enrolled), max: 500, hint: `At least ${section.enrolled} (currently enrolled)`, transform: Math.round },
          { name: 'deliveryMode', label: 'Delivery', type: 'select', required: true, options: ['IN_PERSON', 'ONLINE', 'HYBRID'] },
          { name: 'room', label: 'Room' },
          { name: 'schedule', label: 'Schedule note' },
          { name: 'isActive', label: 'Open for enrollment', type: 'checkbox' },
        ]} />
    </div>
  );
}
