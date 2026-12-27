#!/usr/bin/env node
/**
 * ULMS demo data seed. Runs against the API gateway, so every record passes
 * through the same validation and business rules as the portals.
 *
 *   npm run seed
 *
 * Environment (all optional):
 *   GATEWAY_URL           default http://localhost:8000
 *   SEED_ADMIN_EMAIL      default admin@ulms.edu       (the bootstrap SUPER_ADMIN)
 *   SEED_ADMIN_PASSWORD   default Admin@12345
 *
 * Idempotent: every record is looked up by a natural key (code, email, title)
 * before it is created, so running it again changes nothing.
 *
 * Creates: 1 college, 1 department, 1 program, 3 courses, an academic year with an
 * active semester and an open registration window, 3 sections (one per course),
 * 2 faculty and 5 students, enrollments, weekly schedules, modules and lessons,
 * one assignment, one published quiz, an announcement and an admissions cycle.
 */
'use strict';

const BASE = (process.env.GATEWAY_URL || 'http://localhost:8000').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@ulms.edu';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';

const FACULTY_PASSWORD = 'Faculty@12345';
const STUDENT_PASSWORD = 'Student@12345';

const FACULTY = [
  { email: 'faculty1@ulms.edu', firstName: 'Grace', lastName: 'Hopper' },
  { email: 'faculty2@ulms.edu', firstName: 'Alan', lastName: 'Turing' },
];
const STUDENTS = [
  { email: 'student1@ulms.edu', firstName: 'Ada', lastName: 'Lovelace' },
  { email: 'student2@ulms.edu', firstName: 'Linus', lastName: 'Torvalds' },
  { email: 'student3@ulms.edu', firstName: 'Margaret', lastName: 'Hamilton' },
  { email: 'student4@ulms.edu', firstName: 'Dennis', lastName: 'Ritchie' },
  { email: 'student5@ulms.edu', firstName: 'Barbara', lastName: 'Liskov' },
];
const COURSES = [
  { code: 'CS101', title: 'Introduction to Programming', credits: 3, description: 'Variables, control flow, functions and problem solving in JavaScript.', faculty: 0 },
  { code: 'CS201', title: 'Data Structures', credits: 4, description: 'Lists, trees, hash tables, graphs and their complexity.', faculty: 0 },
  { code: 'MA101', title: 'Discrete Mathematics', credits: 3, description: 'Logic, sets, relations, combinatorics and proofs.', faculty: 1 },
];

// ── tiny HTTP + logging helpers ─────────────────────────────────────────────
let created = 0;
let existing = 0;

async function call(method, path, { token, body, query } = {}) {
  const url = new URL(BASE + path);
  Object.entries(query || {}).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw new Error(`Cannot reach the gateway at ${BASE} (${err.cause?.code || err.message}). Is the stack running?`);
  }
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, ok: res.ok, body: json };
}

/** Calls and throws a readable error unless the status is 2xx. */
async function must(method, path, opts, what) {
  const r = await call(method, path, opts);
  if (!r.ok) {
    const detail = r.body?.errors ? JSON.stringify(r.body.errors) : r.body?.message || '';
    throw new Error(`${what || `${method} ${path}`} failed: HTTP ${r.status} ${r.body?.code || ''} ${detail}`);
  }
  return r.body;
}

/** Arrays come back either as data[] or as data.<key>[]. */
const arr = (body, key) => (Array.isArray(body?.data) ? body.data : body?.data?.[key] || []);
const idOf = (x) => String(x?._id ?? x?.id ?? x);

function note(kind, label, wasCreated) {
  if (wasCreated) created++; else existing++;
  console.log(`  ${wasCreated ? '+ created ' : '= exists  '} ${kind.padEnd(13)} ${label}`);
}

/** Finds a record in `list` with `match`, or creates it. */
async function ensure(kind, label, find, create) {
  const found = await find();
  if (found) { note(kind, label, false); return found; }
  const made = await create();
  note(kind, label, true);
  return made;
}

async function login(email, password) {
  const r = await call('POST', '/api/v1/auth/login', { body: { email, password } });
  return r.ok ? r.body.data : null;
}

async function ensureUser(adminToken, person, profileType, password) {
  let session = await login(person.email, password);
  if (session) { note('user', `${person.email} (${profileType})`, false); return session; }
  await must('POST', '/api/v1/users', { token: adminToken, body: { ...person, password, profileType } }, `create user ${person.email}`);
  session = await login(person.email, password);
  if (!session) throw new Error(`created ${person.email} but cannot log in with the seed password`);
  note('user', `${person.email} (${profileType})`, true);
  return session;
}

