import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthLayout, DashboardLayout, ProtectedRoute, RoleGuard, Spinner } from '@ulms/shared-ui';

const LoginPage = lazy(() => import('../pages/LoginPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const SectionsPage = lazy(() => import('../pages/SectionsPage'));
const SectionWorkspacePage = lazy(() => import('../pages/SectionWorkspacePage'));
const SubmissionsPage = lazy(() => import('../pages/SubmissionsPage'));
const QuizBuilderPage = lazy(() => import('../pages/QuizBuilderPage'));
const GradingQueuePage = lazy(() => import('../pages/GradingQueuePage'));
const AppealsPage = lazy(() => import('../pages/AppealsPage'));
const TimetablePage = lazy(() => import('../pages/TimetablePage'));
const ExaminationsPage = lazy(() => import('../pages/ExaminationsPage'));
const ForumPage = lazy(() => import('../pages/ForumPage'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const AssistantPage = lazy(() => import('../pages/AssistantPage'));
const ForbiddenPage = lazy(() => import('../pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', group: 'Overview' },
  { to: '/timetable', label: 'Timetable', group: 'Overview' },
  { to: '/sections', label: 'My sections', group: 'Teaching' },
  { to: '/grading', label: 'Grading queue', group: 'Teaching' },
  { to: '/appeals', label: 'Grade appeals', group: 'Teaching' },
  { to: '/examinations', label: 'Examinations', group: 'Teaching' },
  { to: '/forum', label: 'Campus forum', group: 'Community' },
  { to: '/notifications', label: 'Notifications', group: 'Community' },
  { to: '/assistant', label: 'AI assistant', group: 'Community' },
];

const page = (element) => <Suspense fallback={<div className="py-10"><Spinner /></div>}>{element}</Suspense>;

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    path: '/login',
    element: (
      <AuthLayout eyebrow="ULMS Faculty Portal" title="Sign in" description="Teach, grade and track your sections.">
        {page(<LoginPage />)}
      </AuthLayout>
    ),
  },
  { path: '/forbidden', element: page(<ForbiddenPage />) },
  {
    element: (
      <ProtectedRoute>
        <RoleGuard allowedRoles={['FACULTY']}>
          <DashboardLayout
            brand={{ name: 'Faculty Portal', tagline: 'Courses, content, grading and attendance.' }}
            navItems={NAV_ITEMS}
            headerTitle="Teaching workspace"
            notificationsPath="/notifications"
            profilePath="/profile"
          />
        </RoleGuard>
      </ProtectedRoute>
    ),
    children: [
      { path: '/dashboard', element: page(<DashboardPage />) },
      { path: '/sections', element: page(<SectionsPage />) },
      { path: '/sections/:sectionId', element: page(<SectionWorkspacePage />) },
      { path: '/sections/:sectionId/assignments/:assignmentId', element: page(<SubmissionsPage />) },
      { path: '/sections/:sectionId/quizzes/new', element: page(<QuizBuilderPage />) },
      { path: '/sections/:sectionId/quizzes/:quizId', element: page(<QuizBuilderPage />) },
      { path: '/grading', element: page(<GradingQueuePage />) },
      { path: '/appeals', element: page(<AppealsPage />) },
      { path: '/timetable', element: page(<TimetablePage />) },
      { path: '/examinations', element: page(<ExaminationsPage />) },
      { path: '/forum', element: page(<ForumPage />) },
      { path: '/notifications', element: page(<NotificationsPage />) },
      { path: '/profile', element: page(<ProfilePage />) },
      { path: '/assistant', element: page(<AssistantPage />) },
      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
]);
