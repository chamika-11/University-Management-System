'use strict';

const attendanceService = require('../services/AttendanceService');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const STAFF_ROLES = ['ADMIN', 'SUPER_ADMIN', 'STAFF', 'FACULTY'];

class AttendanceController {
  openSession = asyncHandler(async (req, res) => {
    const { scheduleId, sectionId, semesterId, sessionDate } = req.body;
    const session = await attendanceService.openSession(scheduleId, sectionId, semesterId, sessionDate, req.user.id, req.user);
    res.status(201).json({ success: true, data: { session } });
  });

  closeSession = asyncHandler(async (req, res) => {
    const session = await attendanceService.closeSession(req.params.sessionId, req.user.id, req.user);
    res.status(200).json({ success: true, data: { session } });
  });

  markAttendance = asyncHandler(async (req, res) => {
    const { studentId, sectionId, semesterId, status, note } = req.body;
    const record = await attendanceService.markAttendance({ sessionId: req.params.sessionId, studentId, sectionId, semesterId, status, markedBy: req.user.id, note, user: req.user });
    res.status(200).json({ success: true, data: { record } });
  });

  bulkMarkAttendance = asyncHandler(async (req, res) => {
    const { sectionId, semesterId, marks } = req.body;
    const records = await attendanceService.bulkMarkAttendance({ sessionId: req.params.sessionId, sectionId, semesterId, marks, markedBy: req.user.id, user: req.user });
    res.status(200).json({ success: true, data: { records } });
  });

  getSessionAttendance = asyncHandler(async (req, res) => {
    const data = await attendanceService.getSessionAttendance(req.params.sessionId);
    res.status(200).json({ success: true, data });
  });

  getMyAttendance = asyncHandler(async (req, res) => {
    const { sectionId, semesterId } = req.query;
    const data = await attendanceService.getStudentAttendance(req.user.id, sectionId, semesterId);
    res.status(200).json({ success: true, data });
  });

  getStudentAttendance = asyncHandler(async (req, res) => {
    const { sectionId, semesterId } = req.query;
    const data = await attendanceService.getStudentAttendance(req.params.studentId, sectionId, semesterId);
    res.status(200).json({ success: true, data });
  });

  /** GET /attendance/student/:studentId/summary — the student themself, or staff. */
  getStudentSummary = asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    if (req.user.id !== studentId && !STAFF_ROLES.includes(req.user.role)) {
      throw AppError.forbidden('You can only view your own attendance', 'FORBIDDEN');
    }
    const summary = await attendanceService.getStudentSummary(studentId, req.query.semesterId);
    res.status(200).json({ success: true, data: { summary } });
  });

  getSectionSessions = asyncHandler(async (req, res) => {
    const result = await attendanceService.getSectionSessions(req.params.sectionId, req.query);
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });
}

module.exports = new AttendanceController();
