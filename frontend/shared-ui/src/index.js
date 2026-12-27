// API
export { createApiClient, unwrap, unwrapList } from './api/createApiClient';
export { ApiProvider, useApi } from './api/ApiProvider';
export { authApi, profileApi, notificationsApi, forumApi, academicsApi, contentApi } from './api/clients';

// Auth
export { tokenStorage } from './auth/tokenStorage';
export { authReducer, setCredentials, sessionChecked, logout, selectAuth, selectUser, selectRole } from './auth/authSlice';
export { normalizeUser, loginRequest, restoreSession, logoutRequest } from './auth/session';
export { AuthBootstrap } from './auth/AuthBootstrap';
export { LoginForm } from './auth/LoginForm';
export { useAuth } from './auth/useAuth';

// Routing
export { ProtectedRoute, RoleGuard, RoleGate } from './routes/guards';

// Layouts
export { DashboardLayout, AuthLayout, MessagePage } from './layouts/layouts';

// UI
export { Button } from './components/ui/Button';
export {
  Card, Badge, StatusBadge, Spinner, FullPageSpinner, ErrorState, EmptyState, SkeletonRow,
  StatCard, PageHeader, ProgressBar, QueryState,
} from './components/ui/basics';
export { Table } from './components/ui/Table';
export { Modal, ConfirmDialog, Tabs, Pagination, ToastProvider, useToast } from './components/ui/overlays';
export { ErrorBoundary } from './components/ui/ErrorBoundary';
export { FormField, Input, Textarea, Select, DatePicker, Checkbox, FileUpload, fileUrl, downloadFile } from './components/forms/fields';
export { NotificationBell, notificationKeys } from './components/NotificationBell';
export { Markdown } from './components/Markdown';
export { SyllabusEditor } from './components/SyllabusEditor';

// Hooks & utils
export { useDebounce, usePagination, useCountdown } from './hooks/hooks';
export * from './utils/formatters';
export { parseError, errorCode } from './utils/errorParser';

// LMS building blocks
export { ForumBoard } from './components/ForumBoard';
export { AccountSettings } from './components/AccountSettings';
export { NotificationsCenter } from './components/NotificationsCenter';
export {
  WeeklyTimetable, todaysClasses, AnnouncementsFeed, LiveSessionsList, LessonBody, ComingSoon, isStoredFile,
} from './components/learning';
export { EntityFormModal } from './components/forms/EntityFormModal';
export { useAction } from './hooks/useAction';
