import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, DAYS, ErrorState, FormField, PageHeader, StatusBadge, Table, Tabs, formatDate, titleCase } from '@ulms/shared-ui';
import { timetable } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { SemesterSelect, useCourseCodes, useUserEmails } from '../components/pickers';

// TimeSlot.dayOfWeek follows JavaScript: 0 = Sunday … 6 = Saturday.
const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((n) => ({ value: String(n), label: titleCase(DAYS[(n + 6) % 7]) }));
const dayName = (n) => titleCase(DAYS[(Number(n) + 6) % 7] || '');
const minutes = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const timeAfter = (v, vals) => (v && vals.startTime && minutes(v) <= minutes(vals.startTime) ? 'Must end after it starts' : null);

function WeekGrid() {
  const [semesterId, setSemesterId] = useState('');
  const facultyEmails = useUserEmails('FACULTY');
  const codes = useCourseCodes();
  const q = useQuery({ queryKey: ['timetable', 'semester', semesterId], queryFn: () => timetable.semesterSchedules(semesterId), enabled: !!semesterId });
  const [cancelling, setCancelling] = useState(null);
  const cancel = useAction((v) => timetable.cancelClass(cancelling._id, v), { invalidate: [['timetable']], success: 'Class cancelled and students notified', onSuccess: () => setCancelling(null) });

  const schedules = q.data?.schedules || [];
  const byDay = DAY_OPTIONS.map((d) => ({
    ...d,
    items: schedules.filter((s) => String(s.timeSlotId?.dayOfWeek) === d.value).sort((a, b) => minutes(a.timeSlotId.startTime) - minutes(b.timeSlotId.startTime)),
  })).filter((d) => d.items.length || ['1', '2', '3', '4', '5'].includes(d.value));

  return (
    <Card className="p-6">
      <div className="mb-5 max-w-sm"><FormField label="Semester"><SemesterSelect value={semesterId} onChange={setSemesterId} /></FormField></div>
      {!semesterId ? <p className="text-sm text-[var(--text-muted)]">Pick a semester to see its weekly timetable.</p> : q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          {byDay.map((d) => (
            <div key={d.value} className="rounded-2xl border border-[var(--border)] bg-white p-3">
              <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">{d.label}</div>
              {d.items.length === 0 && <p className="text-xs text-[var(--text-muted)]">No classes</p>}
              <ul className="space-y-2">
                {d.items.map((s) => (
                  <li key={s._id} className="rounded-xl bg-[var(--surface-soft)] p-2 text-xs">
                    <div className="font-semibold text-[var(--brand-strong)]">{s.timeSlotId.startTime}–{s.timeSlotId.endTime}</div>
                    <div>{codes[s.courseId] || 'Course'} · {s.classroomId?.code}</div>
                    <div className="truncate text-[var(--text-muted)]">{facultyEmails[s.facultyId] || s.facultyId}</div>
                    <button type="button" className="mt-1 font-semibold text-[var(--danger)]" onClick={() => setCancelling(s)}>Cancel a class</button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <EntityFormModal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel one class meeting" submitLabel="Cancel class" loading={cancel.isPending} onSubmit={(v) => cancel.mutate(v)} initial={{ reason: 'OTHER' }}
        fields={[
          { name: 'cancelledDate', label: 'Date of the class', type: 'date', required: true },
          { name: 'reason', label: 'Reason', type: 'select', required: true, options: ['FACULTY_ABSENT', 'HOLIDAY', 'EMERGENCY', 'MAINTENANCE', 'OTHER'] },
          { name: 'makeUpDate', label: 'Make-up date', type: 'date' },
          { name: 'note', label: 'Note to students', type: 'textarea' },
        ]} />
    </Card>
  );
}

function TimeSlots() {
  const q = useQuery({ queryKey: ['timetable', 'timeslots'], queryFn: timetable.timeSlots });
  const [open, setOpen] = useState(false);
  const create = useAction((v) => timetable.createTimeSlot({ ...v, dayOfWeek: Number(v.dayOfWeek), durationMin: minutes(v.endTime) - minutes(v.startTime) }), {
    invalidate: [['timetable', 'timeslots']], success: 'Time slot added', onSuccess: () => setOpen(false),
  });
  const rows = [...(q.data?.timeSlots || [])].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7) || minutes(a.startTime) - minutes(b.startTime));
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)}>New time slot</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={rows} emptyMessage="No time slots."
          columns={[
            { key: 'day', label: 'Day', render: (t) => dayName(t.dayOfWeek) },
            { key: 'startTime', label: 'Starts' },
            { key: 'endTime', label: 'Ends' },
            { key: 'durationMin', label: 'Minutes' },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New time slot" initial={{ dayOfWeek: '1' }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'dayOfWeek', label: 'Day', type: 'select', required: true, options: DAY_OPTIONS, full: true },
          { name: 'startTime', label: 'Starts', type: 'time', required: true },
          { name: 'endTime', label: 'Ends', type: 'time', required: true, validate: timeAfter },
        ]} />
    </Card>
  );
}

function Classrooms() {
  const q = useQuery({ queryKey: ['timetable', 'classrooms'], queryFn: timetable.classrooms });
  const [open, setOpen] = useState(false);
  const create = useAction(timetable.createClassroom, { invalidate: [['timetable', 'classrooms']], success: 'Classroom added', onSuccess: () => setOpen(false) });
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)}>New classroom</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={q.data?.classrooms || []} emptyMessage="No classrooms."
          columns={[
            { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
            { key: 'name', label: 'Name' },
            { key: 'building', label: 'Building', render: (r) => `${r.building || '-'}${r.floor ? `, floor ${r.floor}` : ''}` },
            { key: 'type', label: 'Type', render: (r) => titleCase(r.type) },
            { key: 'capacity', label: 'Seats' },
            { key: 'isAvailable', label: 'Status', render: (r) => <StatusBadge status={r.isAvailable === false ? 'INACTIVE' : 'ACTIVE'} /> },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New classroom" initial={{ type: 'LECTURE_HALL' }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'name', label: 'Name', required: true },
          { name: 'code', label: 'Code', required: true, transform: (v) => v.toUpperCase() },
          { name: 'building', label: 'Building' },
          { name: 'floor', label: 'Floor', type: 'number', transform: Math.round },
          { name: 'capacity', label: 'Seats', type: 'number', required: true, min: 1, transform: Math.round },
          { name: 'type', label: 'Type', type: 'select', required: true, options: ['LECTURE_HALL', 'LAB', 'SEMINAR_ROOM', 'TUTORIAL_ROOM', 'OUTDOOR'] },
        ]} />
    </Card>
  );
}

