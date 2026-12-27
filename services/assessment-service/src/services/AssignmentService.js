'use strict';

const repo = require('../repositories/assessment.repository');
const publisher = require('../events/publisher');
const academic = require('../utils/academicClient');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');
const logger = require('../utils/logger');

const isAdmin = (user) => academic.ADMIN_ROLES.includes(user.role);

class AssignmentService {
  async _getAssignmentOrThrow(id) {
    const a = await repo.findAssignmentById(id);
    if (!a) throw AppError.notFound('Assignment');
    return a;
  }

  /** Faculty may only change assignments they created; admins may change any. */
  _assertOwner(assignment, user) {
    if (isAdmin(user) || assignment.createdBy === user.id) return;
    throw AppError.forbidden('Only the faculty member who created this assignment can change it', 'NOT_ASSIGNMENT_OWNER');
  }

  async createAssignment(data, user) {
    await academic.assertCanManageSection(data.sectionId, user);
    return repo.createAssignment({ ...pick(data, ['title', 'description', 'sectionId', 'dueDate', 'maxMarks']), createdBy: user.id });
  }

  /** Lists assignments for a section, or (no sectionId) the ones the caller created. */
  async listAssignments({ sectionId, page, limit }, user) {
    const filter = {};
    if (sectionId) filter.sectionId = sectionId;
    else if (user.role === 'FACULTY') filter.createdBy = user.id;
    else if (!isAdmin(user)) throw AppError.badRequest('sectionId query parameter is required', 'SECTION_ID_REQUIRED');
    return repo.findAssignments(filter, { page, limit });
  }

  async getAssignment(id) {
    return this._getAssignmentOrThrow(id);
  }

  async updateAssignment(id, data, user) {
    const assignment = await this._getAssignmentOrThrow(id);
    this._assertOwner(assignment, user);
    const update = pick(data, ['title', 'description', 'dueDate', 'maxMarks']);
    if (update.maxMarks !== undefined) {
      const top = await repo.maxAwardedMarks(id);
      if (top !== null && update.maxMarks < top) {
        throw AppError.badRequest(`maxMarks cannot be lower than an already-awarded mark (${top})`, 'MAX_MARKS_TOO_LOW');
      }
    }
    return repo.updateAssignment(id, update);
  }

  async deleteAssignment(id, user) {
    const assignment = await this._getAssignmentOrThrow(id);
    this._assertOwner(assignment, user);
    if ((await repo.countSubmissions(id)) > 0) {
      throw AppError.conflict('This assignment already has submissions and cannot be deleted', 'HAS_SUBMISSIONS');
    }
    await repo.deleteAssignment(id);
  }

  async submitAssignment({ assignmentId, fileUrl }, user) {
    const assignment = await this._getAssignmentOrThrow(assignmentId);
    if (!(await academic.isEnrolled(assignment.sectionId, user))) {
      throw AppError.forbidden('You are not enrolled in this section', 'NOT_ENROLLED');
    }

    try {
      const sub = await repo.createSubmission({
        assignmentId,
        studentId: user.id,
        fileUrl,
        status: 'SUBMITTED',
        isLate: new Date() > assignment.dueDate,
      });
      await publisher.publish('assessment.events', {
        eventType: 'assessment.assignment_submitted',
        payload: { submissionId: sub._id.toString(), assignmentId, studentId: user.id, isLate: sub.isLate },
      });
      return sub;
    } catch (err) {
      if (err.code === 11000) throw AppError.conflict('You have already submitted this assignment', 'DUPLICATE_SUBMISSION');
      throw err;
    }
  }

  async getSubmissions(assignmentId, { page, limit }, user) {
    const assignment = await this._getAssignmentOrThrow(assignmentId);
    this._assertOwner(assignment, user);
    return repo.findSubmissionsByAssignment(assignmentId, { page, limit });
  }

  async gradeSubmission({ submissionId, marksObtained, feedback }, user) {
    const sub = await repo.findSubmissionById(submissionId);
    if (!sub) throw AppError.notFound('Submission');
    this._assertOwner(sub.assignmentId, user);

    if (marksObtained > sub.assignmentId.maxMarks) {
      throw AppError.badRequest('Marks obtained exceed maximum permitted limits', 'LIMIT_EXCEEDED');
    }

    sub.marksObtained = marksObtained;
    sub.feedback = feedback || '';
    sub.gradedBy = user.id;
    sub.gradedAt = new Date();
    sub.status = 'GRADED';
    await sub.save();

    await publisher.publish('assessment.events', {
      eventType: 'assessment.assignment_graded',
      payload: {
        submissionId,
        studentId: sub.studentId,
        marksObtained,
        maxMarks: sub.assignmentId.maxMarks,
        gradedBy: user.id,
      },
    });

    logger.info('[AssessmentService] Assignment submission graded', { submissionId, studentId: sub.studentId });
    return sub;
  }

  async getMySubmission(assignmentId, user) {
    await this._getAssignmentOrThrow(assignmentId);
    const sub = await repo.findSubmissionByStudent(assignmentId, user.id);
    if (!sub) throw AppError.notFound('Submission');
    return sub;
  }

  async getMySubmissions(user, { page, limit }) {
    return repo.findSubmissions({ studentId: user.id }, { page, limit, sort: { submittedAt: -1 } });
  }

  /** Ungraded submissions on assignments the faculty member created (oldest first). */
  async getPendingGrading(user, { page, limit }) {
    const filter = { status: 'SUBMITTED' };
    if (!isAdmin(user)) filter.assignmentId = { $in: await repo.findAssignmentIdsByCreator(user.id) };
    return repo.findSubmissions(filter, { page, limit, sort: { submittedAt: 1 } });
  }
}

module.exports = new AssignmentService();
