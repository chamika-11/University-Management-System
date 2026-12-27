'use strict';

const { connect, disconnect, as, oid, stubAcademic } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');

const faculty = { id: oid(), role: 'FACULTY' };
const otherFaculty = { id: oid(), role: 'FACULTY' };
const admin = { id: oid(), role: 'ADMIN' };
const s1 = { id: oid(), role: 'STUDENT' };
const s2 = { id: oid(), role: 'STUDENT' };
const sectionId = oid();
const semesterId = oid();
const courseId = oid();
let restore;

beforeAll(async () => {
  await connect();
  restore = stubAcademic({ sections: { [sectionId]: { facultyId: faculty.id, courseId, semesterId } }, enrollments: { [s1.id]: [sectionId], [s2.id]: [sectionId] } });
});
afterAll(async () => { restore(); await disconnect(); });

const api = (method, url, user, body) => {
  const r = request(app)[method](`/api/v1/grading${url}`).set(as(user));
  return body === undefined ? r : r.send(body);
};
const bulk = (user, grades) => api('post', '/bulk', user, { sectionId, semesterId, courseId, grades });

describe('section gradebook', () => {
  let g1;

  it('#39 bulk save computes letter grades; other faculty and students are refused', async () => {
    expect((await bulk(otherFaculty, [{ studentId: s1.id, marks: 50 }])).status).toBe(403);
    expect((await bulk(s1, [{ studentId: s1.id, marks: 100 }])).status).toBe(403);
    const res = await bulk(faculty, [{ studentId: s1.id, marks: 85 }, { studentId: s2.id, marks: 62 }]);
    expect(res.status).toBe(200);
    expect(res.body.data.errors).toEqual([]);
    expect(res.body.data.saved.map((g) => [g.letterGrade, g.gradePoints])).toEqual([['A', 9], ['B', 7]]);
  });

  it('#39 rejects marks outside 0-100', async () => {
    const res = await bulk(faculty, [{ studentId: s1.id, marks: 120 }]);
    expect([400, 422]).toContain(res.status);
  });

  it('#38 gradebook for the section faculty only', async () => {
    const res = await api('get', `/sections/${sectionId}`, faculty);
    expect(res.status).toBe(200);
    expect(res.body.data.grades).toHaveLength(2);
    g1 = res.body.data.grades.find((g) => g.studentId === s1.id);
    expect((await api('get', `/sections/${sectionId}`, otherFaculty)).status).toBe(403);
  });

  it('#40 edits an unpublished grade and recomputes the letter', async () => {
    const res = await api('patch', `/grades/${g1._id}`, faculty, { marks: 91 });
    expect(res.status).toBe(200);
    expect(res.body.data.grade).toMatchObject({ marks: 91, letterGrade: 'A+', gradePoints: 10 });
  });

  it('students see nothing until grades are published', async () => {
    expect((await api('get', '/grades', s1)).body.data).toHaveLength(0);
  });

  it('only admins publish; publishing builds the transcript and #3 GPA', async () => {
    expect((await api('post', '/grades/publish', faculty, { semesterId })).status).toBe(403);
    expect((await api('post', '/grades/publish', admin, { semesterId })).status).toBe(200);
    const mine = await api('get', '/grades', s1);
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0].isPublished).toBe(true);
    const gpa = await api('get', `/student/${s1.id}/gpa`, s1);
    expect(gpa.body.data.gpa).toMatchObject({ cgpa: 10, totalCredits: 3, scale: 10 });
    expect(gpa.body.data.gpa.semesters).toEqual([{ semesterId, sgpa: 10, creditsEarned: 3 }]);
    expect((await api('get', `/student/${s1.id}/gpa`, s2)).status).toBe(403);
    expect((await api('get', `/student/${s1.id}/gpa`, faculty)).status).toBe(200);
  });

  it('#3 a student with no published grades gets an empty summary', async () => {
    const other = oid();
    const res = await api('get', `/student/${other}/gpa`, admin);
    expect(res.body.data.gpa).toMatchObject({ cgpa: 0, totalCredits: 0, semesters: [] });
  });

  it('#40 published grades are locked, also through bulk', async () => {
    const res = await api('patch', `/grades/${g1._id}`, faculty, { marks: 10 });
    expect(res.status).toBe(409);
    const b = await bulk(faculty, [{ studentId: s1.id, marks: 10 }]);
    expect(b.status).toBe(409);
    expect(b.body.data.errors[0].code).toBe('GRADE_PUBLISHED');
  });

  it('transcript: self via /transcript, staff via /transcript/:id', async () => {
    expect((await api('get', '/transcript', s1)).body.data.transcript.cgpa).toBe(10);
    expect((await api('get', `/transcript/${s1.id}`, faculty)).status).toBe(200);
    expect((await api('get', `/transcript/${s1.id}`, s2)).status).toBe(403);
  });
});

describe('appeals', () => {
  let gradeId; let appealId;

  beforeAll(async () => {
    const res = await api('get', '/grades', s2);
    gradeId = res.body.data[0]._id;
  });

  it('students appeal their own published grade once', async () => {
    expect((await api('post', '/appeals', s1, { gradeId, reason: 'Please re-check my final exam.' })).status).toBe(403);
    expect([400, 422]).toContain((await api('post', '/appeals', s2, { gradeId, reason: 'short' })).status);
    const res = await api('post', '/appeals', s2, { gradeId, reason: 'Please re-check question 3.' });
    expect(res.status).toBe(201);
    appealId = res.body.data.appeal._id;
    expect((await api('post', '/appeals', s2, { gradeId, reason: 'Please re-check question 3.' })).status).toBe(409);
  });

  it('faculty list only appeals on grades they gave', async () => {
    expect((await api('get', '/appeals', faculty)).body.data.appeals.map((a) => a._id)).toEqual([appealId]);
    expect((await api('get', '/appeals', otherFaculty)).body.data.appeals).toEqual([]);
    expect((await api('get', '/appeals', s1)).body.data.appeals).toEqual([]);
  });

  it('resolving with new marks regrades the published grade and the GPA', async () => {
    expect((await api('patch', `/appeals/${appealId}/resolve`, otherFaculty, { status: 'RESOLVED', newMarks: 95 })).status).toBe(403);
    const res = await api('patch', `/appeals/${appealId}/resolve`, faculty, { status: 'RESOLVED', newMarks: 81, facultyNotes: 'Q3 re-marked' });
    expect(res.status).toBe(200);
    const g = (await api('get', '/grades', s2)).body.data[0];
    expect(g).toMatchObject({ marks: 81, letterGrade: 'A' });
    expect((await api('get', `/student/${s2.id}/gpa`, s2)).body.data.gpa.cgpa).toBe(9);
    expect((await api('patch', `/appeals/${appealId}/resolve`, faculty, { status: 'REJECTED' })).status).toBe(400);
  });
});
