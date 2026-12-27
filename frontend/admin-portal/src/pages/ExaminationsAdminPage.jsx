import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, ErrorState, FormField, Input, PageHeader, Pagination, Spinner, StatusBadge, Table, Tabs, formatDate } from '@ulms/shared-ui';
import { exams } from '../api/admin';
import { useAction } from '../hooks/useAction';
import { EntityFormModal } from '../components/EntityFormModal';
import { CourseSelect, PickedUser, SemesterSelect, UserLookup, useCourseCodes } from '../components/pickers';

const minutes = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };

function Schedules({ semesterId }) {
  const codes = useCourseCodes();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['exams', 'schedules', semesterId, page], queryFn: () => exams.schedules({ semesterId, page, limit: 20 }), enabled: !!semesterId });
  const create = useAction((v) => exams.createSchedule({ ...v, semesterId }), { invalidate: [['exams']], success: 'Exam scheduled', onSuccess: () => setOpen(false) });

  return (
    <Card className="p-6">
      <div className="mb-4 flex justify-end"><Button onClick={() => setOpen(true)}>Schedule exam</Button></div>
      {q.isError ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : (
        <>
          <Table loading={q.isPending} rowKey="_id" rows={q.data?.items || []} emptyMessage="No exams scheduled for this semester."
            columns={[
              { key: 'examDate', label: 'Date', render: (e) => formatDate(e.examDate) },
              { key: 'time', label: 'Time', render: (e) => `${e.startTime}–${e.endTime}` },
              { key: 'courseId', label: 'Course', render: (e) => <span className="font-semibold">{codes[e.courseId] || e.courseId}</span> },
              { key: 'roomCode', label: 'Room' },
              { key: 'examType', label: 'Type', render: (e) => e.examType || e.type || '-' },
            ]} />
          <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
        </>
      )}
      <EntityFormModal open={open} onClose={() => setOpen(false)} title="Schedule an exam" loading={create.isPending}
        onSubmit={create.mutate}
        fields={[
          { name: 'courseId', label: 'Course', type: 'custom', required: true, full: true, render: (value, setValue) => <CourseSelect value={value} onChange={setValue} /> },
          { name: 'examDate', label: 'Date', type: 'date', required: true },
          { name: 'roomCode', label: 'Room code', required: true, transform: (v) => v.toUpperCase() },
          { name: 'startTime', label: 'Starts', type: 'time', required: true },
          { name: 'endTime', label: 'Ends', type: 'time', required: true, validate: (v, vals) => (v && vals.startTime && minutes(v) <= minutes(vals.startTime) ? 'Must end after it starts' : null) },
        ]} />
    </Card>
  );
}

function HallTickets({ semesterId }) {
  const codes = useCourseCodes();
  const [student, setStudent] = useState(null);
  const [seats, setSeats] = useState({}); // examScheduleId -> seat number
  const schedules = useQuery({ queryKey: ['exams', 'schedules', semesterId, 'all'], queryFn: () => exams.schedules({ semesterId, limit: 100 }), enabled: !!semesterId });
  const ticket = useQuery({
    queryKey: ['exams', 'ticket', student?._id, semesterId],
    queryFn: async () => {
      try { return (await exams.studentTicket(student._id, semesterId)).hallTicket; } catch (err) { if (err.response?.status === 404) return null; throw err; }
    },
    enabled: !!student && !!semesterId,
  });
  const keys = [['exams', 'ticket']];
  const generate = useAction(() => exams.generateTicket({
    studentId: student._id,
    semesterId,
    exams: Object.entries(seats).filter(([, seat]) => seat.trim()).map(([examScheduleId, seatNumber]) => ({ examScheduleId, seatNumber: seatNumber.trim() })),
  }), { invalidate: keys, success: 'Hall ticket issued', onSuccess: () => setSeats({}) });
  const approve = useAction((id) => exams.approveTicket(id), { invalidate: keys, success: 'Hall ticket approved' });

  return (
    <Card className="space-y-5 p-6">
      {student ? <PickedUser user={student} onClear={() => { setStudent(null); setSeats({}); }} /> : <UserLookup onPick={setStudent} />}
      {!student ? null : ticket.isPending ? <Spinner /> : ticket.isError ? <ErrorState message={ticket.error.message} onRetry={ticket.refetch} /> : ticket.data ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm font-semibold">{ticket.data.ticketCode}</span>
            {ticket.data.isApproved ? <StatusBadge status="APPROVED" /> : <Badge tone="warning">Awaiting approval</Badge>}
            {!ticket.data.isApproved && <Button size="sm" loading={approve.isPending} onClick={() => approve.mutate(ticket.data._id)}>Approve</Button>}
          </div>
          <Table rowKey={(r) => r.examScheduleId?._id || r.examScheduleId} rows={ticket.data.exams || []}
            columns={[
              { key: 'date', label: 'Date', render: (r) => formatDate(r.examScheduleId?.examDate) },
              { key: 'time', label: 'Time', render: (r) => (r.examScheduleId ? `${r.examScheduleId.startTime}–${r.examScheduleId.endTime}` : '-') },
              { key: 'room', label: 'Room', render: (r) => r.examScheduleId?.roomCode || '-' },
              { key: 'seatNumber', label: 'Seat' },
            ]} />
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-muted)]">No hall ticket for this semester. Enter a seat number for each exam the student sits.</p>
          {(schedules.data?.items || []).length === 0 ? <p className="text-sm text-[var(--accent)]">Schedule exams for this semester first.</p> : (
            <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white">
              {schedules.data.items.map((e) => (
                <li key={e._id} className="grid items-center gap-3 px-4 py-3 text-sm sm:grid-cols-[1fr_160px]">
                  <span>{formatDate(e.examDate)} · {e.startTime}–{e.endTime} · {e.roomCode} · <span className="font-semibold">{codes[e.courseId] || e.courseId}</span></span>
                  <Input aria-label="Seat number" placeholder="Seat" value={seats[e._id] || ''} onChange={(ev) => setSeats({ ...seats, [e._id]: ev.target.value })} />
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <Button disabled={!Object.values(seats).some((v) => v.trim())} loading={generate.isPending} onClick={() => generate.mutate()}>Issue hall ticket</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export default function ExaminationsAdminPage() {
  const [semesterId, setSemesterId] = useState('');
  const [tab, setTab] = useState('schedules');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academics" title="Examinations" description="Exam timetable and hall tickets. Students see approved tickets in their portal." />
      <Card className="p-6"><div className="max-w-sm"><FormField label="Semester"><SemesterSelect value={semesterId} onChange={setSemesterId} /></FormField></div></Card>
      {!semesterId ? <EmptyState title="Pick a semester" /> : (
        <>
          <Tabs tabs={[{ key: 'schedules', label: 'Exam schedule' }, { key: 'tickets', label: 'Hall tickets' }]} value={tab} onChange={setTab} />
          {tab === 'schedules' ? <Schedules semesterId={semesterId} /> : <HallTickets semesterId={semesterId} />}
        </>
      )}
    </div>
  );
}
