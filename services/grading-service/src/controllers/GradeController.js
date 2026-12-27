'use strict';

const gradeService = require('../services/GradeCalculationService');
const appealService = require('../services/GradeAppealService');
const Grade = require('../models/Grade.model');
const Transcript = require('../models/Transcript.model');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const paginate = require('../utils/paginate');
const academic = require('../utils/academicClient');

const STAFF_ROLES = ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'FACULTY'];

class GradeController {
  submit = asyncHandler(async (req, res) => {
    const { studentId, sectionId, semesterId, courseId, marks } = req.body;
    await academic.assertCanManageSection(sectionId, req.user);
    const grade = await gradeService.submitGrade({
      studentId, sectionId, semesterId, courseId, marks,
      gradedBy: req.user.id,
    });
    res.status(201).json({ success: true, data: { grade } });
  });

  publish = asyncHandler(async (req, res) => {
    const result = await gradeService.publishGrades(req.body.semesterId);
    res.status(200).json({ success: true, data: result });
  });

  /** GET /student/:studentId/gpa — the student themself, or staff. */
  getGpa = asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    if (req.user.id !== studentId && !STAFF_ROLES.includes(req.user.role)) {
      throw AppError.forbidden('You can only view your own GPA', 'FORBIDDEN');
    }
    res.status(200).json({ success: true, data: { gpa: await gradeService.getGpaSummary(studentId) } });
  });

  /** GET /sections/:sectionId — gradebook for one section. */
  getSectionGrades = asyncHandler(async (req, res) => {
    await academic.assertCanManageSection(req.params.sectionId, req.user);
    const grades = await Grade.find({ sectionId: req.params.sectionId }).sort({ studentId: 1 });
    res.status(200).json({ success: true, data: { grades } });
  });

  /** POST /bulk — record many grades for one section. */
  submitBulk = asyncHandler(async (req, res) => {
    await academic.assertCanManageSection(req.body.sectionId, req.user);
    const result = await gradeService.submitBulk({ ...req.body, gradedBy: req.user.id });
    res.status(result.errors.length && !result.saved.length ? 409 : 200).json({ success: true, data: result });
  });

  /** PATCH /grades/:id — edit an unpublished grade. */
  updateGrade = asyncHandler(async (req, res) => {
    const existing = await Grade.findById(req.params.id);
    if (!existing) throw AppError.notFound('Grade');
    await academic.assertCanManageSection(existing.sectionId, req.user);
    const grade = await gradeService.updateGrade(req.params.id, req.body.marks, req.user.id);
    res.status(200).json({ success: true, data: { grade } });
  });

  getTranscript = asyncHandler(async (req, res) => {
    const studentId = req.params.studentId || req.user.id;
    const transcript = await Transcript.findOne({ studentId });
    if (!transcript) throw AppError.notFound('Transcript');
    res.status(200).json({ success: true, data: { transcript } });
  });

  getGrades = asyncHandler(async (req, res) => {
    const { page, limit, studentId, courseId } = req.query;
    const filter = {};
    if (studentId) filter.studentId = studentId;
    if (courseId) filter.courseId = courseId;

    // Students only see published, faculty/admin see all
    if (req.user.role === 'STUDENT') {
      filter.studentId = req.user.id;
      filter.isPublished = true;
    }

    const result = await paginate(Grade, filter, { page, limit, sort: { createdAt: -1 } });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  // Appeals
  appeal = asyncHandler(async (req, res) => {
    const appeal = await appealService.submitAppeal({
      gradeId: req.body.gradeId,
      studentId: req.user.id,
      reason: req.body.reason,
    });
    res.status(201).json({ success: true, data: { appeal } });
  });

  resolveAppeal = asyncHandler(async (req, res) => {
    const appeal = await appealService.resolveAppeal({
      appealId: req.params.id,
      status: req.body.status,
      facultyNotes: req.body.facultyNotes,
      newMarks: req.body.newMarks,
      resolver: req.user,
    });
    res.status(200).json({ success: true, data: { appeal } });
  });

  getAppeals = asyncHandler(async (req, res) => {
    const appeals = await appealService.getAppeals(req.user, req.query);
    res.status(200).json({ success: true, data: { appeals } });
  });
}

module.exports = new GradeController();
