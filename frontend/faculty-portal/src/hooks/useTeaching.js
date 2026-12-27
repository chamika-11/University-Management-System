import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@ulms/shared-ui';
import { people, sections, timetable } from '../api/faculty';

export const keys = {
  sections: ['sections', 'mine'],
  section: (id) => ['sections', id],
  roster: (id) => ['sections', id, 'roster'],
  names: (ids) => ['students', 'names', ids],
  schedule: (id) => ['timetable', 'faculty', id],
  modules: (courseId) => ['content', 'modules', courseId],
  module: (id) => ['content', 'module', id],
  announcements: (sectionId) => ['content', 'announcements', sectionId],
  live: (sectionId) => ['content', 'live', sectionId],
  progress: (courseId, sectionId) => ['content', 'progress', courseId, sectionId],
  assignments: (sectionId) => ['assignments', sectionId],
  submissions: (id) => ['assignments', 'submissions', id],
  pending: ['assignments', 'pending'],
  quizzes: (sectionId) => ['quizzes', sectionId],
  quiz: (id) => ['quizzes', 'detail', id],
  attempts: (id) => ['quizzes', 'attempts', id],
  grades: (sectionId) => ['grades', sectionId],
  appeals: ['grades', 'appeals'],
  attendanceSessions: (sectionId) => ['attendance', 'sections', sectionId],
  attendanceSession: (id) => ['attendance', 'session', id],
};

export const courseOf = (section) => (section?.courseId && typeof section.courseId === 'object' ? section.courseId : null);
export const courseIdOf = (section) => String(section?.courseId?._id ?? section?.courseId ?? '');
export const semesterIdOf = (section) => String(section?.semesterId?._id ?? section?.semesterId ?? '');
export const sectionLabel = (section) => {
  const c = courseOf(section);
  return c ? `${c.code} · ${c.title}` : 'Section';
};

export function useMySections() {
  return useQuery({ queryKey: keys.sections, queryFn: () => sections.mine() });
}

export function useSection(id) {
  return useQuery({ queryKey: keys.section(id), queryFn: () => sections.get(id), enabled: !!id });
}

/** Section roster plus a `name(studentId)` lookup resolved from student profiles. */
export function useRoster(sectionId) {
  const roster = useQuery({ queryKey: keys.roster(sectionId), queryFn: () => sections.roster(sectionId), enabled: !!sectionId });
  const ids = useMemo(() => (roster.data?.items || []).map((e) => e.studentId).sort(), [roster.data]);
  const names = useStudentNames(ids);
  return { ...roster, students: roster.data?.items || [], ...names };
}

/** Resolve names for any list of student user ids (max 100 at a time). */
export function useStudentNames(ids = []) {
  const unique = useMemo(() => [...new Set(ids.filter(Boolean).map(String))].sort().slice(0, 100), [ids]);
  const q = useQuery({
    queryKey: keys.names(unique),
    queryFn: () => people.students(unique),
    enabled: unique.length > 0,
    staleTime: 5 * 60_000,
  });
  const byId = useMemo(() => {
    const map = {};
    for (const p of q.data?.items || []) map[String(p.userId?._id ?? p.userId)] = p;
    return map;
  }, [q.data]);
  const name = (id) => {
    const p = byId[String(id)];
    return p ? `${p.firstName} ${p.lastName}` : `Student …${String(id).slice(-6)}`;
  };
  const regNo = (id) => byId[String(id)]?.studentId || '';
  return { name, regNo, profiles: byId };
}

/** The faculty member's weekly schedule as WeeklyTimetable items, labelled with course codes. */
export function useMySchedule() {
  const { user } = useAuth();
  const schedule = useQuery({ queryKey: keys.schedule(user?.id), queryFn: () => timetable.faculty(user.id), enabled: !!user?.id });
  const mine = useMySections();
  const items = useMemo(() => {
    const bySection = Object.fromEntries((mine.data || []).map((s) => [String(s._id), s]));
    return (schedule.data || [])
      .filter((s) => s.timeSlotId)
      .map((s) => {
        const sec = bySection[String(s.sectionId)];
        const c = courseOf(sec);
        return {
          id: s._id,
          scheduleId: s._id,
          sectionId: s.sectionId,
          semesterId: s.semesterId,
          dayOfWeek: s.timeSlotId.dayOfWeek,
          startTime: s.timeSlotId.startTime,
          endTime: s.timeSlotId.endTime,
          title: c ? c.code : 'Class',
          subtitle: [c?.title, sec ? `Sec ${sec.sectionCode}` : null, s.type?.toLowerCase()].filter(Boolean).join(' · '),
          room: s.classroomId ? s.classroomId.code || s.classroomId.name : '',
        };
      });
  }, [schedule.data, mine.data]);
  return { ...schedule, items, isPending: schedule.isPending || mine.isPending };
}
