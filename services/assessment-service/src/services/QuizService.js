'use strict';

const repo = require('../repositories/assessment.repository');
const publisher = require('../events/publisher');
const academic = require('../utils/academicClient');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');

/** Network/clock slack allowed after a deadline before a submission is rejected. */
const GRACE_MS = 30 * 1000;
const QUIZ_FIELDS = ['title', 'description', 'timeLimitMin', 'maxAttempts', 'opensAt', 'closesAt', 'questions', 'isPublished'];

const isAdmin = (user) => academic.ADMIN_ROLES.includes(user.role);
const isStudent = (user) => user.role === 'STUDENT';

/** Quiz as a student may see it: no correct answers. */
function sanitizeForStudent(quiz) {
  const q = quiz.toObject ? quiz.toObject() : quiz;
  return { ...q, questions: (q.questions || []).map(({ correctIndex, ...rest }) => rest) };
}

class QuizService {
  async _getQuizOrThrow(id) {
    const quiz = await repo.findQuizById(id);
    if (!quiz) throw AppError.notFound('Quiz');
    return quiz;
  }

  _assertOwner(quiz, user) {
    if (isAdmin(user) || quiz.createdBy === user.id) return;
    throw AppError.forbidden('Only the faculty member who created this quiz can manage it', 'NOT_QUIZ_OWNER');
  }

  _validateQuestions(questions = []) {
    questions.forEach((q, i) => {
      if (q.type === 'TRUE_FALSE' && q.options.length !== 2) {
        throw AppError.badRequest(`Question ${i + 1}: true/false questions need exactly 2 options`, 'INVALID_QUESTION');
      }
      if (q.correctIndex >= q.options.length) {
        throw AppError.badRequest(`Question ${i + 1}: correctIndex is out of range`, 'INVALID_QUESTION');
      }
    });
  }

  // ── Faculty ───────────────────────────────────────────────────────────────
  async createQuiz(data, user) {
    await academic.assertCanManageSection(data.sectionId, user);
    this._validateQuestions(data.questions);
    return repo.createQuiz({ ...pick(data, ['sectionId', ...QUIZ_FIELDS]), createdBy: user.id });
  }

  /** Editing is only allowed until the first attempt, so scores stay consistent. */
  async updateQuiz(id, data, user) {
    const quiz = await this._getQuizOrThrow(id);
    this._assertOwner(quiz, user);
    const update = pick(data, QUIZ_FIELDS);
    const changesContent = Object.keys(update).some((k) => k !== 'isPublished' && k !== 'closesAt');
    if (changesContent && (await repo.countAllAttempts(id)) > 0) {
      throw AppError.conflict('This quiz already has attempts; only publication and closing time can change', 'QUIZ_HAS_ATTEMPTS');
    }
    if (update.questions) this._validateQuestions(update.questions);
    return repo.updateQuiz(id, update);
  }

  // ── Everyone ──────────────────────────────────────────────────────────────
  async listQuizzes({ sectionId, page, limit }, user) {
    const filter = {};
    if (sectionId) filter.sectionId = sectionId;
    else if (user.role === 'FACULTY') filter.createdBy = user.id;
    else if (!isAdmin(user)) throw AppError.badRequest('sectionId query parameter is required', 'SECTION_ID_REQUIRED');
    if (isStudent(user)) filter.isPublished = true;

    const result = await repo.findQuizzes(filter, { page, limit });
    if (isStudent(user)) result.data = result.data.map(sanitizeForStudent);
    return result;
  }

  async getQuiz(id, user) {
    const quiz = await this._getQuizOrThrow(id);
    if (!isStudent(user)) return quiz;
    if (!quiz.isPublished) throw AppError.notFound('Quiz');
    return sanitizeForStudent(quiz);
  }

