'use strict';

const Assignment = require('../models/Assignment.model');
const Submission = require('../models/Submission.model');
const Quiz = require('../models/Quiz.model');
const QuizAttempt = require('../models/QuizAttempt.model');
const paginate = require('../utils/paginate');

class AssessmentRepository {
  // Assignments
  async createAssignment(data) { return Assignment.create(data); }
  async findAssignmentById(id) { return Assignment.findById(id); }
  async findAssignments(filter, options = {}) { return paginate(Assignment, filter, { sort: { dueDate: 1 }, ...options }); }
  async updateAssignment(id, data) { return Assignment.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }); }
  async deleteAssignment(id) { return Assignment.findByIdAndDelete(id); }
  async findAssignmentIdsByCreator(createdBy) { return (await Assignment.find({ createdBy }).select('_id')).map((a) => a._id); }

  // Submissions
  async createSubmission(data) { return Submission.create(data); }
  async findSubmissionById(id) { return Submission.findById(id).populate('assignmentId'); }
  async findSubmissionByStudent(assignmentId, studentId) { return Submission.findOne({ assignmentId, studentId }); }
  async findSubmissionsByAssignment(assignmentId, options = {}) { return paginate(Submission, { assignmentId }, options); }
  async findSubmissions(filter, options = {}) {
    return paginate(Submission, filter, { populate: { path: 'assignmentId', select: 'title sectionId dueDate maxMarks' }, ...options });
  }
  async countSubmissions(assignmentId) { return Submission.countDocuments({ assignmentId }); }
  async maxAwardedMarks(assignmentId) {
    const top = await Submission.findOne({ assignmentId, marksObtained: { $ne: null } }).sort({ marksObtained: -1 });
    return top ? top.marksObtained : null;
  }

  // Quizzes
  async createQuiz(data) { return Quiz.create(data); }
  async findQuizById(id) { return Quiz.findById(id); }
  async findQuizzes(filter, options = {}) { return paginate(Quiz, filter, { sort: { createdAt: -1 }, ...options }); }
  async updateQuiz(id, data) { return Quiz.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }); }

  // Quiz attempts
  async createAttempt(data) { return QuizAttempt.create(data); }
  async findAttemptById(id) { return QuizAttempt.findById(id); }
  async findInProgressAttempt(quizId, studentId) { return QuizAttempt.findOne({ quizId, studentId, status: 'IN_PROGRESS' }); }
  async countAttempts(quizId, studentId) { return QuizAttempt.countDocuments({ quizId, studentId }); }
  async countAllAttempts(quizId) { return QuizAttempt.countDocuments({ quizId }); }
  async findAttempts(filter, options = {}) { return paginate(QuizAttempt, filter, { sort: { createdAt: -1 }, ...options }); }
}

module.exports = new AssessmentRepository();
