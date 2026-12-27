import { unwrap, unwrapList } from './createApiClient';

/*
 * Endpoint helpers used by more than one portal. Each factory takes the
 * portal's API client. Single-object calls resolve to the envelope's `data`;
 * list calls resolve to `{ items, pagination }`.
 */

export const authApi = (api) => ({
  me: () => api.get('/api/v1/auth/me').then(unwrap),
  changePassword: (body) => api.post('/api/v1/auth/change-password', body).then(unwrap),
  mfaSetup: () => api.get('/api/v1/auth/mfa/setup').then(unwrap),
  mfaEnable: (token) => api.post('/api/v1/auth/mfa/enable', { token }).then(unwrap),
  mfaDisable: (token) => api.post('/api/v1/auth/mfa/disable', { token }).then(unwrap),
  forgotPassword: (email) => api.post('/api/v1/auth/forgot-password', { email }).then(unwrap),
});

export const profileApi = (api) => ({
  me: () => api.get('/api/v1/users/profile/me').then(unwrap),
  updateMe: (body) => api.patch('/api/v1/users/profile/me', body).then(unwrap),
  addresses: () => api.get('/api/v1/users/addresses').then(unwrap),
  addAddress: (body) => api.post('/api/v1/users/addresses', body).then(unwrap),
  emergencyContacts: () => api.get('/api/v1/users/emergency-contacts').then(unwrap),
  addEmergencyContact: (body) => api.post('/api/v1/users/emergency-contacts', body).then(unwrap),
});

export const notificationsApi = (api) => ({
  list: (params) => api.get('/api/v1/notifications', { params }).then(unwrapList),
  unreadCount: () => api.get('/api/v1/notifications/unread-count').then(unwrap),
  markRead: (id) => api.patch(`/api/v1/notifications/${id}/read`).then(unwrap),
  markAllRead: () => api.post('/api/v1/notifications/read-all').then(unwrap),
  preferences: () => api.get('/api/v1/notifications/preferences').then(unwrap),
  updatePreferences: (body) => api.put('/api/v1/notifications/preferences', body).then(unwrap),
});

/** Gateway /api/v1/forums → forum-service /api/v1/forum */
export const forumApi = (api) => ({
  posts: (params) => api.get('/api/v1/forums/posts', { params }).then(unwrapList),
  post: (id) => api.get(`/api/v1/forums/posts/${id}`).then(unwrap),
  create: (body) => api.post('/api/v1/forums/posts', body).then(unwrap),
  update: (id, body) => api.patch(`/api/v1/forums/posts/${id}`, body).then(unwrap),
  remove: (id) => api.delete(`/api/v1/forums/posts/${id}`).then(unwrap),
  togglePin: (id) => api.post(`/api/v1/forums/posts/${id}/pin`).then(unwrap),
  upvote: (id) => api.post(`/api/v1/forums/posts/${id}/upvote`).then(unwrap),
  comments: (id) => api.get(`/api/v1/forums/posts/${id}/comments`).then((r) => r.data.data.comments || []),
  addComment: (id, body) => api.post(`/api/v1/forums/posts/${id}/comments`, body).then(unwrap),
});

export const academicsApi = (api) => ({
  courses: (params) => api.get('/api/v1/academics/courses', { params }).then(unwrapList),
  course: (id) => api.get(`/api/v1/academics/courses/${id}`).then(unwrap),
  syllabus: (id) => api.get(`/api/v1/academics/courses/${id}/syllabus`).then(unwrap),
  prerequisites: (id) => api.get(`/api/v1/academics/courses/${id}/prerequisites`).then(unwrap),
  programs: (params) => api.get('/api/v1/academics/programs', { params }).then(unwrapList),
  departments: (params) => api.get('/api/v1/academics/departments', { params }).then(unwrapList),
  semesters: (params) => api.get('/api/v1/academics/semesters', { params }).then(unwrapList),
  currentSemester: () => api.get('/api/v1/academics/semesters/current').then(unwrap),
  sections: (params) => api.get('/api/v1/academics/sections', { params }).then((r) => r.data.data.sections || []),
  section: (id) => api.get(`/api/v1/academics/sections/${id}`).then(unwrap),
  mySections: (params) => api.get('/api/v1/academics/sections/mine', { params }).then(unwrap),
  sectionEnrollments: (id, params) => api.get(`/api/v1/academics/sections/${id}/enrollments`, { params }).then(unwrapList),
  registrationWindows: (params) => api.get('/api/v1/academics/registration-windows', { params }).then(unwrapList),
});

export const contentApi = (api) => ({
  /** Ordered module list for a course (not paginated). */
  modules: (courseId) => api.get('/api/v1/content/modules', { params: { courseId } }).then((r) => r.data.data.modules || []),
  /** Module with its ordered `lessons` (students get published lessons only). */
  module: (id) => api.get(`/api/v1/content/modules/${id}`).then((r) => r.data.data.module),
  lessons: (moduleId) => api.get(`/api/v1/content/modules/${moduleId}/lessons`).then((r) => r.data.data.lessons || []),
  lesson: (id) => api.get(`/api/v1/content/lessons/${id}`).then((r) => r.data.data.lesson),
  myProgress: (courseId) => api.get(`/api/v1/content/courses/${courseId}/progress`).then((r) => r.data.data.progress),
  announcements: (sectionId, params) => api.get(`/api/v1/content/sections/${sectionId}/announcements`, { params }).then(unwrapList),
  liveSessions: (sectionId) => api.get(`/api/v1/content/sections/${sectionId}/livesessions`).then(unwrap),
});