  // ── Students ──────────────────────────────────────────────────────────────
  /**
   * Starts (or resumes) an attempt. Checks the open window, enrollment and the
   * attempt limit. Returns the attempt with the quiz minus its answers.
   */
  async startAttempt(quizId, user) {
    const quiz = await this._getQuizOrThrow(quizId);
    if (!quiz.isPublished) throw AppError.notFound('Quiz');

    const now = new Date();
    if (quiz.opensAt && now < quiz.opensAt) throw AppError.forbidden('This quiz is not open yet', 'QUIZ_NOT_OPEN');
    if (quiz.closesAt && now > quiz.closesAt) throw AppError.forbidden('This quiz has closed', 'QUIZ_CLOSED');
    if (!(await academic.isEnrolled(quiz.sectionId, user))) {
      throw AppError.forbidden('You are not enrolled in this section', 'NOT_ENROLLED');
    }

    const inProgress = await repo.findInProgressAttempt(quizId, user.id);
    if (inProgress) return { attempt: inProgress, quiz: sanitizeForStudent(quiz), resumed: true };

    const used = await repo.countAttempts(quizId, user.id);
    if (used >= quiz.maxAttempts) {
      throw AppError.forbidden(`You have used all ${quiz.maxAttempts} attempt(s) for this quiz`, 'NO_ATTEMPTS_LEFT');
    }

    let deadline = quiz.timeLimitMin ? new Date(now.getTime() + quiz.timeLimitMin * 60 * 1000) : null;
    if (quiz.closesAt && (!deadline || quiz.closesAt < deadline)) deadline = quiz.closesAt;

    try {
      const attempt = await repo.createAttempt({
        quizId, studentId: user.id, attemptNo: used + 1, startedAt: now, deadline, totalMarks: quiz.totalMarks,
      });
      return { attempt, quiz: sanitizeForStudent(quiz), resumed: false };
    } catch (err) {
      // Two "start" clicks racing: the second one resumes the attempt the first created.
      if (err.code === 11000) {
        const existing = await repo.findInProgressAttempt(quizId, user.id);
        if (existing) return { attempt: existing, quiz: sanitizeForStudent(quiz), resumed: true };
      }
      throw err;
    }
  }

  /**
   * Grades an attempt server-side. Submissions arriving after the deadline plus a
   * 30 s grace are rejected and the attempt is marked EXPIRED with a score of 0.
   */
  async submitAttempt(attemptId, answers, user) {
    const attempt = await repo.findAttemptById(attemptId);
    if (!attempt || attempt.studentId !== user.id) throw AppError.notFound('Quiz attempt');
    if (attempt.status !== 'IN_PROGRESS') throw AppError.conflict('This attempt has already been submitted', 'ATTEMPT_CLOSED');

    if (attempt.deadline && Date.now() > attempt.deadline.getTime() + GRACE_MS) {
      attempt.status = 'EXPIRED';
      attempt.submittedAt = new Date();
      await attempt.save();
      throw AppError.forbidden('The time limit for this attempt has passed', 'TIME_LIMIT_EXCEEDED');
    }

    const quiz = await this._getQuizOrThrow(attempt.quizId);
    const chosen = new Map((answers || []).map((a) => [String(a.questionId), a.selectedIndex]));

    let score = 0;
    attempt.answers = quiz.questions.map((q) => {
      const selectedIndex = chosen.has(String(q._id)) ? chosen.get(String(q._id)) : null;
      const isCorrect = selectedIndex === q.correctIndex;
      const marksAwarded = isCorrect ? q.marks : 0;
      score += marksAwarded;
      return { questionId: q._id, selectedIndex, isCorrect, marksAwarded };
    });
    attempt.score = score;
    attempt.totalMarks = quiz.totalMarks;
    attempt.status = 'SUBMITTED';
    attempt.submittedAt = new Date();
    await attempt.save();

    await publisher.publish('assessment.events', {
      eventType: 'assessment.quiz_submitted',
      payload: { attemptId: attempt._id.toString(), quizId: quiz._id.toString(), studentId: user.id, score, totalMarks: quiz.totalMarks },
    });

    return attempt;
  }

  /** Faculty (owner/admin) see every attempt; students see only their own. */
  async listAttempts(quizId, { page, limit, studentId }, user) {
    const quiz = await this._getQuizOrThrow(quizId);
    const filter = { quizId };
    if (isStudent(user)) {
      filter.studentId = user.id;
    } else {
      this._assertOwner(quiz, user);
      if (studentId) filter.studentId = studentId;
    }
    return repo.findAttempts(filter, { page, limit });
  }
}

module.exports = new QuizService();
module.exports.sanitizeForStudent = sanitizeForStudent;
