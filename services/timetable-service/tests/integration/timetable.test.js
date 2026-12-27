'use strict';

const { connect, disconnect, as, oid, stubAcademic } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');
const TimeSlot = require('../../src/models/TimeSlot.model');
const Schedule = require('../../src/models/Schedule.model');
const AttendanceSession = require('../../src/models/AttendanceSession.model');
const AttendanceRecord = require('../../src/models/AttendanceRecord.model');

const fac1 = { id: oid(), role: 'FACULTY' };
const fac2 = { id: oid(), role: 'FACULTY' };
const admin = { id: oid(), role: 'ADMIN' };
const stu1 = { id: oid(), role: 'STUDENT' };
const stu2 = { id: oid(), role: 'STUDENT' };
const semesterId = oid();
const secA = oid(); // fac1, assigned on the section only (schedule has no facultyId)
const secB = oid(); // fac1, set on the schedule
const secC = oid(); // fac2

const DAY = 24 * 3600 * 1000;
let restoreFetch;

beforeAll(async () => {
  await connect();
  restoreFetch = stubAcademic({
    sections: { [secA]: { facultyId: fac1.id }, [secB]: { facultyId: fac1.id }, [secC]: { facultyId: fac2.id } },
    enrollments: { [stu1.id]: [secA], [stu2.id]: [secA] },
  });
  const slot = (dayOfWeek, startTime) => TimeSlot.create({ dayOfWeek, startTime, endTime: '23:00', durationMin: 60 });
  const [sun, mon9, mon14, wed] = await Promise.all([slot(0, '09:00'), slot(1, '09:00'), slot(1, '14:00'), slot(3, '10:00')]);
  const sched = (sectionId, timeSlotId, facultyId = null) => Schedule.create({
    sectionId, semesterId, courseId: oid(), facultyId, timeSlotId,
    effectiveFrom: new Date(Date.now() - 30 * DAY), effectiveTo: new Date(Date.now() + 60 * DAY),
  });
  const sA = await sched(secA, sun._id);
  await sched(secB, mon14._id, fac1.id);
  await sched(secA, mon9._id);
  await sched(secC, wed._id, fac2.id);

  // Three closed sessions for secA: stu1 present, late, absent; stu2 present once and excused once.
  const statuses = { [stu1.id]: ['PRESENT', 'LATE', 'ABSENT'], [stu2.id]: ['PRESENT', 'EXCUSED', null] };
  for (let i = 0; i < 3; i++) {
    const session = await AttendanceSession.create({ scheduleId: sA._id, sectionId: secA, semesterId, sessionDate: new Date(Date.now() - (i + 1) * DAY), status: 'CLOSED' });
    for (const [studentId, list] of Object.entries(statuses)) {
      if (list[i]) await AttendanceRecord.create({ sessionId: session._id, studentId, sectionId: secA, semesterId, status: list[i] });
    }
  }
});

afterAll(async () => {
  restoreFetch();
  await disconnect();
});

describe('GET /timetable/faculty/:facultyId', () => {
  it('returns my schedules (by schedule or section assignment), Monday first', async () => {
    const res = await request(app).get(`/api/v1/timetable/faculty/${fac1.id}`).set(as(fac1));
    expect(res.status).toBe(200);
    const rows = res.body.data.schedules.map((s) => `${s.timeSlotId.dayOfWeek}@${s.timeSlotId.startTime}`);
    expect(rows).toEqual(['1@09:00', '1@14:00', '0@09:00']);
  });

  it("forbids reading another faculty member's timetable", async () => {
    expect((await request(app).get(`/api/v1/timetable/faculty/${fac2.id}`).set(as(fac1))).status).toBe(403);
  });

  it('lets admins read any timetable and blocks students', async () => {
    const res = await request(app).get(`/api/v1/timetable/faculty/${fac2.id}`).set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.schedules).toHaveLength(1);
    expect((await request(app).get(`/api/v1/timetable/faculty/${fac1.id}`).set(as(stu1))).status).toBe(403);
  });
});

describe('GET /timetable/attendance/student/:studentId/summary', () => {
  it('computes per-section and overall percentages (late counts as attended)', async () => {
    const res = await request(app).get(`/api/v1/timetable/attendance/student/${stu1.id}/summary`).set(as(stu1));
    expect(res.status).toBe(200);
    const { summary } = res.body.data;
    expect(summary.sections).toHaveLength(1);
    expect(summary.sections[0]).toMatchObject({ sectionId: secA, present: 1, late: 1, absent: 1, totalSessions: 3, percentage: 67 });
    expect(summary.overallPercentage).toBe(67);
  });

  it('excludes excused sessions and counts sessions with no record as missed', async () => {
    const res = await request(app).get(`/api/v1/timetable/attendance/student/${stu2.id}/summary`).set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.summary.sections[0]).toMatchObject({ present: 1, excused: 1, totalSessions: 3, percentage: 50 });
  });

  it("forbids a student reading someone else's summary", async () => {
    expect((await request(app).get(`/api/v1/timetable/attendance/student/${stu2.id}/summary`).set(as(stu1))).status).toBe(403);
  });

  it('returns 100% with no sections for a student without records', async () => {
    const res = await request(app).get(`/api/v1/timetable/attendance/student/${oid()}/summary`).set(as(admin));
    expect(res.body.data.summary).toMatchObject({ overallPercentage: 100, sections: [] });
  });
});
