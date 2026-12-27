'use strict';

const semesterRepo = require('../repositories/semester.repository');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');

class SemesterService {
  // Academic Years
  async createAcademicYear(data) { return semesterRepo.createAcademicYear(data); }
  async getAcademicYears() { return semesterRepo.getAcademicYears(); }
  async setActiveYear(id) { return semesterRepo.setActiveYear(id); }

  // Semesters
  async createSemester(data) { return semesterRepo.createSemester(data); }
  async getSemesters(filter = {}) { return semesterRepo.findSemesters(filter); }
  async getSemester(id) { const s = await semesterRepo.findSemesterById(id); if (!s) throw AppError.notFound('Semester'); return s; }
  async getCurrentSemester() { const s = await semesterRepo.getActiveSemester(); if (!s) throw AppError.notFound('Active semester'); return s; }
  async updateSemesterStatus(id, status) { return semesterRepo.updateSemester(id, { status }); }

  /** Only one semester may be ACTIVE: activating one completes the previous active one. */
  async updateSemester(id, data) {
    const existing = await semesterRepo.findSemesterById(id);
    if (!existing) throw AppError.notFound('Semester');
    const start = data.startDate || existing.startDate;
    const end = data.endDate || existing.endDate;
    if (end <= start) throw AppError.badRequest('endDate must be after startDate', 'INVALID_DATES');
    if (data.status === 'ACTIVE') await semesterRepo.completeOtherActiveSemesters(id);
    return semesterRepo.updateSemester(id, data);
  }

  // Sections
  async createSection(data) {
    try { return await semesterRepo.createSection(data); }
    catch (err) { if (err.code === 11000) throw AppError.conflict('Section code already exists for this course/semester', 'SECTION_EXISTS'); throw err; }
  }
  async getSections(filter = {}) { return semesterRepo.findSections(filter); }
  async getSectionsByCourseSemester(courseId, semesterId) { return semesterRepo.findSectionsByCourseSemester(courseId, semesterId); }
  async getSectionById(id) { const s = await semesterRepo.findSectionById(id); if (!s) throw AppError.notFound('Section'); return s; }

  /**
   * Sections taught by a faculty member. Defaults to the ACTIVE semester (or all
   * semesters when none is active); pass semesterId to pick one, or all=true.
   */
  async getFacultySections(facultyId, { semesterId, all } = {}) {
    const filter = { facultyId, isActive: true };
    if (semesterId) filter.semesterId = semesterId;
    else if (all !== 'true') {
      const active = await semesterRepo.getActiveSemester();
      if (active) filter.semesterId = active._id;
    }
    return semesterRepo.findSections(filter);
  }

  /** Faculty may only work with sections assigned to them; admins with any. */
  assertSectionAccess(section, user) {
    if (user.role === 'FACULTY' && section.facultyId !== user.id) {
      throw AppError.forbidden('This section is not assigned to you', 'NOT_SECTION_FACULTY');
    }
  }

  async updateSection(id, data, user) {
    const section = await semesterRepo.findSectionById(id);
    if (!section) throw AppError.notFound('Section');
    // Faculty can adjust logistics of their own section; capacity, staffing and
    // activation stay with admins.
    let allowedFields = ['capacity', 'facultyId', 'room', 'schedule', 'deliveryMode', 'isActive'];
    if (user && user.role === 'FACULTY') {
      this.assertSectionAccess(section, user);
      allowedFields = ['room', 'schedule', 'deliveryMode'];
    }
    return semesterRepo.updateSection(id, pick(data, allowedFields));
  }

  // Registration windows
  async getWindows({ semesterId, activeOnly } = {}) {
    const filter = {};
    if (semesterId) filter.semesterId = semesterId;
    if (activeOnly === 'true') {
      const now = new Date();
      Object.assign(filter, { isActive: true, openDate: { $lte: now }, closeDate: { $gte: now } });
    }
    return semesterRepo.findWindows(filter);
  }

  async createWindow(data) {
    const semester = await semesterRepo.findSemesterById(data.semesterId);
    if (!semester) throw AppError.notFound('Semester');
    return semesterRepo.createWindow(data);
  }

  async closeWindow(id) {
    const w = await semesterRepo.updateWindow(id, { isActive: false });
    if (!w) throw AppError.notFound('Registration window');
    return w;
  }
}

module.exports = new SemesterService();
