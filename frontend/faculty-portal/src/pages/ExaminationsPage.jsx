import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Checkbox, PageHeader, Pagination, Table, academicsApi, formatDate, useApi, useAuth } from '@ulms/shared-ui';
import { exams } from '../api/faculty';
import { courseIdOf, semesterIdOf, useMySections } from '../hooks/useTeaching';

/** Read-only exam timetable; hall-ticket approval stays with administrators. */
export default function ExaminationsPage() {
  const api = useApi();
  const { user } = useAuth();
  const mine = useMySections();
  const [page, setPage] = useState(1);
  const [onlyMine, setOnlyMine] = useState(true);
  const semesterId = mine.data?.[0] ? semesterIdOf(mine.data[0]) : undefined;
  const q = useQuery({
    queryKey: ['exams', 'schedules', semesterId, page],
    queryFn: () => exams.schedules({ semesterId, page, limit: 50 }),
    enabled: !mine.isPending,
  });
  const courses = useQuery({ queryKey: ['courses', 'all'], queryFn: () => academicsApi(api).courses({ limit: 100 }), staleTime: 5 * 60_000 });
  const codeOf = useMemo(() => Object.fromEntries((courses.data?.items || []).map((c) => [String(c._id), c])), [courses.data]);
  const myCourses = useMemo(() => new Set((mine.data || []).map(courseIdOf)), [mine.data]);

  const rows = (q.data?.items || [])
    .filter((e) => !onlyMine || myCourses.has(String(e.courseId)) || e.invigilatorId === user?.id)
    .sort((a, b) => new Date(a.examDate) - new Date(b.examDate));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="Examinations"
        description="Exam timetable for the current semester. Contact the registrar to change a slot."
        actions={<Checkbox label="Only my courses and invigilation" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />}
      />
      <Table
        loading={q.isPending}
        rows={rows}
        emptyMessage="No exams scheduled."
        columns={[
          { key: 'date', label: 'Date', render: (e) => formatDate(e.examDate) },
          { key: 'time', label: 'Time', render: (e) => `${e.startTime}–${e.endTime}` },
          { key: 'course', label: 'Course', render: (e) => { const c = codeOf[String(e.courseId)]; return c ? `${c.code} · ${c.title}` : e.courseId; } },
          { key: 'room', label: 'Room', render: (e) => e.roomCode },
          { key: 'role', label: '', render: (e) => (
            <div className="flex gap-1">
              {myCourses.has(String(e.courseId)) && <Badge tone="brand">My course</Badge>}
              {e.invigilatorId === user?.id && <Badge tone="warning">Invigilating</Badge>}
            </div>
          ) },
        ]}
      />
      <Pagination pagination={q.data?.pagination} onPageChange={setPage} />
    </div>
  );
}
