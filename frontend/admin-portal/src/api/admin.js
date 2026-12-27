import { academicsApi, authApi, notificationsApi, unwrap, unwrapList } from '@ulms/shared-ui';
import { api } from './axiosInstance';

/*
 * Every gateway endpoint the admin portal calls. Single-object calls resolve to
 * the envelope's `data`; paginated lists resolve to `{ items, pagination }`.
 */
const get = (url, params) => api.get(url, { params }).then(unwrap);
const list = (url, params) => api.get(url, { params }).then(unwrapList);
const post = (url, body) => api.post(url, body).then(unwrap);
const patch = (url, body) => api.patch(url, body).then(unwrap);
const put = (url, body) => api.put(url, body).then(unwrap);
const del = (url) => api.delete(url).then(unwrap);

export const auth = authApi(api);
export const notifications = notificationsApi(api);
const academicsRead = academicsApi(api);

export const bff = {
  adminDashboard: () => api.get('/api/v1/bff/admin/dashboard').then((r) => r.data),
};

export const users = {
  list: (params) => list('/api/v1/users', params),
  get: (id) => get(`/api/v1/users/${id}`),
  create: (body) => post('/api/v1/users', body),
  update: (id, body) => patch(`/api/v1/users/${id}`, body),
  remove: (id) => del(`/api/v1/users/${id}`),
  lock: (id) => post(`/api/v1/users/${id}/lock`),
  unlock: (id) => post(`/api/v1/users/${id}/unlock`),
  loginHistory: (id, params) => list(`/api/v1/users/${id}/login-history`, params),
  studentProfile: (userId) => get(`/api/v1/users/students/${userId}`),
  facultyProfile: (userId) => get(`/api/v1/users/faculty/${userId}`),
};

export const roles = {
  list: () => get('/api/v1/roles'),
  permissions: () => get('/api/v1/roles/permissions'),
  createPermission: (body) => post('/api/v1/roles/permissions', body),
  assignPermissions: (roleId, permissionIds) => post(`/api/v1/roles/${roleId}/permissions`, { permissionIds }),
  revokePermission: (roleId, permissionId) => del(`/api/v1/roles/${roleId}/permissions/${permissionId}`),
  update: (id, body) => patch(`/api/v1/roles/${id}`, body),
};

export const admissions = {
  stats: (params) => get('/api/v1/admissions/stats/summary', params),
  list: (params) => list('/api/v1/admissions/applications', params),
  get: (id) => get(`/api/v1/admissions/applications/${id}`),
  evaluate: (id, meritScore) => post(`/api/v1/admissions/applications/${id}/evaluate`, { meritScore }),
  offer: (id) => post(`/api/v1/admissions/applications/${id}/offer`),
  confirm: (id) => post(`/api/v1/admissions/applications/${id}/confirm`),
  cycles: () => get('/api/v1/admissions/cycles'),
  createCycle: (body) => post('/api/v1/admissions/cycles', body),
};

export const academics = {
  ...academicsRead,
  colleges: () => get('/api/v1/academics/colleges'),
  createCollege: (body) => post('/api/v1/academics/colleges', body),
  updateCollege: (id, body) => patch(`/api/v1/academics/colleges/${id}`, body),
  departmentsAll: (params) => get('/api/v1/academics/departments', params),
  createDepartment: (body) => post('/api/v1/academics/departments', body),
  programsAll: (params) => get('/api/v1/academics/programs', params),
  createProgram: (body) => post('/api/v1/academics/programs', body),
  updateProgram: (id, body) => patch(`/api/v1/academics/programs/${id}`, body),
  createCourse: (body) => post('/api/v1/academics/courses', body),
  updateCourse: (id, body) => patch(`/api/v1/academics/courses/${id}`, body),
  saveSyllabus: (id, body) => put(`/api/v1/academics/courses/${id}/syllabus`, body),
  addPrerequisite: (id, body) => post(`/api/v1/academics/courses/${id}/prerequisites`, body),
  academicYears: () => get('/api/v1/academics/academic-years'),
  createAcademicYear: (body) => post('/api/v1/academics/academic-years', body),
  semestersAll: () => get('/api/v1/academics/semesters'),
  createSemester: (body) => post('/api/v1/academics/semesters', body),
  updateSemester: (id, body) => patch(`/api/v1/academics/semesters/${id}`, body),
  semesterSections: (id) => get(`/api/v1/academics/semesters/${id}/sections`),
  createSection: (body) => post('/api/v1/academics/sections', body),
  updateSection: (id, body) => patch(`/api/v1/academics/sections/${id}`, body),
  windows: (params) => get('/api/v1/academics/registration-windows', params),
  createWindow: (body) => post('/api/v1/academics/registration-windows', body),
  closeWindow: (id) => post(`/api/v1/academics/registration-windows/${id}/close`),
  studentEnrollments: (studentId, params) => get(`/api/v1/enrollments/student/${studentId}`, params),
};

