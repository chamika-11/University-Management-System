import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnnouncementsFeed, EmptyState, ForumBoard, LiveSessionsList, PageHeader, Spinner, SyllabusEditor, Tabs } from '@ulms/shared-ui';
import { idOf, useEnrollmentFor } from '../hooks/useStudent';
import ContentTab from '../features/course/ContentTab';
import AssignmentsTab from '../features/course/AssignmentsTab';
import QuizzesTab from '../features/course/QuizzesTab';

const TABS = [
  { key: 'content', label: 'Lessons' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'assignments', label: 'Assignments' },
  { key: 'quizzes', label: 'Quizzes' },
  { key: 'live', label: 'Live' },
  { key: 'forum', label: 'Forum' },
  { key: 'syllabus', label: 'Syllabus' },
];

export default function CourseWorkspacePage() {
  const { sectionId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'content';
  const { isPending, section, course } = useEnrollmentFor(sectionId);

  if (isPending) return <Spinner />;
  if (!section) {
    return <EmptyState title="You are not enrolled in this course" message="Enroll from the catalog to see its lessons." action={<Link className="font-semibold text-[var(--brand)]" to="/catalog">Open catalog</Link>} />;
  }
  const courseId = idOf(course);

  return (
    <div className="space-y-5">
      <Link to="/courses" className="text-sm font-semibold text-[var(--brand)]">← My courses</Link>
      <PageHeader eyebrow={`${course?.code} · Section ${section.sectionCode}`} title={course?.title} description={course?.description} />
      <Tabs tabs={TABS} value={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} />
      {tab === 'content' && <ContentTab courseId={courseId} />}
      {tab === 'announcements' && <AnnouncementsFeed sectionId={sectionId} />}
      {tab === 'assignments' && <AssignmentsTab sectionId={sectionId} />}
      {tab === 'quizzes' && <QuizzesTab sectionId={sectionId} />}
      {tab === 'live' && <LiveSessionsList sectionId={sectionId} />}
      {tab === 'forum' && <ForumBoard courseId={courseId} title={`${course?.code} discussion`} />}
      {tab === 'syllabus' && <SyllabusEditor courseId={courseId} readOnly />}
    </div>
  );
}
