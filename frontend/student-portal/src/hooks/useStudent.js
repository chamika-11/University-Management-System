import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useAuth } from '@ulms/shared-ui';
import { assignments, bff, catalog, enrollment, quizzes } from '../api/student';

export const keys = {
  dashboard: ['bff', 'student'],
  timetable: ['bff', 'student', 'timetable'],
  enrollments: ['enrollments'],
  waitlists: ['enrollments', 'waitlist'],
  courses: (params) => ['catalog', 'courses', params],
  course: (id) => ['catalog', 'course', id],
  sections: (courseId) => ['catalog', 'sections', courseId],
  windows: ['catalog', 'windows'],
  modules: (courseId) => ['content', 'modules', courseId],
  module: (id) => ['content', 'module', id],
  progress: (courseId) => ['content', 'progress', courseId],
  assignments: (sectionId) => ['assignments', sectionId],
  assignment: (id) => ['assignments', 'detail', id],
  mySubmission: (id) => ['assignments', 'mine', id],
  quizzes: (sectionId) => ['quizzes', sectionId],
  quiz: (id) => ['quizzes', 'detail', id],
  attempts: (id) => ['quizzes', 'attempts', id],
  grades: ['grades'],
  appeals: ['grades', 'appeals'],
  invoices: ['finance', 'invoices'],
  balance: ['finance', 'balance'],
  loans: ['library', 'loans'],
};

export const courseOf = (section) => (section?.courseId && typeof section.courseId === 'object' ? section.courseId : null);
export const idOf = (x) => String(x?._id ?? x ?? '');

/** Active (confirmed or pending) enrollments with populated section and course. */
export function useMyEnrollments() {
  const q = useQuery({ queryKey: keys.enrollments, queryFn: enrollment.mine });
  const active = useMemo(() => (q.data || []).filter((e) => ['CONFIRMED', 'PENDING'].includes(e.status) && e.sectionId), [q.data]);
  return { ...q, all: q.data || [], active };
}

/** The enrollment for one section, if the student is in it. */
export function useEnrollmentFor(sectionId) {
  const q = useMyEnrollments();
  const enr = q.active.find((e) => idOf(e.sectionId) === String(sectionId));
  return { ...q, enrollment: enr, section: enr?.sectionId, course: courseOf(enr?.sectionId) };
}

/** Course lookup by id, for records that only carry a courseId (grades, exams). */
export function useCourseMap() {
  const q = useQuery({ queryKey: keys.courses({ limit: 100 }), queryFn: () => catalog.courses({ limit: 100 }), staleTime: 5 * 60_000 });
  return useMemo(() => Object.fromEntries((q.data?.items || []).map((c) => [String(c._id), c])), [q.data]);
}

/** The student's weekly classes as WeeklyTimetable items. */
export function useMyTimetable() {
  const q = useQuery({ queryKey: keys.timetable, queryFn: bff.timetable });
  const items = useMemo(() => (q.data || []).filter((s) => s.timeSlotId).map((s) => {
    const c = courseOf(s.section);
    return {
      id: s._id,
      sectionId: s.sectionId,
      dayOfWeek: s.timeSlotId.dayOfWeek,
      startTime: s.timeSlotId.startTime,
      endTime: s.timeSlotId.endTime,
      title: c?.code || 'Class',
      subtitle: [c?.title, s.type?.toLowerCase()].filter(Boolean).join(' · '),
      room: s.classroomId?.code || '',
    };
  }), [q.data]);
  return { ...q, items };
}

/**
 * Upcoming assignment deadlines and open quizzes across all enrolled sections,
 * soonest first.
 */
export function useUpcomingWork() {
  const { active } = useMyEnrollments();
  const sectionIds = active.map((e) => idOf(e.sectionId));
  const courseBySection = Object.fromEntries(active.map((e) => [idOf(e.sectionId), courseOf(e.sectionId)]));
  const results = useQueries({
    queries: sectionIds.flatMap((id) => [
      { queryKey: keys.assignments(id), queryFn: () => assignments.list(id) },
      { queryKey: keys.quizzes(id), queryFn: () => quizzes.list(id) },
    ]),
  });
  const now = Date.now();
  const items = [];
  results.forEach((r, i) => {
    const sectionId = sectionIds[Math.floor(i / 2)];
    const course = courseBySection[sectionId];
    for (const x of r.data?.items || []) {
      if (i % 2 === 0) {
        if (new Date(x.dueDate) > now) items.push({ kind: 'assignment', id: x._id, sectionId, course, title: x.title, due: x.dueDate });
      } else if (!x.closesAt || new Date(x.closesAt) > now) {
        if (!x.opensAt || new Date(x.opensAt) <= now) items.push({ kind: 'quiz', id: x._id, sectionId, course, title: x.title, due: x.closesAt });
      }
    }
  });
  const t = (x) => (x.due ? new Date(x.due).getTime() : Number.MAX_SAFE_INTEGER);
  items.sort((a, b) => t(a) - t(b));
  return { items, isPending: results.some((r) => r.isPending) };
}

export function useStudentId() {
  return useAuth().user?.id;
}
