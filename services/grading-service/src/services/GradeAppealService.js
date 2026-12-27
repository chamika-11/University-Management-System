'use strict';

const GradeAppeal = require('../models/GradeAppeal.model');
const Grade = require('../models/Grade.model');
const gradeService = require('./GradeCalculationService');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

class GradeAppealService {
  async submitAppeal({ gradeId, studentId, reason }) {
    const grade = await Grade.findById(gradeId);
    if (!grade) throw AppError.notFound('Grade');
    if (grade.studentId !== studentId) throw AppError.forbidden('You cannot appeal this grade', 'FORBIDDEN');
    if (!grade.isPublished) throw AppError.badRequest('Only published grades can be appealed', 'GRADE_NOT_PUBLISHED');
    await this.submitAppealGuard(gradeId, studentId);

    const appeal = await GradeAppeal.create({
      gradeId,
      studentId,
      reason,
      status: 'SUBMITTED',
    });

    logger.info('[GradingService] Appeal submitted', { gradeId, appealId: appeal._id });
    return appeal;
  }

  async submitAppealGuard(gradeId, studentId) {
    const open = await GradeAppeal.findOne({ gradeId, studentId, status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] } });
    if (open) throw AppError.conflict('You already have an open appeal for this grade', 'APPEAL_EXISTS');
  }

  /**
   * Resolves an appeal. RESOLVED may carry newMarks, which regrades the
   * (published) grade and recalculates the transcript. Faculty may only resolve
   * appeals on grades they gave; admins may resolve any.
   */
  async resolveAppeal({ appealId, status, facultyNotes, newMarks, resolver }) {
    const appeal = await GradeAppeal.findById(appealId).populate('gradeId');
    if (!appeal) throw AppError.notFound('Grade appeal');
    if (resolver.role === 'FACULTY' && appeal.gradeId && appeal.gradeId.gradedBy !== resolver.id) {
      throw AppError.forbidden('You can only resolve appeals on grades you gave', 'NOT_GRADER');
    }
    const resolvedBy = resolver.id;
    if (appeal.status !== 'SUBMITTED' && appeal.status !== 'UNDER_REVIEW') {
      throw AppError.badRequest('Appeal has already been resolved', 'ALREADY_RESOLVED');
    }

    if (status === 'RESOLVED' && typeof newMarks === 'number' && appeal.gradeId) {
      await gradeService.regradePublished(appeal.gradeId._id, newMarks, resolvedBy);
    }

    appeal.status = status;
    appeal.facultyNotes = facultyNotes || '';
    appeal.resolvedBy = resolvedBy;
    appeal.resolvedAt = new Date();
    await appeal.save();

    logger.info('[GradingService] Grade appeal resolved', { appealId, status });
    return appeal;
  }

  /** Students: their own appeals. Faculty: appeals on grades they gave. Admins: all. */
  async getAppeals(user, { status } = {}) {
    const filter = {};
    if (status) filter.status = status;
    if (user.role === 'STUDENT') filter.studentId = user.id;
    if (user.role === 'FACULTY') {
      const gradeIds = (await Grade.find({ gradedBy: user.id }).select('_id')).map((g) => g._id);
      filter.gradeId = { $in: gradeIds };
    }
    return GradeAppeal.find(filter).populate('gradeId').sort({ createdAt: -1 });
  }
}

module.exports = new GradeAppealService();