const day = 864e5;
const iso = (ms) => new Date(ms).toISOString();
const dateOnly = (ms) => iso(ms).slice(0, 10);

// ── main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`Seeding ULMS through ${BASE}\n`);

  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!admin) throw new Error(`Cannot log in as ${ADMIN_EMAIL}. Set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD to the bootstrap admin.`);
  const A = { token: admin.accessToken };

  console.log('People');
  const faculty = [];
  for (const f of FACULTY) faculty.push(await ensureUser(A.token, f, 'FACULTY', FACULTY_PASSWORD));
  const students = [];
  for (const s of STUDENTS) students.push(await ensureUser(A.token, s, 'STUDENT', STUDENT_PASSWORD));

  console.log('\nCatalog');
  const college = await ensure('college', 'COE', async () => arr(await must('GET', '/api/v1/academics/colleges', A), 'colleges').find((c) => c.code === 'COE'),
    async () => (await must('POST', '/api/v1/academics/colleges', { ...A, body: { name: 'College of Engineering', code: 'COE' } })).data.college);

  const dept = await ensure('department', 'CSE', async () => arr(await must('GET', '/api/v1/academics/departments', A), 'departments').find((d) => d.code === 'CSE'),
    async () => (await must('POST', '/api/v1/academics/departments', { ...A, body: { name: 'Computer Science & Engineering', code: 'CSE', collegeId: idOf(college) } })).data.department);

  const program = await ensure('program', 'BSC-CS', async () => arr(await must('GET', '/api/v1/academics/programs', A), 'programs').find((p) => p.code === 'BSC-CS'),
    async () => (await must('POST', '/api/v1/academics/programs', { ...A, body: { name: 'BSc Computer Science', code: 'BSC-CS', departmentId: idOf(dept), degreeType: 'BACHELOR', durationYears: 4, totalCredits: 120 } })).data.program);

  const allCourses = arr(await must('GET', '/api/v1/academics/courses', { ...A, query: { limit: 100 } }), 'courses');
  const courses = [];
  for (const c of COURSES) {
    courses.push(await ensure('course', c.code, async () => allCourses.find((x) => x.code === c.code),
      async () => (await must('POST', '/api/v1/academics/courses', { ...A, body: { code: c.code, title: c.title, description: c.description, departmentId: idOf(dept), credits: c.credits } })).data.course));
  }

  console.log('\nTerm');
  const now = Date.now();
  const yearLabel = 'Seed AY';
  const year = await ensure('academic year', yearLabel, async () => arr(await must('GET', '/api/v1/academics/academic-years', A), 'academicYears').find((y) => y.year === yearLabel),
    async () => (await must('POST', '/api/v1/academics/academic-years', { ...A, body: { year: yearLabel, startDate: dateOnly(now - 60 * day), endDate: dateOnly(now + 300 * day) } })).data.academicYear);

  const semName = 'Seed Semester';
  const semesters = arr(await must('GET', '/api/v1/academics/semesters', A), 'semesters');
  let semester = await ensure('semester', semName, async () => semesters.find((s) => s.name === semName && idOf(s.academicYearId) === idOf(year)),
    async () => (await must('POST', '/api/v1/academics/semesters', { ...A, body: { academicYearId: idOf(year), name: semName, number: 1, startDate: dateOnly(now - 30 * day), endDate: dateOnly(now + 120 * day) } })).data.semester);
  const semId = idOf(semester);

  // Only one semester may be ACTIVE. Never deactivate someone else's semester.
  const otherActive = semesters.find((s) => s.status === 'ACTIVE' && idOf(s) !== semId);
  if (semester.status !== 'ACTIVE') {
    if (otherActive) {
      console.log(`  ! not activating "${semName}": "${otherActive.name}" is already ACTIVE (faculty "my sections" default to the active semester)`);
    } else {
      semester = (await must('PATCH', `/api/v1/academics/semesters/${semId}`, { ...A, body: { status: 'ACTIVE' } })).data.semester;
      console.log('  ~ activated   semester      ' + semName);
    }
  }

  await ensure('reg. window', 'open for 60 days', async () => arr(await must('GET', '/api/v1/academics/registration-windows', { ...A, query: { semesterId: semId, activeOnly: 'true' } }), 'windows')[0],
    async () => (await must('POST', '/api/v1/academics/registration-windows', { ...A, body: { semesterId: semId, openDate: iso(now - day), closeDate: iso(now + 60 * day) } })).data.window);

  console.log('\nSections & timetable');
  const existingSections = arr(await must('GET', `/api/v1/academics/semesters/${semId}/sections`, A), 'sections');
  const sections = [];
  for (let i = 0; i < COURSES.length; i++) {
    const course = courses[i];
    const fac = faculty[COURSES[i].faculty];
    sections.push(await ensure('section', `${COURSES[i].code}-A`, async () => existingSections.find((s) => s.sectionCode === 'A' && idOf(s.courseId) === idOf(course)),
      async () => (await must('POST', '/api/v1/academics/sections', { ...A, body: { courseId: idOf(course), semesterId: semId, facultyId: fac.user.id, capacity: 40, sectionCode: 'A' } })).data.section));
  }

  const SLOTS = [
    { dayOfWeek: 1, startTime: '09:00', endTime: '10:30', durationMin: 90 },
    { dayOfWeek: 3, startTime: '11:00', endTime: '12:30', durationMin: 90 },
    { dayOfWeek: 5, startTime: '14:00', endTime: '15:30', durationMin: 90 },
  ];
  const slotList = arr(await must('GET', '/api/v1/timetable/timeslots', A), 'timeSlots');
  const slots = [];
  for (const s of SLOTS) {
    slots.push(await ensure('time slot', `day ${s.dayOfWeek} ${s.startTime}`, async () => slotList.find((x) => x.dayOfWeek === s.dayOfWeek && x.startTime === s.startTime),
      async () => (await must('POST', '/api/v1/timetable/timeslots', { ...A, body: s })).data.timeSlot));
  }
  const rooms = arr(await must('GET', '/api/v1/timetable/classrooms', A), 'classrooms');
  const room = await ensure('classroom', 'LH-101', async () => rooms.find((r) => r.code === 'LH-101'),
    async () => (await must('POST', '/api/v1/timetable/classrooms', { ...A, body: { name: 'Lecture Hall 101', code: 'LH-101', capacity: 60 } })).data.classroom);

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    await ensure('schedule', `${COURSES[i].code}-A`, async () => arr(await must('GET', `/api/v1/timetable/schedules/section/${idOf(sec)}`, A), 'schedules')[0],
      async () => (await must('POST', '/api/v1/timetable/schedules', {
        ...A,
        body: {
          sectionId: idOf(sec), semesterId: semId, courseId: idOf(courses[i]), facultyId: faculty[COURSES[i].faculty].user.id,
          classroomId: idOf(room), timeSlotId: idOf(slots[i]), effectiveFrom: dateOnly(now - 30 * day), effectiveTo: dateOnly(now + 120 * day),
        },
      })).data.schedule);
  }

  console.log('\nEnrollments');
  // Every student takes CS101 and MA101; the first three also take CS201.
  for (let s = 0; s < students.length; s++) {
    const S = { token: students[s].accessToken };
    const mine = arr(await must('GET', '/api/v1/enrollments', { ...S, query: { semesterId: semId } }), 'enrollments');
    const targets = s < 3 ? [0, 1, 2] : [0, 2];
    for (const i of targets) {
      const secId = idOf(sections[i]);
      await ensure('enrollment', `${STUDENTS[s].email} → ${COURSES[i].code}`,
        async () => mine.find((e) => idOf(e.sectionId) === secId && e.status !== 'DROPPED'),
        async () => (await must('POST', '/api/v1/enrollments', { ...S, body: { sectionId: secId, semesterId: semId } }, `enroll ${STUDENTS[s].email} in ${COURSES[i].code}`)).data);
    }
  }

  console.log('\nCourse content (CS101)');
  const F = { token: faculty[0].accessToken };
  const cs101 = courses[0];
  const cs101Section = sections[0];
  const modules = arr(await must('GET', '/api/v1/content/modules', { ...F, query: { courseId: idOf(cs101), limit: 100 } }), 'modules');
  const MODULES = [
    {
      title: 'Week 1: Getting started', order: 1,
      lessons: [
        { title: 'Welcome & course overview', content: '# Welcome to CS101\n\nIn this course you will learn to **think like a programmer**.\n\n- Weekly lessons\n- Assignments every two weeks\n- A short quiz each module', order: 1, durationMin: 10 },
        { title: 'Setting up your environment', content: '## Install Node.js\n\nDownload the LTS release from nodejs.org, then run:\n\n```\nnode --version\n```', order: 2, durationMin: 20 },
      ],
    },
    {
      title: 'Week 2: Values and variables', order: 2,
      lessons: [
        { title: 'Numbers, strings and booleans', content: 'Every value in JavaScript has a **type**. Use `typeof` to check it.', order: 1, durationMin: 25 },
        { title: 'Declaring variables', content: 'Prefer `const`; use `let` when the value must change. Avoid `var`.', order: 2, durationMin: 25 },
      ],
    },
  ];
  for (const m of MODULES) {
    const mod = await ensure('module', m.title, async () => modules.find((x) => x.title === m.title),
      async () => (await must('POST', '/api/v1/content/modules', { ...F, body: { courseId: idOf(cs101), title: m.title, order: m.order } })).data.module);
    const detail = (await must('GET', `/api/v1/content/modules/${idOf(mod)}`, F)).data.module;
    for (const l of m.lessons) {
      await ensure('lesson', l.title, async () => (detail.lessons || []).find((x) => x.title === l.title),
        async () => (await must('POST', '/api/v1/content/lessons', { ...F, body: { moduleId: idOf(mod), ...l, isPublished: true } })).data.lesson);
    }
  }

  const anns = arr(await must('GET', `/api/v1/content/sections/${idOf(cs101Section)}/announcements`, F), 'announcements');
  await ensure('announcement', 'Welcome to CS101', async () => anns.find((a) => a.title === 'Welcome to CS101'),
    async () => (await must('POST', '/api/v1/content/announcements', { ...F, body: { sectionId: idOf(cs101Section), courseId: idOf(cs101), title: 'Welcome to CS101', body: 'Hi everyone! Week 1 lessons are live. Our first assignment is due in two weeks.', isPinned: true } })).data.announcement);

  console.log('\nAssessments (CS101)');
  const asgs = arr(await must('GET', '/api/v1/assessments', { ...F, query: { sectionId: idOf(cs101Section) } }), 'assignments');
  await ensure('assignment', 'Assignment 1: FizzBuzz', async () => asgs.find((a) => a.title === 'Assignment 1: FizzBuzz'),
    async () => (await must('POST', '/api/v1/assessments', { ...F, body: { title: 'Assignment 1: FizzBuzz', description: 'Write a program that prints 1–100, replacing multiples of 3 with "Fizz", of 5 with "Buzz", and of both with "FizzBuzz". Submit a PDF or zip of your code.', sectionId: idOf(cs101Section), dueDate: iso(now + 14 * day), maxMarks: 20 } })).data.assignment);

  const quizzes = arr(await must('GET', '/api/v1/assessments/quizzes', { ...F, query: { sectionId: idOf(cs101Section) } }), 'quizzes');
  await ensure('quiz', 'Quiz 1: JavaScript basics', async () => quizzes.find((q) => q.title === 'Quiz 1: JavaScript basics'),
    async () => {
      const quiz = (await must('POST', '/api/v1/assessments/quizzes', {
        ...F,
        body: {
          sectionId: idOf(cs101Section), title: 'Quiz 1: JavaScript basics', timeLimitMin: 15, maxAttempts: 2,
          opensAt: iso(now - day), closesAt: iso(now + 30 * day),
          questions: [
            { text: 'Which keyword declares a variable that cannot be reassigned?', options: ['var', 'let', 'const'], correctIndex: 2, marks: 2 },
            { text: 'What does `typeof "42"` return?', options: ['number', 'string', 'object'], correctIndex: 1, marks: 2 },
            { text: 'JavaScript arrays are zero-indexed.', type: 'TRUE_FALSE', options: ['True', 'False'], correctIndex: 0, marks: 1 },
          ],
        },
      })).data.quiz;
      return (await must('PATCH', `/api/v1/assessments/quizzes/${idOf(quiz)}`, { ...F, body: { isPublished: true } })).data.quiz;
    });

  console.log('\nAdmissions');
  const cycle = await call('POST', '/api/v1/admissions/cycles', { ...A, body: { name: 'Seed Intake', code: 'SEED-INTAKE', startDate: dateOnly(now - 30 * day), endDate: dateOnly(now + 180 * day), isActive: true } });
  if (cycle.ok) note('adm. cycle', 'SEED-INTAKE', true);
  else if (cycle.status === 409) note('adm. cycle', 'SEED-INTAKE', false);
  else throw new Error(`create admissions cycle failed: HTTP ${cycle.status} ${cycle.body?.message || ''}`);

  console.log(`\nDone: ${created} created, ${existing} already present.\n`);
  console.log('Sign in with:');
  console.log(`  admin    ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}   → admin portal   http://localhost:3000`);
  console.log(`  faculty  ${FACULTY[0].email} / ${FACULTY_PASSWORD}  → faculty portal http://localhost:3001`);
  console.log(`  student  ${STUDENTS[0].email} / ${STUDENT_PASSWORD}  → student portal http://localhost:3002`);
}

main().catch((err) => {
  console.error(`\nSeed failed: ${err.message}`);
  process.exit(1);
});
