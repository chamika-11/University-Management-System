'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/ModuleController');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const v = require('../validators/content.validator');

const AUTHORS = ['FACULTY', 'ADMIN', 'SUPER_ADMIN'];

router.use(authenticate);

// Course modules
router.post('/modules',       requireRole(...AUTHORS), validate(v.createModuleSchema), c.createModule);
router.get('/modules',        validate(v.listModulesSchema), c.getModules);
router.get('/modules/:id',    validate(v.moduleIdSchema), c.getModule);
router.patch('/modules/:id',  requireRole(...AUTHORS), validate(v.updateModuleSchema), c.updateModule);
router.delete('/modules/:id', requireRole(...AUTHORS), validate(v.moduleIdSchema), c.deleteModule);
router.get('/modules/:moduleId/lessons', validate(v.moduleLessonsSchema), c.getLessons);

// Lessons
router.post('/lessons',               requireRole(...AUTHORS), validate(v.createLessonSchema), c.createLesson);
router.get('/lessons/:id',            validate(v.lessonIdSchema), c.getLesson);
router.patch('/lessons/:id',          requireRole(...AUTHORS), validate(v.updateLessonSchema), c.updateLesson);
router.delete('/lessons/:id',         requireRole(...AUTHORS), validate(v.lessonIdSchema), c.deleteLesson);
router.post('/lessons/:id/publish',   requireRole(...AUTHORS), validate(v.publishLessonSchema), c.publishLesson);
router.post('/lessons/:id/complete',  requireRole('STUDENT'), validate(v.lessonIdSchema), c.completeLesson);

// Course progress
router.get('/courses/:courseId/progress',          requireRole('STUDENT'), validate(v.courseProgressSchema), c.getMyProgress);
router.get('/courses/:courseId/progress/students', requireRole(...AUTHORS), validate(v.classProgressSchema), c.getClassProgress);

// Announcements
router.post('/announcements',                     requireRole(...AUTHORS), validate(v.createAnnouncementSchema), c.createAnnouncement);
router.get('/sections/:sectionId/announcements',  validate(v.sectionAnnouncementsSchema), c.getAnnouncements);
router.delete('/announcements/:id',               requireRole(...AUTHORS), validate(v.announcementIdSchema), c.deleteAnnouncement);

// Live sessions (also exposed by the gateway as /api/v1/live-classes/*)
router.post('/livesessions',                    requireRole(...AUTHORS), validate(v.scheduleSessionSchema), c.scheduleSession);
router.post('/livesessions/:sessionId/end',     requireRole(...AUTHORS), validate(v.sessionIdSchema), c.endSession);
router.get('/sections/:sectionId/livesessions', c.getSessions);

module.exports = router;
