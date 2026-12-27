'use strict';

const { connect, disconnect, as, oid } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');
const College = require('../../src/models/College.model');
const Department = require('../../src/models/Department.model');
const Program = require('../../src/models/Program.model');
const Course = require('../../src/models/Course.model');
const AcademicYear = require('../../src/models/AcademicYear.model');
const Semester = require('../../src/models/Semester.model');
const CourseSection = require('../../src/models/CourseSection.model');
const RegistrationWindow = require('../../src/models/RegistrationWindow.model');

const admin = { id: oid(), role: 'ADMIN' };
const fac1 = { id: oid(), role: 'FACULTY' };
const fac2 = { id: oid(), role: 'FACULTY' };
const stu1 = { id: oid(), role: 'STUDENT' };
const stu2 = { id: oid(), role: 'STUDENT' };

const DAY = 24 * 3600 * 1000;
let program, cs101, ma101, active, upcoming, secA, secB, secOld;

beforeAll(async () => {
  await connect();
  const college = await College.create({ name: 'Jest College', code: 'JC' });
  const dept = await Department.create({ name: 'Computing', code: 'JCOMP', collegeId: college._id });
  program = await Program.create({ name: 'BSc CS', code: 'JBSC', departmentId: dept._id, degreeType: 'BACHELOR', durationYears: 4, totalCredits: 120 });
  cs101 = await Course.create({ code: 'JCS101', title: 'Intro', departmentId: dept._id, credits: 3 });
  ma101 = await Course.create({ code: 'JMA101', title: 'Maths', departmentId: dept._id, credits: 3 });
  const year = await AcademicYear.create({ year: '2026/2027', startDate: new Date(Date.now() - 100 * DAY), endDate: new Date(Date.now() + 200 * DAY) });
  active = await Semester.create({ academicYearId: year._id, name: 'Active', number: 1, startDate: new Date(Date.now() - 30 * DAY), endDate: new Date(Date.now() + 60 * DAY), status: 'ACTIVE' });
  upcoming = await Semester.create({ academicYearId: year._id, name: 'Next', number: 2, startDate: new Date(Date.now() + 90 * DAY), endDate: new Date(Date.now() + 180 * DAY), status: 'UPCOMING' });
  secA = await CourseSection.create({ courseId: cs101._id, semesterId: active._id, capacity: 30, facultyId: fac1.id, sectionCode: 'A' });
  secB = await CourseSection.create({ courseId: ma101._id, semesterId: active._id, capacity: 30, facultyId: fac2.id, sectionCode: 'B' });
  secOld = await CourseSection.create({ courseId: ma101._id, semesterId: upcoming._id, capacity: 30, facultyId: fac1.id, sectionCode: 'C' });
});

afterAll(disconnect);

describe('auth', () => {
  it('rejects requests without the internal secret', async () => {
    const res = await request(app).get('/api/v1/academics/colleges').set({ 'x-user-id': admin.id, 'x-user-role': 'ADMIN' });
    expect(res.status).toBe(401);
  });
});

describe('sections', () => {
  it('GET /sections/mine returns only my sections in the active semester', async () => {
    const res = await request(app).get('/api/v1/academics/sections/mine').set(as(fac1));
    expect(res.status).toBe(200);
    expect(res.body.data.sections.map((s) => String(s._id))).toEqual([String(secA._id)]);
  });

  it('GET /sections/mine?all=true includes other semesters', async () => {
    const res = await request(app).get('/api/v1/academics/sections/mine?all=true').set(as(fac1));
    expect(res.body.data.sections.map((s) => String(s._id)).sort()).toEqual([String(secA._id), String(secOld._id)].sort());
  });

  it('GET /sections/mine is faculty only', async () => {
    const res = await request(app).get('/api/v1/academics/sections/mine').set(as(stu1));
    expect(res.status).toBe(403);
  });

  it('GET /sections/:id populates course and semester', async () => {
    const res = await request(app).get(`/api/v1/academics/sections/${secA._id}`).set(as(stu1));
    expect(res.status).toBe(200);
    expect(res.body.data.section.courseId.code).toBe('JCS101');
    expect(res.body.data.section.semesterId.name).toBe('Active');
  });

  it('GET /sections/:id rejects a malformed id', async () => {
    const res = await request(app).get('/api/v1/academics/sections/not-an-id').set(as(stu1));
    expect([400, 422]).toContain(res.status);
  });

  it('GET /sections filters by courseId and semesterId', async () => {
    let res = await request(app).get(`/api/v1/academics/sections?courseId=${ma101._id}`).set(as(stu1));
    expect(res.status).toBe(200);
    const ids = (body) => (body.data.sections || body.data).map((s) => String(s._id)).sort();
    expect(ids(res.body)).toEqual([String(secB._id), String(secOld._id)].sort());
    res = await request(app).get(`/api/v1/academics/sections?courseId=${ma101._id}&semesterId=${active._id}`).set(as(stu1));
    expect(ids(res.body)).toEqual([String(secB._id)]);
    res = await request(app).get('/api/v1/academics/sections?courseId=bad').set(as(stu1));
    expect(res.status).toBe(400);
  });

  it('faculty cannot read the roster of a section that is not theirs', async () => {
    const res = await request(app).get(`/api/v1/academics/sections/${secB._id}/enrollments`).set(as(fac1));
    expect(res.status).toBe(403);
  });
});