function Holidays() {
  const q = useQuery({ queryKey: ['timetable', 'holidays'], queryFn: () => timetable.holidays() });
  const [open, setOpen] = useState(false);
  const create = useAction(timetable.addHoliday, { invalidate: [['timetable', 'holidays']], success: 'Holiday added', onSuccess: () => setOpen(false) });
  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)}>New holiday</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <Table loading={q.isPending} rowKey="_id" rows={q.data?.holidays || []} emptyMessage="No holidays on the calendar."
          columns={[
            { key: 'date', label: 'Date', render: (h) => formatDate(h.date) },
            { key: 'name', label: 'Name', render: (h) => <span className="font-semibold">{h.name}</span> },
            { key: 'type', label: 'Type', render: (h) => titleCase(h.type) },
            { key: 'description', label: 'Notes' },
          ]} />
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="New holiday" initial={{ type: 'PUBLIC' }} loading={create.isPending} onSubmit={create.mutate}
        fields={[
          { name: 'name', label: 'Name', required: true, full: true },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'type', label: 'Type', type: 'select', required: true, options: ['PUBLIC', 'UNIVERSITY', 'EXAM_PERIOD', 'SEMESTER_BREAK'] },
          { name: 'description', label: 'Notes', type: 'textarea' },
        ]} />
    </Card>
  );
}

const TABS = [
  { key: 'week', label: 'Weekly timetable' },
  { key: 'slots', label: 'Time slots' },
  { key: 'rooms', label: 'Classrooms' },
  { key: 'holidays', label: 'Holidays' },
];

export default function TimetablePage() {
  const [tab, setTab] = useState('week');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academics" title="Timetable" description="Time slots, classrooms and the holiday calendar. Schedule sections from each section’s page." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'week' && <WeekGrid />}
      {tab === 'slots' && <TimeSlots />}
      {tab === 'rooms' && <Classrooms />}
      {tab === 'holidays' && <Holidays />}
    </div>
  );
}
