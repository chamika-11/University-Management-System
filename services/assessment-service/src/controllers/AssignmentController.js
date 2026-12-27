'use strict';

const assignments = require('../services/AssignmentService');
const quizzes = require('../services/QuizService');
const asyncHandler = require('../utils/asyncHandler');

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const page = (res, result) => res.status(200).json({ success: true, data: result.data, pagination: result.pagination });

class AssignmentController {
  // Assignments
  create  = asyncHandler(async (req, res) => ok(res, { assignment: await assignments.createAssignment(req.body, req.user) }, 201));
  list    = asyncHandler(async (req, res) => page(res, await assignments.listAssignments(req.query, req.user)));
  getOne  = asyncHandler(async (req, res) => ok(res, { assignment: await assignments.getAssignment(req.params.id) }));
  update  = asyncHandler(async (req, res) => ok(res, { assignment: await assignments.updateAssignment(req.params.id, req.body, req.user) }));
  remove  = asyncHandler(async (req, res) => { await assignments.deleteAssignment(req.params.id, req.user); ok(res, { message: 'Assignment deleted' }); });

  // Submissions
  submit          = asyncHandler(async (req, res) => ok(res, { submission: await assignments.submitAssignment({ assignmentId: req.params.id, fileUrl: req.body.fileUrl }, req.user) }, 201));
  getSubmissions  = asyncHandler(async (req, res) => page(res, await assignments.getSubmissions(req.params.id, req.query, req.user)));
  grade           = asyncHandler(async (req, res) => ok(res, { submission: await assignments.gradeSubmission({ submissionId: req.params.submissionId, ...req.body }, req.user) }));
  mySubmission    = asyncHandler(async (req, res) => ok(res, { submission: await assignments.getMySubmission(req.params.id, req.user) }));
  mySubmissions   = asyncHandler(async (req, res) => page(res, await assignments.getMySubmissions(req.user, req.query)));
  pendingGrading  = asyncHandler(async (req, res) => page(res, await assignments.getPendingGrading(req.user, req.query)));

  // Quizzes
  createQuiz    = asyncHandler(async (req, res) => ok(res, { quiz: await quizzes.createQuiz(req.body, req.user) }, 201));
  listQuizzes   = asyncHandler(async (req, res) => page(res, await quizzes.listQuizzes(req.query, req.user)));
  getQuiz       = asyncHandler(async (req, res) => ok(res, { quiz: await quizzes.getQuiz(req.params.id, req.user) }));
  updateQuiz    = asyncHandler(async (req, res) => ok(res, { quiz: await quizzes.updateQuiz(req.params.id, req.body, req.user) }));
  startAttempt  = asyncHandler(async (req, res) => {
    const result = await quizzes.startAttempt(req.params.id, req.user);
    ok(res, result, result.resumed ? 200 : 201);
  });
  submitAttempt = asyncHandler(async (req, res) => ok(res, { attempt: await quizzes.submitAttempt(req.params.attemptId, req.body.answers, req.user) }));
  listAttempts  = asyncHandler(async (req, res) => page(res, await quizzes.listAttempts(req.params.id, req.query, req.user)));
}

module.exports = new AssignmentController();