export const timetable = {
  timeSlots: () => get('/api/v1/timetable/timeslots'),
  createTimeSlot: (body) => post('/api/v1/timetable/timeslots', body),
  classrooms: () => get('/api/v1/timetable/classrooms'),
  createClassroom: (body) => post('/api/v1/timetable/classrooms', body),
  semesterSchedules: (semesterId) => get(`/api/v1/timetable/schedules/semester/${semesterId}`),
  sectionSchedules: (sectionId) => get(`/api/v1/timetable/schedules/section/${sectionId}`),
  createSchedule: (body) => post('/api/v1/timetable/schedules', body),
  cancelClass: (scheduleId, body) => post(`/api/v1/timetable/schedules/${scheduleId}/cancel`, body),
  holidays: (params) => get('/api/v1/timetable/holidays', params),
  addHoliday: (body) => post('/api/v1/timetable/holidays', body),
};

export const attendance = {
  summary: (studentId) => get(`/api/v1/attendance/student/${studentId}/summary`),
  records: (studentId, params) => get(`/api/v1/attendance/students/${studentId}`, params),
};

export const finance = {
  invoices: (params) => list('/api/v1/finance/invoices', params),
  studentOutstanding: (studentId) => get(`/api/v1/finance/invoices/student/${studentId}`),
  balance: (userId) => get(`/api/v1/finance/ledger/balance/${userId}`),
};

export const reports = {
  academic: (params) => list('/api/v1/reports/academic', params),
  financial: (params) => list('/api/v1/reports/financial', params),
  generateAcademic: (semesterId) => post('/api/v1/reports/academic', { semesterId }),
  generateFinancial: (reportName) => post('/api/v1/reports/financial', { reportName }),
  kpis: () => get('/api/v1/reports/kpis/summary'),
  audit: (params) => list('/api/v1/audit', params),
};

export const notificationAdmin = {
  templates: () => get('/api/v1/notifications/templates'),
  createTemplate: (body) => post('/api/v1/notifications/templates', body),
  updateTemplate: (id, body) => patch(`/api/v1/notifications/templates/${id}`, body),
  send: (body) => post('/api/v1/notifications/send', body),
};

export const documents = {
  issueCertificate: (body) => post('/api/v1/documents/certificates/issue', body),
  studentCertificates: (studentId) => get(`/api/v1/documents/certificates/student/${studentId}`),
  verify: (token) => get(`/api/v1/documents/certificates/verify/${token}`),
};

export const search = {
  query: (params) => list('/api/v1/search', params),
  index: (body) => post('/api/v1/search/index', body),
};

export const exams = {
  schedules: (params) => list('/api/v1/examinations/schedules', params),
  createSchedule: (body) => post('/api/v1/examinations/schedules', body),
  generateTicket: (body) => post('/api/v1/examinations/tickets', body),
  approveTicket: (id) => patch(`/api/v1/examinations/tickets/${id}/approve`),
  studentTicket: (studentId, semesterId) => get(`/api/v1/examinations/tickets/student/${studentId}`, { semesterId }),
};

export const library = {
  books: (params) => list('/api/v1/library/books', params),
  addBook: (body) => post('/api/v1/library/books', body),
  studentLoans: (studentId) => get(`/api/v1/library/loans/student/${studentId}`),
  returnLoan: (loanId) => post(`/api/v1/library/loans/${loanId}/return`),
};

export const grading = {
  publish: (semesterId) => post('/api/v1/grades/grades/publish', { semesterId }),
  transcript: (studentId) => get(`/api/v1/grades/transcript/${studentId}`),
  gpa: (studentId) => get(`/api/v1/grades/student/${studentId}/gpa`),
};
