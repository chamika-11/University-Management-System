'use strict';

const semesterService = require('../services/SemesterService');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

class SemesterController {
  createYear      = asyncHandler(async (req, res) => { const y = await semesterService.createAcademicYear(req.body); res.status(201).json({ success: true, data: { academicYear: y } }); });
  getYears        = asyncHandler(async (req, res) => { const years = await semesterService.getAcademicYears(); res.status(200).json({ success: true, data: { academicYears: years } }); });
  createSemester  = asyncHandler(async (req, res) => { const s = await semesterService.createSemester(req.body); res.status(201).json({ success: true, data: { semester: s } }); });
  getSemesters    = asyncHandler(async (req, res) => { const semesters = await semesterService.getSemesters(); res.status(200).json({ success: true, data: { semesters } }); });
  getCurrent      = asyncHandler(async (req, res) => { const s = await semesterService.getCurrentSemester(); res.status(200).json({ success: true, data: { semester: s } }); });
  getSemester     = asyncHandler(async (req, res) => { const s = await semesterService.getSemester(req.params.id); res.status(200).json({ success: true, data: { semester: s } }); });
  createSection   = asyncHandler(async (req, res) => { const s = await semesterService.createSection(req.body); res.status(201).json({ success: true, data: { section: s } }); });
  // GET /sections?semesterId=&courseId= — both filters optional (ids are validated so a bad value can't widen the query)
  getSections     = asyncHandler(async (req, res) => {
    const filter = {};
    for (const key of ['semesterId', 'courseId']) {
      const v = req.query[key];
      if (v === undefined) continue;
      if (!/^[a-f\d]{24}$/i.test(String(v))) throw AppError.badRequest(`Invalid ${key}`, 'VALIDATION_ERROR');
      filter[key] = String(v);
    }
    const sections = await semesterService.getSections(filter);
    res.status(200).json({ success: true, data: { sections } });
  });
  getSemesterSections = asyncHandler(async (req, res) => { const sections = await semesterService.getSections({ semesterId: req.params.id }); res.status(200).json({ success: true, data: { sections } }); });
  updateSection   = asyncHandler(async (req, res) => { const s = await semesterService.updateSection(req.params.sectionId, req.body, req.user); res.status(200).json({ success: true, data: { section: s } }); });

  // GET /sections/:sectionId — section with course and semester populated
  getSection      = asyncHandler(async (req, res) => { const s = await semesterService.getSectionById(req.params.sectionId); res.status(200).json({ success: true, data: { section: s } }); });
  // GET /sections/mine — the calling faculty member's sections
  getMySections   = asyncHandler(async (req, res) => { const sections = await semesterService.getFacultySections(req.user.id, req.query); res.status(200).json({ success: true, data: { sections } }); });
  // PATCH /semesters/:id
  updateSemester  = asyncHandler(async (req, res) => { const s = await semesterService.updateSemester(req.params.id, req.body); res.status(200).json({ success: true, data: { semester: s } }); });

  // Registration windows
  getWindows      = asyncHandler(async (req, res) => { const windows = await semesterService.getWindows(req.query); res.status(200).json({ success: true, data: { windows } }); });
  createWindow    = asyncHandler(async (req, res) => { const w = await semesterService.createWindow(req.body); res.status(201).json({ success: true, data: { window: w } }); });
  closeWindow     = asyncHandler(async (req, res) => { const w = await semesterService.closeWindow(req.params.id); res.status(200).json({ success: true, data: { window: w } }); });
}

module.exports = new SemesterController();
