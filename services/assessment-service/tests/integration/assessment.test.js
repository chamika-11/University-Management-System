'use strict';

const { connect, disconnect, as, oid, stubAcademic, mongoose } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');

const faculty = { id: oid(), role: 'FACULTY' };
const otherFaculty = { id: oid(), role: 'FACULTY' };
const student = { id: oid(), role: 'STUDENT' };
const outsider = { id: oid(), role: 'STUDENT' };
const sectionId = oid();
let restore;

beforeAll(async () => {
  await connect();
  restore = stubAcademic({ sections: { [sectionId]: { facultyId: faculty.id } }, enrollments: { [student.id]: [sectionId] } });
});
afterAll(async () => { restore(); await disconnect(); });

const api = (method, url, user, body) => {
  const r = request(app)[method](url).set(as(user));
  return body === undefined ? r : r.send(body);
};
const future = (h) => new Date(Date.now() + h * 3600e3).toISOString();

describe('assignments', () => {
  let id; let submissionId;

  it('section faculty creates; other faculty and students cannot', async () => {
    const body = { title: 'FizzBuzz', description: 'Write it', sectionId, dueDate: future(24), maxMarks: 20 };
    expect((await api('post', '/api/v1/assessments', otherFaculty, body)).status).toBe(403);
    expect((await api('post', '/api/v1/assessments', student, body)).status).toBe(403);
    const res = await api('post', '/api/v1/assessments', faculty, body);
    expect(res.status).toBe(201);
    id = res.body.data.assignment._id;
  });

  it('#27 detail and list by section', async () => {
    expect((await api('get', `/api/v1/assessments/${id}`, student)).body.data.assignment.maxMarks).toBe(20);
    const list = await api('get', `/api/v1/assessments?sectionId=${sectionId}`, student);
    expect(list.body.data.map((a) => a._id)).toEqual([id]);
  });

  it('#28 only the owner edits', async () => {
    expect((await api('patch', `/api/v1/assessments/${id}`, otherFaculty, { title: 'x' })).status).toBe(403);
    const ok = await api('patch', `/api/v1/assessments/${id}`, faculty, { title: 'FizzBuzz v2' });
    expect(ok.body.data.assignment.title).toBe('FizzBuzz v2');
  });

  it('#30 my-submission is 404 before submitting; outsiders cannot submit', async () => {
    expect((await api('get', `/api/v1/assessments/${id}/my-submission`, student)).status).toBe(404);
    const res = await api('post', `/api/v1/assessments/${id}/submit`, outsider, { fileUrl: '/api/v1/documents/files/x' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_ENROLLED');
  });

  it('student submits once', async () => {
    const res = await api('post', `/api/v1/assessments/${id}/submit`, student, { fileUrl: '/api/v1/documents/files/abc' });
    expect(res.status).toBe(201);
    expect(res.body.data.submission.isLate).toBe(false);
    submissionId = res.body.data.submission._id;
    expect((await api('post', `/api/v1/assessments/${id}/submit`, student, { fileUrl: '/x' })).status).toBe(409);
  });

  it('#13 pending grading lists it for the owner only', async () => {
    const mine = await api('get', '/api/v1/assessments/pending-grading', faculty);
    expect(mine.body.data.map((s) => s._id)).toEqual([submissionId]);
    expect(mine.body.data[0].assignmentId.title).toBe('FizzBuzz v2');
    expect((await api('get', '/api/v1/assessments/pending-grading', otherFaculty)).body.data).toHaveLength(0);
  });

  it('grades within maxMarks; #31 student sees marks and feedback', async () => {
    expect((await api('post', `/api/v1/assessments/submissions/${submissionId}/grade`, faculty, { marksObtained: 25 })).status).toBe(400);
    expect((await api('post', `/api/v1/assessments/submissions/${submissionId}/grade`, otherFaculty, { marksObtained: 5 })).status).toBe(403);
    expect((await api('post', `/api/v1/assessments/submissions/${submissionId}/grade`, faculty, { marksObtained: 18, feedback: 'Nice' })).status).toBe(200);
    const mine = await api('get', '/api/v1/assessments/submissions/me', student);
    expect(mine.body.data[0]).toMatchObject({ marksObtained: 18, feedback: 'Nice', status: 'GRADED' });
    expect((await api('get', '/api/v1/assessments/pending-grading', faculty)).body.data).toHaveLength(0);
  });

  it('#28 maxMarks cannot drop below an awarded mark; #29 delete with submissions is 409', async () => {
    const low = await api('patch', `/api/v1/assessments/${id}`, faculty, { maxMarks: 10 });
    expect(low.status).toBe(400);
    expect(low.body.code).toBe('MAX_MARKS_TOO_LOW');
    const del = await api('delete', `/api/v1/assessments/${id}`, faculty);
    expect(del.status).toBe(409);
  });

  it('#29 delete works when there are no submissions', async () => {
    const res = await api('post', '/api/v1/assessments', faculty, { title: 'Tmp', description: 'x', sectionId, dueDate: future(1), maxMarks: 5 });
    expect((await api('delete', `/api/v1/assessments/${res.body.data.assignment._id}`, faculty)).status).toBe(200);
  });
});

describe('quizzes', () => {
  const questions = [
    { text: '1 + 1?', type: 'MCQ', options: ['1', '2', '3'], correctIndex: 1, marks: 2 },
    { text: 'The sky is green.', type: 'TRUE_FALSE', options: ['True', 'False'], correctIndex: 1, marks: 1 },
  ];
  let quizId; let qids;

  it('#32 creates a draft; students cannot create', async () => {
    expect((await api('post', '/api/v1/assessments/quizzes', student, { sectionId, title: 'x', questions })).status).toBe(403);
    const res = await api('post', '/api/v1/assessments/quizzes', faculty, { sectionId, title: 'Quiz 1', timeLimitMin: 10, maxAttempts: 1, questions });
    expect(res.status).toBe(201);
    quizId = res.body.data.quiz._id;
    qids = res.body.data.quiz.questions.map((q) => q._id);
  });

  it('#33 students do not see drafts', async () => {
    expect((await api('get', `/api/v1/assessments/quizzes?sectionId=${sectionId}`, student)).body.data).toHaveLength(0);
    expect((await api('get', `/api/v1/assessments/quizzes?sectionId=${sectionId}`, faculty)).body.data).toHaveLength(1);
  });

  it('#34 publishing; correctIndex is hidden from students only', async () => {
    await api('patch', `/api/v1/assessments/quizzes/${quizId}`, faculty, { isPublished: true });
    const s = await api('get', `/api/v1/assessments/quizzes/${quizId}`, student);
    expect(s.body.data.quiz.questions.every((q) => q.correctIndex === undefined)).toBe(true);
    const f = await api('get', `/api/v1/assessments/quizzes/${quizId}`, faculty);
    expect(f.body.data.quiz.questions.map((q) => q.correctIndex)).toEqual([1, 1]);
  });

  it('#35 start: outsiders blocked, second start resumes', async () => {
    expect((await api('post', `/api/v1/assessments/quizzes/${quizId}/attempts`, outsider)).status).toBe(403);
    const a = await api('post', `/api/v1/assessments/quizzes/${quizId}/attempts`, student);
    expect(a.status).toBe(201);
    expect(a.body.data.attempt.deadline).toBeTruthy();
    expect(a.body.data.quiz.questions[0].correctIndex).toBeUndefined();
    const again = await api('post', `/api/v1/assessments/quizzes/${quizId}/attempts`, student);
    expect(again.status).toBe(200);
    expect(again.body.data.attempt._id).toBe(a.body.data.attempt._id);
  });

  it('#36 auto-grades server-side and enforces maxAttempts', async () => {
    const start = await api('post', `/api/v1/assessments/quizzes/${quizId}/attempts`, student);
    const res = await api('post', `/api/v1/assessments/quizzes/attempts/${start.body.data.attempt._id}/submit`, student, {
      answers: [{ questionId: qids[0], selectedIndex: 1 }, { questionId: qids[1], selectedIndex: 0 }],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.attempt).toMatchObject({ score: 2, totalMarks: 3, status: 'SUBMITTED' });
    expect(res.body.data.attempt.answers.map((a) => a.isCorrect)).toEqual([true, false]);
    const resubmit = await api('post', `/api/v1/assessments/quizzes/attempts/${start.body.data.attempt._id}/submit`, student, { answers: [] });
    expect(resubmit.status).toBe(409);
    const more = await api('post', `/api/v1/assessments/quizzes/${quizId}/attempts`, student);
    expect(more.status).toBe(403);
    expect(more.body.code).toBe('NO_ATTEMPTS_LEFT');
  });

  it('quiz content is locked once attempted, but publication can still change', async () => {
    const locked = await api('patch', `/api/v1/assessments/quizzes/${quizId}`, faculty, { title: 'Changed' });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe('QUIZ_HAS_ATTEMPTS');
    expect((await api('patch', `/api/v1/assessments/quizzes/${quizId}`, faculty, { closesAt: future(2) })).status).toBe(200);
    expect((await api('patch', `/api/v1/assessments/quizzes/${quizId}`, otherFaculty, { isPublished: false })).status).toBe(403);
  });

  it('#36 rejects a submission after the time limit and expires the attempt', async () => {
    const q2 = await api('post', '/api/v1/assessments/quizzes', faculty, { sectionId, title: 'Timed', timeLimitMin: 1, maxAttempts: 2, isPublished: true, questions });
    const start = await api('post', `/api/v1/assessments/quizzes/${q2.body.data.quiz._id}/attempts`, student);
    const Attempt = mongoose.model('QuizAttempt');
    await Attempt.updateOne({ _id: start.body.data.attempt._id }, { $set: { deadline: new Date(Date.now() - 5 * 60e3) } });
    const late = await api('post', `/api/v1/assessments/quizzes/attempts/${start.body.data.attempt._id}/submit`, student, { answers: [] });
    expect(late.status).toBe(403);
    expect(late.body.code).toBe('TIME_LIMIT_EXCEEDED');
    expect((await Attempt.findById(start.body.data.attempt._id)).status).toBe('EXPIRED');
  });

  it('#37 faculty see every attempt; students only their own', async () => {
    const f = await api('get', `/api/v1/assessments/quizzes/${quizId}/attempts`, faculty);
    expect(f.body.data).toHaveLength(1);
    expect((await api('get', `/api/v1/assessments/quizzes/${quizId}/attempts`, outsider)).body.data).toHaveLength(0);
    expect((await api('get', `/api/v1/assessments/quizzes/${quizId}/attempts`, otherFaculty)).status).toBe(403);
  });

  it('rejects a quiz whose correctIndex is out of range', async () => {
    const bad = await api('post', '/api/v1/assessments/quizzes', faculty, { sectionId, title: 'Bad', questions: [{ text: '?', options: ['a', 'b'], correctIndex: 5 }] });
    expect([400, 422]).toContain(bad.status);
  });
});
