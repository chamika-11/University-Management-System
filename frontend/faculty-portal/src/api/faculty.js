import { unwrap, unwrapList } from '@ulms/shared-ui';
import { api } from './client';

/*
 * Endpoint helpers for the faculty portal. Single objects resolve to the
 * envelope's `data` (or the named field inside it); lists to `{ items, pagination }`.
 */
const pick = (key) => (r) => r.data.data[key];

export const bff = {
  dashboard: () => api.get('/api/v1/bff/faculty/dashboard').then((r) => r.data),
};

export const sections = {
  mine: (params) => api.get('/api/v1/academics/sections/mine', { params }).then(pick('sections')),
  get: (id) => api.get(`/api/v1/academics/sections/${id}`).then(pick('section')),
  roster: (id) => api.get(`/api/v1/academics/sections/${id}/enrollments`, { params: { limit: 100 } }).then(unwrapList),
};

export const people = {
  /** Student profiles for up to 100 user ids (name and registration number). */
  students: (userIds) => api.get('/api/v1/users/students', { params: { userIds: userIds.join(','), limit: 100 } }).then(unwrapList),
};

export const content = {
  modules: (courseId) => api.get('/api/v1/content/modules', { params: { courseId } }).then(pick('modules')),
  module: (id) => api.get(`/api/v1/content/modules/${id}`).then(pick('module')),
  createModule: (body) => api.post('/api/v1/content/modules', body).then(pick('module')),
  updateModule: ({ id, ...body }) => api.patch(`/api/v1/content/modules/${id}`, body).then(pick('module')),
  deleteModule: (id) => api.delete(`/api/v1/content/modules/${id}`).then(unwrap),
  createLesson: (body) => api.post('/api/v1/content/lessons', body).then(pick('lesson')),
  updateLesson: ({ id, ...body }) => api.patch(`/api/v1/content/lessons/${id}`, body).then(pick('lesson')),
  deleteLesson: (id) => api.delete(`/api/v1/content/lessons/${id}`).then(unwrap),
  publishLesson: ({ id, isPublished }) => api.post(`/api/v1/content/lessons/${id}/publish`, { isPublished }).then(pick('lesson')),
  classProgress: (courseId, sectionId) =>
    api.get(`/api/v1/content/courses/${courseId}/progress/students`, { params: { sectionId } }).then(pick('progress')),
  createAnnouncement: (body) => api.post('/api/v1/content/announcements', body).then(pick('announcement')),
  deleteAnnouncement: (id) => api.delete(`/api/v1/content/announcements/${id}`).then(unwrap),
  scheduleLive: (body) => api.post('/api/v1/content/livesessions', body).then(unwrap),
  endLive: (id) => api.post(`/api/v1/content/livesessions/${id}/end`).then(unwrap),
};

export const assignments = {
  list: (sectionId, params) => api.get('/api/v1/assessments', { params: { sectionId, limit: 50, ...params } }).then(unwrapList),
  get: (id) => api.get(`/api/v1/assessments/${id}`).then(pick('assignment')),
  create: (body) => api.post('/api/v1/assessments', body).then(unwrap),
  update: ({ id, ...body }) => api.patch(`/api/v1/assessments/${id}`, body).then(unwrap),
  remove: (id) => api.delete(`/api/v1/assessments/${id}`).then(unwrap),
  submissions: (id, params) => api.get(`/api/v1/assessments/${id}/submissions`, { params }).then(unwrapList),
  grade: ({ submissionId, ...body }) => api.post(`/api/v1/assessments/submissions/${submissionId}/grade`, body).then(unwrap),
  pending: (params) => api.get('/api/v1/assessments/pending-grading', { params }).then(unwrapList),
};

export const quizzes = {
  list: (sectionId) => api.get('/api/v1/assessments/quizzes', { params: { sectionId, limit: 50 } }).then(unwrapList),
  get: (id) => api.get(`/api/v1/assessments/quizzes/${id}`).then(pick('quiz')),
  create: (body) => api.post('/api/v1/assessments/quizzes', body).then(pick('quiz')),
  update: ({ id, ...body }) => api.patch(`/api/v1/assessments/quizzes/${id}`, body).then(pick('quiz')),
  attempts: (id, params) => api.get(`/api/v1/assessments/quizzes/${id}/attempts`, { params: { limit: 100, ...params } }).then(unwrapList),
};

export const grades = {
  section: (sectionId) => api.get(`/api/v1/grades/sections/${sectionId}`).then(pick('grades')),
  bulk: (body) => api.post('/api/v1/grades/bulk', body).then(unwrap),
  update: ({ id, marks }) => api.patch(`/api/v1/grades/grades/${id}`, { marks }).then(unwrap),
  appeals: (params) => api.get('/api/v1/grades/appeals', { params }).then(pick('appeals')),
  resolveAppeal: ({ id, ...body }) => api.patch(`/api/v1/grades/appeals/${id}/resolve`, body).then(unwrap),
  transcript: (studentId) => api.get(`/api/v1/grades/transcript/${studentId}`).then(unwrap),
};

export const attendance = {
  open: (body) => api.post('/api/v1/attendance/sessions', body).then(pick('session')),
  close: (id) => api.post(`/api/v1/attendance/sessions/${id}/close`).then(unwrap),
  session: (id) => api.get(`/api/v1/attendance/sessions/${id}`).then(unwrap),
  bulkMark: ({ id, marks }) => api.post(`/api/v1/attendance/sessions/${id}/bulk-mark`, { marks }).then(unwrap),
  sectionSessions: (sectionId, params) => api.get(`/api/v1/attendance/sections/${sectionId}/sessions`, { params }).then(unwrapList),
};

export const timetable = {
  faculty: (facultyId) => api.get(`/api/v1/timetable/faculty/${facultyId}`).then(pick('schedules')),
};

export const exams = {
  schedules: (params) => api.get('/api/v1/examinations/schedules', { params }).then(unwrapList),
};
