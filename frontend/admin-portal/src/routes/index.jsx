import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthLayout, DashboardLayout, ProtectedRoute, RoleGuard, Spinner } from '@ulms/shared-ui';
import { ADMINS, ADMINS_AND_STAFF, ADMIN_PORTAL_ROLES } from './roles';

const LoginPage = lazy(() => import('../pages/LoginPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const UsersListPage = lazy(() => import('../pages/UsersListPage'));
const UserDetailPage = lazy(() => import('../pages/UserDetailPage'));
const RolesPage = lazy(() => import('../pages/RolesPage'));
const AdmissionsPage = lazy(() => import('../pages/AdmissionsPage'));
const ApplicationDetailPage = lazy(() => import('../pages/ApplicationDetailPage'));
const CatalogPage = lazy(() => import('../pages/CatalogPage'));
const CourseDetailPage = lazy(() => import('../pages/CourseDetailPage'));
const SemestersPage = lazy(() => import('../pages/SemestersPage'));
const SectionDetailPage = lazy(() => import('../pages/SectionDetailPage'));
const TimetablePage = lazy(() => import('../pages/TimetablePage'));
const AttendanceAdminPage = lazy(() => import('../pages/AttendanceAdminPage'));
const FinanceAdminPage = lazy(() => import('../pages/FinanceAdminPage'));
const ReportsPage = lazy(() => import('../pages/ReportsPage'));
const AuditPage = lazy(() => import('../pages/AuditPage'));
const NotificationsAdminPage = lazy(() => import('../pages/NotificationsAdminPage'));
const DocumentsPage = lazy(() => import('../pages/DocumentsPage'));
const SearchPage = lazy(() => import('../pages/SearchPage'));
const ExaminationsAdminPage = lazy(() => import('../pages/ExaminationsAdminPage'));
const LibraryAdminPage = lazy(() => import('../pages/LibraryAdminPage'));
const ForbiddenPage = lazy(() => import('../pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

/** Sidebar entries; `roles` hides an item from roles that can't open it. */
export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', group: 'Overview' },
  { to: '/search', label: 'Search', group: 'Overview', roles: ADMINS },
  { to: '/users', label: 'Users', group: 'People', roles: ADMINS },
  { to: '/roles', label: 'Roles & permissions', group: 'People', roles: ADMINS },
  { to: '/admissions', label: 'Admissions', group: 'People', roles: ADMINS_AND_STAFF },
  { to: '/catalog', label: 'Catalog', group: 'Academics', roles: ADMINS },
  { to: '/semesters', label: 'Semesters & sections', group: 'Academics', roles: ADMINS },
  { to: '/timetable', label: 'Timetable', group: 'Academics', roles: ADMINS },
  { to: '/attendance', label: 'Attendance', group: 'Academics', roles: ADMINS },
  { to: '/examinations', label: 'Examinations', group: 'Academics', roles: ADMINS },
  { to: '/finance', label: 'Finance', group: 'Operations', roles: ADMINS_AND_STAFF },
  { to: '/library', label: 'Library', group: 'Operations', roles: ADMINS_AND_STAFF },
  { to: '/documents', label: 'Documents', group: 'Operations', roles: ADMINS },
  { to: '/notifications', label: 'Notifications', group: 'Operations', roles: ADMINS },
  { to: '/reports', label: 'Reports', group: 'Insights', roles: ADMINS, end: true },
  { to: '/reports/audit', label: 'Audit trail', group: 'Insights', roles: ADMINS },
];

const page = (element) => <Suspense fallback={<div className="py-10"><Spinner /></div>}>{element}</Suspense>;
const guard = (element, roles = ADMINS) => <RoleGuard allowedRoles={roles}>{page(element)}</RoleGuard>;

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  {
    path: '/login',
    element: (
      <AuthLayout eyebrow="ULMS Admin Portal" title="Sign in" description="Administrators and staff sign in with their university account.">
        {page(<LoginPage />)}
      </AuthLayout>
    ),
  },
  { path: '/forbidden', element: page(<ForbiddenPage />) },
  {
    element: (
      <ProtectedRoute>
        <RoleGuard allowedRoles={ADMIN_PORTAL_ROLES}>
          <DashboardLayout
            brand={{ name: 'Admin Portal', tagline: 'Registrar, finance and platform operations in one place.' }}
            navItems={NAV_ITEMS}
            headerTitle="Administration workspace"
            notificationsPath={null}
          />
        </RoleGuard>
      </ProtectedRoute>
    ),
    children: [
      { path: '/dashboard', element: guard(<DashboardPage />, ADMIN_PORTAL_ROLES) },
      { path: '/users', element: guard(<UsersListPage />) },
      { path: '/users/:id', element: guard(<UserDetailPage />) },
      { path: '/roles', element: guard(<RolesPage />) },
      { path: '/admissions', element: guard(<AdmissionsPage />, ADMINS_AND_STAFF) },
      { path: '/admissions/:id', element: guard(<ApplicationDetailPage />, ADMINS_AND_STAFF) },
      { path: '/catalog', element: guard(<CatalogPage />) },
      { path: '/catalog/courses/:id', element: guard(<CourseDetailPage />) },
      { path: '/semesters', element: guard(<SemestersPage />) },
      { path: '/semesters/sections/:id', element: guard(<SectionDetailPage />) },
      { path: '/timetable', element: guard(<TimetablePage />) },
      { path: '/attendance', element: guard(<AttendanceAdminPage />) },
      { path: '/finance', element: guard(<FinanceAdminPage />, ADMINS_AND_STAFF) },
      { path: '/reports', element: guard(<ReportsPage />) },
      { path: '/reports/audit', element: guard(<AuditPage />) },
      { path: '/notifications', element: guard(<NotificationsAdminPage />) },
      { path: '/documents', element: guard(<DocumentsPage />) },
      { path: '/search', element: guard(<SearchPage />) },
      { path: '/examinations', element: guard(<ExaminationsAdminPage />) },
      { path: '/library', element: guard(<LibraryAdminPage />, ADMINS_AND_STAFF) },
      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
]);
