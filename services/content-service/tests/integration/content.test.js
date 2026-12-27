'use strict';

const { connect, disconnect, as, oid, stubAcademic } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');

const faculty = { id: oid(), role: 'FACULTY' };
const otherFaculty = { id: oid(), role: 'FACULTY' };
const student = { id: oid(), role: 'STUDENT' };
const student2 = { id: oid(), role: 'STUDENT' };
const admin = { id: oid(), role: 'ADMIN' };
const courseId = oid();
const sectionId = oid();
let restore;

beforeAll(async () => {
  await connect();
  restore = stubAcademic({
    sections: { [sectionId]: { facultyId: faculty.id, courseId } },
    enrollments: { [student.id]: [sectionId], [student2.id]: [sectionId] },
  });
});
afterAll(async () => { restore(); await disconnect(); });

const api = (method, url, user, body) => {
  const r = request(app)[method](url);
  if (user) r.set(as(user));
  return body === undefined ? r : r.send(body);
};

describe('auth', () => {
  it('rejects requests without the gateway secret', async () => {
    const res = await request(app).get(`/api/v1/content/modules?courseId=${courseId}`).set({ 'x-user-id': student.id, 'x-user-role': 'STUDENT' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_INTERNAL_SECRET');
  });
});

describe('modules and lessons', () => {
  let moduleId; let draftId; let publishedId;

  it('faculty creates a module; students cannot (#14 setup)', async () => {
    const res = await api('post', '/api/v1/content/modules', faculty, { courseId, title: 'Week 1', order: 0 });
    expect(res.status).toBe(201);
    moduleId = res.body.data.module._id;
    expect((await api('post', '/api/v1/content/modules', student, { courseId, title: 'Nope' })).status).toBe(403);
  });

  it('creates lessons, publishing one', async () => {
    const draft = await api('post', '/api/v1/content/lessons', faculty, { moduleId, title: 'Draft', content: 'x', order: 1 });
    const pub = await api('post', '/api/v1/content/lessons', faculty, { moduleId, title: 'Intro', content: '# Hello', order: 0, isPublished: true });
    expect(draft.status).toBe(201);
    expect(pub.status).toBe(201);
    draftId = draft.body.data.lesson._id;
    publishedId = pub.body.data.lesson._id;
  });

  it('#14 module detail: faculty sees every lesson in order, students only published ones', async () => {
    const f = await api('get', `/api/v1/content/modules/${moduleId}`, faculty);
    expect(f.body.data.module.lessons.map((l) => l.title)).toEqual(['Intro', 'Draft']);
    const s = await api('get', `/api/v1/content/modules/${moduleId}`, student);
    expect(s.body.data.module.lessons.map((l) => l.title)).toEqual(['Intro']);
  });

  it('#17 students get 404 for an unpublished lesson', async () => {
    expect((await api('get', `/api/v1/content/lessons/${draftId}`, student)).status).toBe(404);
    expect((await api('get', `/api/v1/content/lessons/${draftId}`, faculty)).status).toBe(200);
  });

  it('#15 #18 only the module owner (or an admin) can edit', async () => {
    expect((await api('patch', `/api/v1/content/modules/${moduleId}`, otherFaculty, { title: 'Hijack' })).status).toBe(403);
    expect((await api('patch', `/api/v1/content/lessons/${draftId}`, otherFaculty, { title: 'Hijack' })).status).toBe(403);
    const ok = await api('patch', `/api/v1/content/modules/${moduleId}`, faculty, { title: 'Week 1: Basics' });
    expect(ok.body.data.module.title).toBe('Week 1: Basics');
    const asAdmin = await api('patch', `/api/v1/content/lessons/${draftId}`, admin, { durationMin: 15 });
    expect(asAdmin.body.data.lesson.durationMin).toBe(15);
  });

  it('#18 rejects an empty patch and a non-URL fileUrl', async () => {
    expect((await api('patch', `/api/v1/content/lessons/${draftId}`, faculty, {})).status).toBe(422);
    expect((await api('patch', `/api/v1/content/lessons/${draftId}`, faculty, { fileUrl: 'not a url' })).status).toBe(422);
  });

  it('#20 publish toggles visibility', async () => {
    const res = await api('post', `/api/v1/content/lessons/${draftId}/publish`, faculty, { isPublished: true });
    expect(res.body.data.lesson.isPublished).toBe(true);
    expect((await api('get', `/api/v1/content/lessons/${draftId}`, student)).status).toBe(200);
  });

  it('#21 #22 completion is idempotent and drives the progress percentage', async () => {
    expect((await api('post', `/api/v1/content/lessons/${publishedId}/complete`, student)).status).toBe(200);
    expect((await api('post', `/api/v1/content/lessons/${publishedId}/complete`, student)).status).toBe(200);
    const p = await api('get', `/api/v1/content/courses/${courseId}/progress`, student);
    expect(p.body.data.progress).toMatchObject({ totalLessons: 2, completedLessons: 1, percent: 50, completedLessonIds: [publishedId] });
    expect((await api('post', `/api/v1/content/lessons/${publishedId}/complete`, faculty)).status).toBe(403);
  });

  it('#23 class progress lists the whole roster (0% included) for the section faculty only', async () => {
    const res = await api('get', `/api/v1/content/courses/${courseId}/progress/students?sectionId=${sectionId}`, faculty);
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.data.progress.students.map((s) => [s.studentId, s.percent]));
    expect(byId).toEqual({ [student.id]: 50, [student2.id]: 0 });
    expect((await api('get', `/api/v1/content/courses/${courseId}/progress/students?sectionId=${sectionId}`, otherFaculty)).status).toBe(403);
  });

  it('#19 #16 deleting a lesson and soft-deleting a module', async () => {
    expect((await api('delete', `/api/v1/content/lessons/${draftId}`, otherFaculty)).status).toBe(403);
    expect((await api('delete', `/api/v1/content/lessons/${draftId}`, faculty)).status).toBe(200);
    expect((await api('delete', `/api/v1/content/modules/${moduleId}`, faculty)).status).toBe(200);
    const list = await api('get', `/api/v1/content/modules?courseId=${courseId}`, student);
    expect(list.body.data.modules).toHaveLength(0);
    expect((await api('get', `/api/v1/content/lessons/${publishedId}`, student)).status).toBe(404);
  });
});

describe('announcements (#24-26)', () => {
  let firstId;
  it('section faculty posts; other faculty cannot', async () => {
    const a = await api('post', '/api/v1/content/announcements', faculty, { sectionId, courseId, title: 'Welcome', body: 'Hi' });
    expect(a.status).toBe(201);
    firstId = a.body.data.announcement._id;
    await api('post', '/api/v1/content/announcements', faculty, { sectionId, courseId, title: 'Exam moved', body: '!', isPinned: true });
    expect((await api('post', '/api/v1/content/announcements', otherFaculty, { sectionId, title: 'x', body: 'y' })).status).toBe(403);
  });

  it('lists pinned first, paginated', async () => {
    const res = await api('get', `/api/v1/content/sections/${sectionId}/announcements?limit=10`, student);
    expect(res.status).toBe(200);
    expect(res.body.data.map((a) => a.title)).toEqual(['Exam moved', 'Welcome']);
    expect(res.body.pagination.total).toBe(2);
  });

  it('only the author or an admin deletes', async () => {
    expect((await api('delete', `/api/v1/content/announcements/${firstId}`, otherFaculty)).status).toBe(403);
    expect((await api('delete', `/api/v1/content/announcements/${firstId}`, admin)).status).toBe(200);
  });
});

describe('live sessions', () => {
  it('schedules with a generated link, lists, and only the host ends it', async () => {
    const start = new Date(Date.now() + 3600e3).toISOString();
    const end = new Date(Date.now() + 7200e3).toISOString();
    expect((await api('post', '/api/v1/content/livesessions', faculty, { sectionId, title: 'Bad', startTime: end, endTime: start })).status).toBe(422);
    const created = await api('post', '/api/v1/content/livesessions', faculty, { sectionId, title: 'Office hours', startTime: start, endTime: end });
    expect(created.status).toBe(201);
    const list = await api('get', `/api/v1/content/sections/${sectionId}/livesessions`, student);
    const s = list.body.data.liveSessions[0];
    expect(s.meetingLink).toMatch(/^https:\/\//);
    expect(s.hostId).toBe(faculty.id);
    expect((await api('post', `/api/v1/content/livesessions/${s._id}/end`, otherFaculty)).status).toBe(403);
    const ended = await api('post', `/api/v1/content/livesessions/${s._id}/end`, faculty);
    expect(ended.status).toBe(200);
  });
});
