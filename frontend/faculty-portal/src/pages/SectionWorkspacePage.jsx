import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Badge, ErrorState, ForumBoard, PageHeader, Spinner, SyllabusEditor, Tabs, parseError } from '@ulms/shared-ui';
import { courseIdOf, courseOf, useSection } from '../hooks/useTeaching';
import RosterTab from '../features/section/RosterTab';
import ContentTab from '../features/section/ContentTab';
import AnnouncementsTab from '../features/section/AnnouncementsTab';
import AssignmentsTab from '../features/section/AssignmentsTab';
import QuizzesTab from '../features/section/QuizzesTab';
import GradebookTab from '../features/section/GradebookTab';
import AttendanceTab from '../features/section/AttendanceTab';
import ProgressTab from '../features/section/ProgressTab';
import LiveTab from '../features/section/LiveTab';

const TABS = [
  { key: 'roster', label: 'Roster' },
  { key: 'content', label: 'Content' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'assignments', label: 'Assignments' },
  { key: 'quizzes', label: 'Quizzes' },
  { key: 'gradebook', label: 'Gradebook' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'progress', label: 'Progress' },
  { key: 'live', label: 'Live sessions' },
  { key: 'forum', label: 'Forum' },
  { key: 'syllabus', label: 'Syllabus' },
];

export default function SectionWorkspacePage() {
  const { sectionId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'roster';
  const q = useSection(sectionId);

  if (q.isPending) return <Spinner label="Loading section" />;
  if (q.isError) return <ErrorState message={parseError(q.error)} onRetry={q.refetch} />;

  const section = q.data;
  const course = courseOf(section);
  const courseId = courseIdOf(section);
  const props = { section, sectionId, courseId };

  return (
    <div className="space-y-6">
      <Link to="/sections" className="text-sm font-semibold text-[var(--brand)]">← My sections</Link>
      <PageHeader
        eyebrow={`${course?.code || ''} · Section ${section.sectionCode}`}
        title={course?.title || 'Section'}
        description={[section.semesterId?.name, section.room !== 'TBD' ? section.room : null, section.schedule].filter(Boolean).join(' · ')}
        actions={<><Badge>{section.enrolled}/{section.capacity} enrolled</Badge><Badge tone="brand">{course?.credits} credits</Badge></>}
      />
      <Tabs tabs={TABS} value={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} />
      <div>
        {tab === 'roster' && <RosterTab {...props} />}
        {tab === 'content' && <ContentTab {...props} />}
        {tab === 'announcements' && <AnnouncementsTab {...props} />}
        {tab === 'assignments' && <AssignmentsTab {...props} />}
        {tab === 'quizzes' && <QuizzesTab {...props} />}
        {tab === 'gradebook' && <GradebookTab {...props} />}
        {tab === 'attendance' && <AttendanceTab {...props} initialScheduleId={params.get('schedule')} />}
        {tab === 'progress' && <ProgressTab {...props} />}
        {tab === 'live' && <LiveTab {...props} />}
        {tab === 'forum' && <ForumBoard courseId={courseId} title={`${course?.code || 'Course'} discussion`} />}
        {tab === 'syllabus' && <SyllabusEditor courseId={courseId} />}
      </div>
    </div>
  );
}
