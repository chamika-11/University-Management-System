import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, EmptyState, PageHeader, Spinner, formatDate } from '@ulms/shared-ui';
import { exams } from '../api/student';
import { useCourseMap } from '../hooks/useStudent';

export default function ExamsPage() {
  const courses = useCourseMap();
  const ticket = useQuery({ queryKey: ['exams', 'ticket'], queryFn: exams.ticket });
  const t = ticket.data;
  const rows = [...(t?.exams || [])].filter((x) => x.examScheduleId).sort((a, b) => new Date(a.examScheduleId.examDate) - new Date(b.examScheduleId.examDate));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learning" title="Examinations" description="Your exam timetable and hall ticket." />
      {ticket.isPending ? <Spinner /> : !t ? (
        <EmptyState title="No hall ticket yet" message="The examinations office issues hall tickets before the exam period." />
      ) : (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">Hall ticket</div>
              <div className="font-mono text-2xl font-semibold text-[var(--brand-strong)]">{t.ticketCode}</div>
            </div>
            {t.isApproved ? <Badge tone="success">Approved</Badge> : <Badge tone="warning">Awaiting approval</Badge>}
          </div>
          {!t.isApproved && <p className="text-sm text-[var(--text-muted)]">Bring an approved hall ticket to every exam. Contact the examinations office if approval is delayed.</p>}
          <ul className="space-y-2">
            {rows.map((x) => {
              const e = x.examScheduleId;
              const c = courses[String(e.courseId)];
              return (
                <li key={x._id} className="flex flex-col gap-1 rounded-2xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold">{c ? `${c.code} · ${c.title}` : 'Exam'}</div>
                    <div className="text-sm text-[var(--text-muted)]">{formatDate(e.examDate)} · {e.startTime}–{e.endTime}</div>
                  </div>
                  <div className="flex gap-2 text-sm"><Badge>Room {e.roomCode}</Badge><Badge tone="brand">Seat {x.seatNumber}</Badge></div>
                </li>
              );
            })}
          </ul>
          <button type="button" className="text-sm font-semibold text-[var(--brand)] print:hidden" onClick={() => window.print()}>Print hall ticket</button>
        </Card>
      )}
    </div>
  );
}
