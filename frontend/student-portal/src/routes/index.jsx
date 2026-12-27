import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthLayout, DashboardLayout, ProtectedRoute, RoleGuard, Spinner } from '@ulms/shared-ui';

const LoginPage = lazy(() => import('../pages/LoginPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const MyCoursesPage = lazy(() => import('../pages/MyCoursesPage'));
const CourseWorkspacePage = lazy(() => import('../pages/CourseWorkspacePage'));
const AssignmentPage = lazy(() => import('../pages/AssignmentPage'));
const QuizPage = lazy(() => import('../pages/QuizPage'));
const CatalogPage = lazy(() => import('../pages/CatalogPage'));
const CatalogCoursePage = lazy(() => import('../pages/CatalogCoursePage'));
const EnrollmentsPage = lazy(() => import('../pages/EnrollmentsPage'));
const GradesPage = lazy(() => import('../pages/GradesPage'));
const TimetablePage = lazy(() => import('../pages/TimetablePage'));
const ExamsPage = lazy(() => import('../pages/ExamsPage'));
const FeesPage = lazy(() => import('../pages/FeesPage'));
const LibraryPage = lazy(() => import('../pages/LibraryPage'));
const CertificatesPage = lazy(() => import('../pages/CertificatesPage'));
const AdmissionPage = lazy(() => import('../pages/AdmissionPage'));
const SearchPage = lazy(() => import('../pages/SearchPage'));
const ForumPage = lazy(() => import('../pages/ForumPage'));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const AssistantPage = lazy(() => import('../pages/AssistantPage'));
const ForbiddenPage = lazy(() => import('../pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', group: 'Overview' },
  { to: '/timetable', label: 'Timetable & attendance', group: 'Overview' },
  { to: '/search', label: 'Search', group: 'Overview' },
  { to: '/courses', label: 'My courses', group: 'Learning' },
  { to: '/grades', label: 'Grades & transcript', group: 'Learning' },
  { to: '/exams', label: 'Examinations', group: 'Learning' },
  { to: '/assistant', label: 'AI study assistant', group: 'Learning' },
  { to: '/catalog', label: 'Course catalog', group: 'Registration' },
  { to: '/enrollments', label: 'Enrollments', group: 'Registration' },
  { to: '/admission', label: 'Admission', group: 'Registration' },
  { to: '/fees', label: 'Fees', group: 'Services' },
  { to: '/library', label: 'Library', group: 'Services' },
  { to: '/certificates', label: 'Certificates', group: 'Services' },
  { to: '/forum', label: 'Campus forum', group: 'Community' },
  { to: '/notifications', label: 'Notifications', group: 'Community' },
];

const page = (element) => <Suspense fallback={<div className="py-10"><Spinner /></div>}>{element}</Suspense>;

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    path: '/login',
    element: (
      <AuthLayout eyebrow="ULMS Student Portal" title="Sign in" description="Your courses, grades, timetable and campus services.">
        {page(<LoginPage />)}
      </AuthLayout>
    ),
  },
  { path: '/forbidden', element: page(<ForbiddenPage />) },
  {
    element: (
      <ProtectedRoute>
        <RoleGuard allowedRoles={['STUDENT']}>
          <DashboardLayout
            brand={{ name: 'Student Portal', tagline: 'Learn, track and manage your studies.' }}
            navItems={NAV_ITEMS}
            headerTitle="My studies"
            notificationsPath="/notifications"
            profilePath="/profile"
          />
        </RoleGuard>
      </ProtectedRoute>
    ),
    children: [
      { path: '/dashboard', element: page(<DashboardPage />) },
      { path: '/courses', element: page(<MyCoursesPage />) },
      { path: '/courses/:sectionId', element: page(<CourseWorkspacePage />) },
      { path: '/courses/:sectionId/assignments/:assignmentId', element: page(<AssignmentPage />) },
      { path: '/courses/:sectionId/quizzes/:quizId', element: page(<QuizPage />) },
      { path: '/catalog', element: page(<CatalogPage />) },
      { path: '/catalog/:courseId', element: page(<CatalogCoursePage />) },
      { path: '/enrollments', element: page(<EnrollmentsPage />) },
      { path: '/grades', element: page(<GradesPage />) },
      { path: '/timetable', element: page(<TimetablePage />) },
      { path: '/exams', element: page(<ExamsPage />) },
      { path: '/fees', element: page(<FeesPage />) },
      { path: '/library', element: page(<LibraryPage />) },
      { path: '/certificates', element: page(<CertificatesPage />) },
      { path: '/admission', element: page(<AdmissionPage />) },
      { path: '/search', element: page(<SearchPage />) },
      { path: '/forum', element: page(<ForumPage />) },
      { path: '/notifications', element: page(<NotificationsPage />) },
      { path: '/profile', element: page(<ProfilePage />) },
      { path: '/assistant', element: page(<AssistantPage />) },
      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
]);
