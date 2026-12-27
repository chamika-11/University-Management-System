import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge, Button, Card, DatePicker, ErrorState, FormField, Pagination, Select, Spinner, StatusBadge, Table,
  formatDate, formatDateTime, parseError, useAction, useToast,
} from '@ulms/shared-ui';
import { attendance } from '../../api/faculty';
import { keys, semesterIdOf, useMySchedule, useRoster } from '../../hooks/useTeaching';

const STATUSES = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'];
const TONE = { PRESENT: 'success', LATE: 'warning', ABSENT: 'danger', EXCUSED: 'brand' };
const todayLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

function MarkSheet({ sessionId, sectionId, onClosed }) {
  const qc = useQueryClient();
  const toast = useToast();
  const roster = useRoster(sectionId);
  const q = useQuery({ queryKey: keys.attendanceSession(sessionId), queryFn: () => attendance.session(sessionId) });
  const [marks, setMarks] = useState({});
  const saved = useMemo(() => Object.fromEntries((q.data?.records || []).map((r) => [r.studentId, r.status])), [q.data]);
  useEffect(() => { setMarks(saved); }, [saved]);
  const session = q.data?.session;
  const open = session?.status === 'OPEN';

  const invalidate = [keys.attendanceSession(sessionId), keys.attendanceSessions(sectionId)];
  const save = useAction(attendance.bulkMark, { invalidate, success: 'Attendance saved' });
  const close = useAction(attendance.close, { invalidate, success: 'Session closed. Unmarked students count as absent.', onSuccess: onClosed });

  if (q.isPending || roster.isPending) return <Spinner />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  const unsaved = roster.students.filter((e) => marks[e.studentId] && marks[e.studentId] !== saved[e.studentId]);
  const unmarked = roster.students.filter((e) => !marks[e.studentId]).length;
  const counts = STATUSES.map((s) => [s, Object.values(marks).filter((m) => m === s).length]);

  const saveThenClose = async () => {
    try {
      if (unsaved.length) await attendance.bulkMark({ id: sessionId, marks: unsaved.map((e) => ({ studentId: e.studentId, status: marks[e.studentId] })) });
      close.mutate(sessionId);
    } catch (e) {
      toast.error(parseError(e));
      qc.invalidateQueries({ queryKey: keys.attendanceSession(sessionId) });
    }
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Session on {formatDate(session.sessionDate)}</h3>
          <p className="text-sm text-[var(--text-muted)]">Opened {formatDateTime(session.openedAt)} {session.closedAt && `· closed ${formatDateTime(session.closedAt)}`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {counts.map(([s, n]) => <Badge key={s} tone={TONE[s]}>{n} {s.toLowerCase()}</Badge>)}
          {unmarked > 0 && <Badge>{unmarked} unmarked</Badge>}
        </div>
      </div>
      {open && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setMarks((m) => Object.fromEntries(roster.students.map((e) => [e.studentId, m[e.studentId] || 'PRESENT'])))}>Mark the rest present</Button>
          <Button size="sm" disabled={!unsaved.length} loading={save.isPending} onClick={() => save.mutate({ id: sessionId, marks: unsaved.map((e) => ({ studentId: e.studentId, status: marks[e.studentId] })) })}>Save {unsaved.length || ''}</Button>
          <Button size="sm" variant="danger" loading={close.isPending} onClick={saveThenClose}>Save &amp; close session</Button>
        </div>
      )}
      <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
        {roster.students.map((e) => (
          <li key={e.studentId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <span className="text-sm font-semibold">{roster.name(e.studentId)}</span>
            {open ? (
              <div role="radiogroup" aria-label={`Attendance for ${roster.name(e.studentId)}`} className="flex gap-1">
                {STATUSES.map((s) => (
                  <button
                    key={s} type="button" role="radio" aria-checked={marks[e.studentId] === s}
                    onClick={() => setMarks((m) => ({ ...m, [e.studentId]: s }))}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${marks[e.studentId] === s ? 'bg-[var(--brand)] text-white' : 'bg-[var(--surface-soft)] text-[var(--text-muted)] hover:bg-slate-200'}`}
                  >
                    {s[0] + s.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            ) : <StatusBadge status={saved[e.studentId] || 'ABSENT'} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function AttendanceTab({ section, sectionId, initialScheduleId }) {
  const [page, setPage] = useState(1);
  const [active, setActive] = useState(null);
  const schedule = useMySchedule();
  const slots = schedule.items.filter((s) => String(s.sectionId) === String(sectionId));
  const [scheduleId, setScheduleId] = useState(initialScheduleId || '');
  const [date, setDate] = useState(todayLocal());
  const sessions = useQuery({ queryKey: [...keys.attendanceSessions(sectionId), page], queryFn: () => attendance.sectionSessions(sectionId, { page, limit: 10 }), placeholderData: (p) => p });
  const openNow = (sessions.data?.items || []).find((s) => s.status === 'OPEN');
  useEffect(() => { if (!scheduleId && slots.length) setScheduleId(String(slots[0].scheduleId)); }, [slots.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (openNow && !active) setActive(openNow._id); }, [openNow?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const openSession = useAction(attendance.open, {
    invalidate: [keys.attendanceSessions(sectionId)],
    success: 'Attendance session opened',
    onSuccess: (s) => setActive(s._id),
  });

  return (
    <div className="space-y-4">
      {!openNow && (
        <Card className="p-5">
          <h3 className="font-semibold">Take attendance</h3>
          {schedule.isPending ? <Spinner /> : slots.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">This section has no timetabled classes yet, so attendance can’t be opened. Ask the registrar to schedule it.</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <FormField label="Class">
                <Select value={scheduleId} onChange={(e) => setScheduleId(e.target.value)} options={slots.map((s) => ({ value: String(s.scheduleId), label: `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][s.dayOfWeek]} ${s.startTime}–${s.endTime}${s.room ? ` · ${s.room}` : ''}` }))} />
              </FormField>
              <FormField label="Date"><DatePicker value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} /></FormField>
              <Button loading={openSession.isPending} disabled={!scheduleId || !date} onClick={() => openSession.mutate({ scheduleId, sectionId, semesterId: semesterIdOf(section), sessionDate: new Date(`${date}T12:00:00`).toISOString() })}>Open session</Button>
            </div>
          )}
        </Card>
      )}
      {active && <MarkSheet key={active} sessionId={active} sectionId={sectionId} onClosed={() => {}} />}
      <h3 className="pt-2 font-semibold">Past sessions</h3>
      {sessions.isError ? <ErrorState message={parseError(sessions.error)} onRetry={sessions.refetch} /> : (
        <Table
          loading={sessions.isPending}
          rows={sessions.data?.items || []}
          emptyMessage="No sessions yet."
          onRowClick={(s) => setActive(s._id)}
          columns={[
            { key: 'date', label: 'Date', render: (s) => formatDate(s.sessionDate) },
            { key: 'status', label: 'Status', render: (s) => <StatusBadge status={s.status} /> },
            { key: 'present', label: 'Present', render: (s) => (s.status === 'CLOSED' ? `${s.presentCount}/${s.totalStudents}` : '—') },
            { key: 'absent', label: 'Absent', render: (s) => (s.status === 'CLOSED' ? s.absentCount : '—') },
            { key: 'view', label: '', render: (s) => <span className="text-sm font-semibold text-[var(--brand)]">{s._id === active ? 'Showing' : 'View'}</span> },
          ]}
        />
      )}
      <Pagination pagination={sessions.data?.pagination} onPageChange={setPage} />
    </div>
  );
}
