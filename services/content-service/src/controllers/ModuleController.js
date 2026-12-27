'use strict';

const service = require('../services/ContentPublishingService');
const contentRepo = require('../repositories/content.repository');
const asyncHandler = require('../utils/asyncHandler');

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

class ModuleController {
  // Modules
  createModule = asyncHandler(async (req, res) => ok(res, { module: await service.createModule(req.body, req.user) }, 201));
  getModules   = asyncHandler(async (req, res) => ok(res, { modules: await service.getModulesForCourse(req.query.courseId) }));
  getModule    = asyncHandler(async (req, res) => ok(res, { module: await service.getModule(req.params.id, req.user) }));
  updateModule = asyncHandler(async (req, res) => ok(res, { module: await service.updateModule(req.params.id, req.body, req.user) }));
  deleteModule = asyncHandler(async (req, res) => { await service.deleteModule(req.params.id, req.user); ok(res, { message: 'Module deleted' }); });

  // Lessons
  createLesson   = asyncHandler(async (req, res) => ok(res, { lesson: await service.createLesson(req.body, req.user) }, 201));
  getLessons     = asyncHandler(async (req, res) => ok(res, { lessons: await service.getLessonsForModule(req.params.moduleId, req.user) }));
  getLesson      = asyncHandler(async (req, res) => ok(res, { lesson: await service.getLesson(req.params.id, req.user) }));
  updateLesson   = asyncHandler(async (req, res) => ok(res, { lesson: await service.updateLesson(req.params.id, req.body, req.user) }));
  deleteLesson   = asyncHandler(async (req, res) => { await service.deleteLesson(req.params.id, req.user); ok(res, { message: 'Lesson deleted' }); });
  publishLesson  = asyncHandler(async (req, res) => ok(res, { lesson: await service.setLessonPublished(req.params.id, req.user, req.body?.isPublished) }));
  completeLesson = asyncHandler(async (req, res) => ok(res, { progress: await service.completeLesson(req.params.id, req.user) }));

  // Progress
  getMyProgress    = asyncHandler(async (req, res) => ok(res, { progress: await service.getCourseProgress(req.params.courseId, req.user.id) }));
  getClassProgress = asyncHandler(async (req, res) => ok(res, { progress: await service.getClassProgress(req.params.courseId, req.query, req.user) }));

  // Announcements
  createAnnouncement = asyncHandler(async (req, res) => ok(res, { announcement: await service.createAnnouncement(req.body, req.user) }, 201));
  getAnnouncements   = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const result = await service.getAnnouncements(req.params.sectionId, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });
  deleteAnnouncement = asyncHandler(async (req, res) => { await service.deleteAnnouncement(req.params.id, req.user); ok(res, { message: 'Announcement deleted' }); });

  // Live sessions
  scheduleSession = asyncHandler(async (req, res) => ok(res, { session: await service.scheduleLiveSession(req.body, req.user) }, 201));
  endSession      = asyncHandler(async (req, res) => ok(res, { session: await service.endLiveSession(req.params.sessionId, req.user) }));
  getSessions     = asyncHandler(async (req, res) => ok(res, { liveSessions: await contentRepo.findLiveSessionsBySection(req.params.sectionId) }));
}

module.exports = new ModuleController();
