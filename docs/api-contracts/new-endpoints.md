# New LMS endpoints

This document lists the endpoints added to complete the admin, faculty and student portals: the 50 planned ones in groups A–G, then the extras the portals needed in group H.

All paths are **gateway paths** (`http://localhost:8000`). The gateway verifies the JWT and forwards the request to a service. It renames some prefixes on the way:

| Gateway prefix | Service prefix |
|---|---|
| `/api/v1/grades` | `/api/v1/grading` |
| `/api/v1/attendance` | `/api/v1/timetable/attendance` |
| `/api/v1/forums` | `/api/v1/forum` |
| `/api/v1/examinations` | `/api/v1/exams` |

**Conventions** (shared by every endpoint below):

- **Auth.** Send `Authorization: Bearer <accessToken>`. Services trust the `x-user-*` headers the gateway adds, and reject any request without the gateway's `x-internal-secret` with `401 INVALID_INTERNAL_SECRET`.
- **Envelope.** Success responses are `{ "success": true, "data": …, "pagination"?: { page, limit, total, pages } }`. Errors are `{ "success": false, "code": "SOME_CODE", "message": "…" }`.
- **Status codes:**
  - **422:** zod validation failure, with field errors.
  - **400:** a malformed id.
  - **403:** a role or ownership failure.
  - **404:** the resource is missing, or it is hidden from the caller (for example another user's notification, or an unpublished lesson for a student).
  - **409:** a state conflict.
- **"self".** A user may read their own record. Staff roles (ADMIN, SUPER_ADMIN, STAFF, FACULTY) may read anyone's.

---

## A. Dashboard and summary endpoints (13)

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 1 | `GET /api/v1/enrollments/student/:studentId` | self, staff | `?semesterId=&status=`. Returns `{ enrollments }` with `sectionId` → course and semester populated. |
| 2 | `GET /api/v1/academics/sections/mine` | FACULTY | Sections where `facultyId = me` in the ACTIVE semester. `?semesterId=` picks one semester; `?all=true` returns every semester. |
| 3 | `GET /api/v1/grades/student/:studentId/gpa` | self, staff | `{ gpa: { cgpa, totalCredits, semesters: [{ semesterId, gpa, credits }] } }`, computed from **published** grades. |
| 4 | `GET /api/v1/attendance/student/:studentId/summary` | self, staff | `{ summary: { overallPercentage, threshold, sections: [{ sectionId, present, late, absent, excused, totalSessions, percentage, isLow }] } }`. LATE counts as attended; EXCUSED sessions are left out of the total. |
| 5 | `GET /api/v1/timetable/faculty/:facultyId` | FACULTY (self), ADMIN, STAFF | `{ schedules }` with `timeSlotId` and `classroomId` populated, Monday first. Includes schedules on my sections even when the schedule itself has no `facultyId`. |
| 6 | `GET /api/v1/bff/student/timetable` | STUDENT | BFF: confirmed enrollments → `schedules/section/:id` for each, merged into one weekly view. |
| 7 | `GET /api/v1/finance/invoices/student/:studentId` | self, ADMIN, STAFF | Outstanding invoices plus `totalDue`. |
| 8 | `GET /api/v1/notifications/unread-count` | any | `{ count }` |
| 9 | `PATCH /api/v1/notifications/:id/read` | owner | Sets `readAt`. Another user's id returns 404. |
| 10 | `POST /api/v1/notifications/read-all` | any | `{ updated }` |
| 11 | `GET /api/v1/admissions/stats/summary` | ADMIN, STAFF | Application counts by status for the current cycle. |
| 12 | `GET /api/v1/reports/kpis/summary` | ADMIN | Latest academic and financial KPI snapshot. |
| 13 | `GET /api/v1/assessments/pending-grading` | FACULTY, ADMIN | Paginated `SUBMITTED` submissions on my assignments. |

## B. Content: modules, lessons, progress, announcements (13)

Write access (marked "authors") is FACULTY, ADMIN and SUPER_ADMIN. Faculty may only change content for courses they teach.

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 14 | `GET /api/v1/content/modules/:id` | any | `{ module }` with ordered `lessons`. Students see published lessons only. |
| 15 | `PATCH /api/v1/content/modules/:id` | authors | `title`, `description`, `order` |
| 16 | `DELETE /api/v1/content/modules/:id` | authors | Soft delete (`isActive: false`). |
| 17 | `GET /api/v1/content/lessons/:id` | any | Students get 404 for an unpublished lesson. |
| 18 | `PATCH /api/v1/content/lessons/:id` | authors | `title`, `content`, `contentType`, `fileUrl`, `order`, … |
| 19 | `DELETE /api/v1/content/lessons/:id` | authors | |
| 20 | `POST /api/v1/content/lessons/:id/publish` | authors | Body `{ isPublished? }`; with no body it toggles. Emits `content.lesson_published`. |
| 21 | `POST /api/v1/content/lessons/:id/complete` | STUDENT | Idempotent upsert. |
| 22 | `GET /api/v1/content/courses/:courseId/progress` | STUDENT | `{ progress: { totalLessons, completedLessons, percent, completedLessonIds } }` |
| 23 | `GET /api/v1/content/courses/:courseId/progress/students` | authors | Completion % for each student in the class. |
| 24 | `POST /api/v1/content/announcements` | authors | See the example below. Emits `content.announcement_created`. |
| 25 | `GET /api/v1/content/sections/:sectionId/announcements` | any | Paginated, pinned first. |
| 26 | `DELETE /api/v1/content/announcements/:id` | author, ADMIN | |

```http
POST /api/v1/content/announcements
{ "sectionId": "665f…", "title": "Lab moved", "body": "Thursday's lab is in **B2**.", "isPinned": true }

201 { "success": true, "data": { "announcement": { "_id": "…", "sectionId": "665f…", "authorId": "…", "isPinned": true, … } } }
```

## C. Assessments: assignment CRUD and quizzes (11)

"Teachers" means FACULTY, ADMIN and SUPER_ADMIN. Faculty may only change their own assignments and quizzes, or those on their sections.

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 27 | `GET /api/v1/assessments/:id` | any | `{ assignment }` |
| 28 | `PATCH /api/v1/assessments/:id` | owner, ADMIN | Lowering `maxMarks` below a mark already awarded returns 400 `MAX_MARKS_TOO_LOW`. |
| 29 | `DELETE /api/v1/assessments/:id` | owner, ADMIN | 409 `HAS_SUBMISSIONS` if anyone has submitted. |
| 30 | `GET /api/v1/assessments/:id/my-submission` | STUDENT | 404 if not submitted yet. |
| 31 | `GET /api/v1/assessments/submissions/me` | STUDENT | Paginated. |
| 32 | `POST /api/v1/assessments/quizzes` | teachers | See the example below. |
| 33 | `GET /api/v1/assessments/quizzes?sectionId=` | any | Students see published quizzes only. |
| 34 | `GET /api/v1/assessments/quizzes/:id` | any | `correctIndex` is **removed** for students. |
| 35 | `POST /api/v1/assessments/quizzes/:id/attempts` | STUDENT, enrolled | Checks the open/close window and `maxAttempts`, and resumes an attempt that is still in progress. |
| 36 | `POST /api/v1/assessments/quizzes/attempts/:attemptId/submit` | STUDENT, owner | Graded on the server. After the time limit plus 30 s grace: 403 `TIME_LIMIT_EXCEEDED`, and the attempt is marked EXPIRED with score 0. A second submit returns 409 `ATTEMPT_CLOSED`. Emits `assessment.quiz_submitted`. |
| 37 | `GET /api/v1/assessments/quizzes/:id/attempts` | teachers (all), STUDENT (own) | `?studentId=` for teachers. |

```http
POST /api/v1/assessments/quizzes
{ "sectionId": "665f…", "title": "Week 1 check", "timeLimitMin": 10, "maxAttempts": 2,
  "closesAt": "2026-12-31T23:59:00Z",
  "questions": [{ "text": "2 + 2 = ?", "type": "MCQ", "options": ["3", "4"], "correctIndex": 1, "marks": 1 }] }

POST /api/v1/assessments/quizzes/attempts/:attemptId/submit
{ "answers": [{ "questionId": "…", "selectedIndex": 1 }] }
200 { "success": true, "data": { "attempt": { "status": "SUBMITTED", "score": 1, "totalMarks": 1, "answers": [{ "isCorrect": true, "marksAwarded": 1, … }] } } }
```

## D. Grading: section gradebook (3)

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 38 | `GET /api/v1/grades/sections/:sectionId` | FACULTY (own section), ADMIN | `{ grades }` |
| 39 | `POST /api/v1/grades/bulk` | FACULTY (own section), ADMIN | See the example below. Letter grade and points are computed on the server. Published grades are skipped and reported in `errors`. If nothing was saved the response is 409. |
| 40 | `PATCH /api/v1/grades/grades/:id` | FACULTY, ADMIN | Body `{ marks }`. Unpublished grades only; a published grade returns 409. |

```http
POST /api/v1/grades/bulk
{ "sectionId": "665f…", "semesterId": "…", "courseId": "…", "grades": [{ "studentId": "…", "marks": 78 }] }
200 { "success": true, "data": { "saved": [ … ], "errors": [] } }
```

## E. Academic administration (5)

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 41 | `GET /api/v1/academics/sections/:sectionId` | any | `{ section }` with `courseId` and `semesterId` populated. |
| 42 | `PATCH /api/v1/academics/semesters/:id` | ADMIN | `name`, `startDate`, `endDate`, `status`, `enrollmentOpenDate`, `enrollmentCloseDate` |
| 43 | `PATCH /api/v1/academics/programs/:id` | ADMIN | `name`, `degreeType`, `durationYears`, `totalCredits`, `description`, `isActive` |
| 44 | `GET /api/v1/academics/registration-windows` | any | `?semesterId=&activeOnly=true` |
| 45 | `POST /api/v1/academics/registration-windows` | ADMIN | `{ semesterId, openDate, closeDate, type? }`. Once a semester has any window, `POST /enrollments` is allowed only while a window is open; otherwise it returns 403 `REGISTRATION_CLOSED`. |

## F. User service (2)

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 46 | `PATCH /api/v1/users/profile/me` | any | Strict whitelist. Students, admins and staff may change `phone` and `photo`. Faculty may also change `bio`, `office` and `officeHours`. Any other field returns 422. |
| 47 | `GET /api/v1/users/:id/login-history` | ADMIN | Paginated login attempts (successes and failures). |

## G. Forum moderation (3)

| # | Method & path | Roles | Notes |
|---|---|---|---|
| 48 | `PATCH /api/v1/forums/posts/:id` | author | `title`, `content`, `category` |
| 49 | `DELETE /api/v1/forums/posts/:id` | author, FACULTY, ADMIN | Deletes the post's comments too. |
| 50 | `POST /api/v1/forums/posts/:id/pin` | FACULTY, ADMIN | Toggles `isPinned`. Pinned posts sort first. |

Posts now carry an optional `courseId`. `GET /api/v1/forums/posts?courseId=<id>` lists one course's posts, and `?courseId=none` lists campus-wide posts only.

---

## H. Additional endpoints and changes the portals needed

| Method & path | Roles | Why |
|---|---|---|
| `POST /api/v1/users` | ADMIN (creating an ADMIN requires SUPER_ADMIN) | Admins create faculty, staff and admin accounts. Public `POST /auth/register` now accepts STUDENT only. |
| `GET /api/v1/users?search=` | ADMIN | Case-insensitive email search on the user list. |
| `GET /api/v1/users/students?userIds=a,b,c` | ADMIN, FACULTY, STAFF | Resolves roster names in one call: valid ObjectIds only, at most 100. |
| `DELETE /api/v1/roles/:id/permissions/:permissionId` | ADMIN | Removes a permission from a role. (`/api/v1/roles` is now routed by the gateway.) |
| `POST /api/v1/academics/registration-windows/:id/close` | ADMIN | Closes a window early. |
| `GET /api/v1/academics/sections?courseId=&semesterId=` | any | The `courseId` filter was ignored before; it now works, and malformed ids return 400. |
| `PATCH /api/v1/assessments/quizzes/:id` | teachers | Edit a quiz. Once attempts exist, only `isPublished`/`closesAt` may change; anything else returns 409 `QUIZ_HAS_ATTEMPTS`. |
| `GET /api/v1/admissions/applications/mine` | any signed-in user | Applications filed under my user id or email. |
| `GET /api/v1/examinations/tickets/student/:studentId` | self, ADMIN | A student's hall tickets. |

**Security fixes from the same work** (checked by the service test suites):

- BFF role names are now upper-case.
- Services require `x-internal-secret`.
- A SUPER_ADMIN is created on first start from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`.
- `POST /users/students` is admin-only.
- Reusing a rotated refresh token returns 401 and revokes the whole token family. Before, it returned 500.
