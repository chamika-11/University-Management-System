import { unwrap, unwrapList } from '@ulms/shared-ui';
import { api } from './client';

/*
 * Endpoint helpers for the student portal. Single objects resolve to the
 * envelope's `data` (or the named field inside it); lists to `{ items, pagination }`.
 */
const pick = (key) => (r) => r.data.data[key];

export const bff = {
  dashboard: () => api.get('/api/v1/bff/student/dashboard').then((r) => r.data),
  timetable: () => api.get('/api/v1/bff/student/timetable').then((r) => r.data.data.schedules || []),
};

export const enrollment = {
  mine: () => api.get('/api/v1/enrollments').then(pick('enrollments')),
  enroll: ({ sectionId, semesterId }) => api.post('/api/v1/enrollments', { sectionId, semesterId }).then(unwrap),
  drop: (id) => api.delete(`/api/v1/enrollments/${id}`).then(unwrap),
  waitlists: () => api.get('/api/v1/enrollments/waitlist').then(pick('waitlists')),
  leaveWaitlist: (sectionId) => api.delete(`/api/v1/enrollments/waitlist/${sectionId}`).then(unwrap),
};

export const catalog = {
  /** With `search` the API returns an unpaginated { courses } list; both shapes resolve to { items, pagination }. */
  courses: (params) => api.get('/api/v1/academics/courses', { params }).then((r) => (Array.isArray(r.data.data)
    ? { items: r.data.data, pagination: r.data.pagination }
    : { items: r.data.data.courses || [], pagination: null })),
  course: (id) => api.get(`/api/v1/academics/courses/${id}`).then(pick('course')),
  prerequisites: (id) => api.get(`/api/v1/academics/courses/${id}/prerequisites`).then(pick('prerequisites')),
  sections: (courseId) => api.get('/api/v1/academics/sections', { params: { courseId } }).then(pick('sections')),
  section: (id) => api.get(`/api/v1/academics/sections/${id}`).then(pick('section')),
  windows: () => api.get('/api/v1/academics/registration-windows').then(pick('windows')),
  departments: () => api.get('/api/v1/academics/departments').then(pick('departments')),
};

export const learning = {
  completeLesson: (id) => api.post(`/api/v1/content/lessons/${id}/complete`).then(pick('progress')),
  progress: (courseId) => api.get(`/api/v1/content/courses/${courseId}/progress`).then(pick('progress')),
};

export const assignments = {
  list: (sectionId) => api.get('/api/v1/assessments', { params: { sectionId, limit: 50 } }).then(unwrapList),
  get: (id) => api.get(`/api/v1/assessments/${id}`).then(pick('assignment')),
  submit: ({ id, fileUrl }) => api.post(`/api/v1/assessments/${id}/submit`, { fileUrl }).then(pick('submission')),
  /** Resolves to null when nothing has been submitted yet. */
  mySubmission: (id) => api.get(`/api/v1/assessments/${id}/my-submission`).then(pick('submission')).catch((e) => {
    if (e.response?.status === 404) return null;
    throw e;
  }),
  mySubmissions: (params) => api.get('/api/v1/assessments/submissions/me', { params }).then(unwrapList),
};

export const quizzes = {
  list: (sectionId) => api.get('/api/v1/assessments/quizzes', { params: { sectionId, limit: 50 } }).then(unwrapList),
  get: (id) => api.get(`/api/v1/assessments/quizzes/${id}`).then(pick('quiz')),
  start: (id) => api.post(`/api/v1/assessments/quizzes/${id}/attempts`).then(unwrap),
  submit: ({ attemptId, answers }) => api.post(`/api/v1/assessments/quizzes/attempts/${attemptId}/submit`, { answers }).then(pick('attempt')),
  myAttempts: (id) => api.get(`/api/v1/assessments/quizzes/${id}/attempts`, { params: { limit: 50 } }).then(unwrapList),
};

export const grades = {
  mine: (params) => api.get('/api/v1/grades/grades', { params: { limit: 100, ...params } }).then(unwrapList),
  gpa: (studentId) => api.get(`/api/v1/grades/student/${studentId}/gpa`).then(pick('gpa')),
  appeals: () => api.get('/api/v1/grades/appeals').then(pick('appeals')),
  appeal: (body) => api.post('/api/v1/grades/appeals', body).then(pick('appeal')),
};

export const attendance = {
  summary: (studentId) => api.get(`/api/v1/attendance/student/${studentId}/summary`).then(pick('summary')),
};

export const exams = {
  ticket: () => api.get('/api/v1/examinations/tickets').then(pick('hallTicket')).catch((e) => {
    if (e.response?.status === 404) return null;
    throw e;
  }),
  schedules: (params) => api.get('/api/v1/examinations/schedules', { params: { limit: 100, ...params } }).then(unwrapList),
};

export const finance = {
  invoices: (params) => api.get('/api/v1/finance/invoices/me', { params }).then(unwrapList),
  balance: () => api.get('/api/v1/finance/ledger/balance').then(unwrap),
  pay: ({ invoiceId, cardNumber }) => api.post('/api/v1/finance/payments/charge', { invoiceId, cardNumber }).then(unwrap),
};

export const library = {
  books: (params) => api.get('/api/v1/library/books', { params }).then(unwrapList),
  loans: () => api.get('/api/v1/library/loans/me').then(pick('loans')),
  checkout: (isbn) => api.post('/api/v1/library/checkout', { isbn }).then(pick('loan')),
  renew: (loanId) => api.post(`/api/v1/library/loans/${loanId}/renew`).then(unwrap),
};

export const documents = {
  certificates: () => api.get('/api/v1/documents/certificates').then(pick('certificates')),
};

export const admissions = {
  mine: () => api.get('/api/v1/admissions/applications/mine').then(pick('applications')),
  accept: (id) => api.post(`/api/v1/admissions/applications/${id}/accept`).then(pick('application')),
};

export const search = {
  query: (params) => api.get('/api/v1/search', { params }).then(unwrapList),
};