describe('semesters and programs', () => {
  it('PATCH /semesters/:id updates for admins', async () => {
    const res = await request(app).patch(`/api/v1/academics/semesters/${upcoming._id}`).set(as(admin)).send({ name: 'Next (renamed)' });
    expect(res.status).toBe(200);
    expect(res.body.data.semester.name).toBe('Next (renamed)');
  });

  it('PATCH /semesters/:id rejects faculty and empty bodies', async () => {
    expect((await request(app).patch(`/api/v1/academics/semesters/${upcoming._id}`).set(as(fac1)).send({ name: 'x' })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/academics/semesters/${upcoming._id}`).set(as(admin)).send({})).status).toBe(422);
  });

  it('PATCH /programs/:id updates for admins', async () => {
    const res = await request(app).patch(`/api/v1/academics/programs/${program._id}`).set(as(admin)).send({ totalCredits: 130 });
    expect(res.status).toBe(200);
    expect((await Program.findById(program._id)).totalCredits).toBe(130);
  });

  it('PATCH /programs/:id validates fields', async () => {
    const res = await request(app).patch(`/api/v1/academics/programs/${program._id}`).set(as(admin)).send({ degreeType: 'NOPE' });
    expect(res.status).toBe(422);
  });
});

describe('registration windows and enrollment', () => {
  let windowId;

  it('enrollment is open while a semester has no windows', async () => {
    const res = await request(app).post('/api/v1/enrollments').set(as(stu1)).send({ sectionId: String(secA._id), semesterId: String(active._id) });
    expect(res.status).toBe(201);
  });

  it('enrolling twice is a conflict', async () => {
    const res = await request(app).post('/api/v1/enrollments').set(as(stu1)).send({ sectionId: String(secA._id), semesterId: String(active._id) });
    expect(res.status).toBe(409);
  });

  it('POST /registration-windows is admin only and validates dates', async () => {
    const body = { semesterId: String(active._id), openDate: new Date(Date.now() - DAY), closeDate: new Date(Date.now() + DAY) };
    expect((await request(app).post('/api/v1/academics/registration-windows').set(as(stu1)).send(body)).status).toBe(403);
    expect((await request(app).post('/api/v1/academics/registration-windows').set(as(admin)).send({ ...body, closeDate: new Date(Date.now() - 2 * DAY) })).status).toBe(422);
    const res = await request(app).post('/api/v1/academics/registration-windows').set(as(admin)).send(body);
    expect(res.status).toBe(201);
    windowId = res.body.data.window._id;
  });

  it('GET /registration-windows?activeOnly=true lists the open window', async () => {
    const res = await request(app).get(`/api/v1/academics/registration-windows?semesterId=${active._id}&activeOnly=true`).set(as(stu2));
    expect(res.status).toBe(200);
    expect(res.body.data.windows.map((w) => w._id)).toEqual([windowId]);
  });

  it('enrollment succeeds while the window is open', async () => {
    const res = await request(app).post('/api/v1/enrollments').set(as(stu2)).send({ sectionId: String(secB._id), semesterId: String(active._id) });
    expect(res.status).toBe(201);
  });

  it('closing the window blocks enrollment with REGISTRATION_CLOSED', async () => {
    expect((await request(app).post(`/api/v1/academics/registration-windows/${windowId}/close`).set(as(admin))).status).toBe(200);
    expect((await RegistrationWindow.findById(windowId)).isActive).toBe(false);
    const res = await request(app).post('/api/v1/enrollments').set(as(stu2)).send({ sectionId: String(secA._id), semesterId: String(active._id) });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REGISTRATION_CLOSED');
  });

  it('only students can enroll', async () => {
    const res = await request(app).post('/api/v1/enrollments').set(as(fac1)).send({ sectionId: String(secA._id), semesterId: String(active._id) });
    expect(res.status).toBe(403);
  });
});

describe('GET /enrollments/student/:studentId', () => {
  it('lets a student read their own enrollments, populated', async () => {
    const res = await request(app).get(`/api/v1/enrollments/student/${stu1.id}`).set(as(stu1));
    expect(res.status).toBe(200);
    expect(res.body.data.enrollments).toHaveLength(1);
    expect(String(res.body.data.enrollments[0].sectionId._id)).toBe(String(secA._id));
  });

  it('forbids reading another student', async () => {
    const res = await request(app).get(`/api/v1/enrollments/student/${stu1.id}`).set(as(stu2));
    expect(res.status).toBe(403);
  });

  it('allows staff', async () => {
    const res = await request(app).get(`/api/v1/enrollments/student/${stu2.id}?status=CONFIRMED`).set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.enrollments).toHaveLength(1);
  });

  it('section faculty sees the roster', async () => {
    const res = await request(app).get(`/api/v1/academics/sections/${secA._id}/enrollments`).set(as(fac1));
    expect(res.status).toBe(200);
    expect(res.body.data.map((e) => e.studentId)).toEqual([stu1.id]);
  });
});
