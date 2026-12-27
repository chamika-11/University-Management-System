'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/AssignmentController');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const v = require('../validators/assessment.validator');

const TEACHERS = ['FACULTY', 'ADMIN', 'SUPER_ADMIN'];

router.use(authenticate);

// Literal paths first: they must not be captured by /:id below.
router.get('/pending-grading', requireRole(...TEACHERS), validate(v.pageSchema), c.pendingGrading);
router.get('/submissions/me',  requireRole('STUDENT'), validate(v.pageSchema), c.mySubmissions);
router.post('/submissions/:submissionId/grade', requireRole(...TEACHERS), validate(v.gradeSchema), c.grade);

// Quizzes
router.post('/quizzes',                            requireRole(...TEACHERS), validate(v.createQuizSchema), c.createQuiz);
router.get('/quizzes',                             validate(v.listSchema), c.listQuizzes);
router.post('/quizzes/attempts/:attemptId/submit', requireRole('STUDENT'), validate(v.submitAttemptSchema), c.submitAttempt);
router.get('/quizzes/:id',                         validate(v.idSchema), c.getQuiz);
router.patch('/quizzes/:id',                       requireRole(...TEACHERS), validate(v.updateQuizSchema), c.updateQuiz);
router.post('/quizzes/:id/attempts',               requireRole('STUDENT'), validate(v.idSchema), c.startAttempt);
router.get('/quizzes/:id/attempts',                validate(v.attemptsSchema), c.listAttempts);

// Assignments
router.post('/',                 requireRole(...TEACHERS), validate(v.createAssignmentSchema), c.create);
router.get('/',                  validate(v.listSchema), c.list);
router.get('/:id',               validate(v.idSchema), c.getOne);
router.patch('/:id',             requireRole(...TEACHERS), validate(v.updateAssignmentSchema), c.update);
router.delete('/:id',            requireRole(...TEACHERS), validate(v.idSchema), c.remove);
router.post('/:id/submit',       requireRole('STUDENT'), validate(v.submitSchema), c.submit);
router.get('/:id/my-submission', requireRole('STUDENT'), validate(v.idSchema), c.mySubmission);
router.get('/:id/submissions',   requireRole(...TEACHERS), validate(v.submissionsSchema), c.getSubmissions);

module.exports = router;
