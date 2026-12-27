'use strict';

const contentRepo = require('../repositories/content.repository');
const publisher = require('../events/publisher');
const academic = require('../utils/academicClient');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');
const logger = require('../utils/logger');

const isAdmin = (user) => academic.ADMIN_ROLES.includes(user.role);
const isStudent = (user) => user.role === 'STUDENT';

class ContentPublishingService {
  // ── Ownership ─────────────────────────────────────────────────────────────
  /** Faculty may change only modules they created (legacy modules without an owner are open). */
  _assertModuleOwner(mod, user) {
    if (isAdmin(user) || !mod.createdBy || mod.createdBy === user.id) return;
    throw AppError.forbidden('Only the module owner can change this module', 'NOT_MODULE_OWNER');
  }

  async _getModuleOrThrow(id) {
    const mod = await contentRepo.findModuleById(id);
    if (!mod) throw AppError.notFound('Module');
    return mod;
  }

  async _getLessonOrThrow(id) {
    const lesson = await contentRepo.findLessonById(id);
    if (!lesson || !lesson.moduleId || lesson.moduleId.isActive === false) throw AppError.notFound('Lesson');
    return lesson;
  }

  // ── Modules ───────────────────────────────────────────────────────────────
  async createModule(data, user) {
    return contentRepo.createModule({ ...pick(data, ['courseId', 'title', 'description', 'order']), createdBy: user.id });
  }

  async getModulesForCourse(courseId) {
    if (!courseId) throw AppError.badRequest('courseId query parameter is required', 'COURSE_ID_REQUIRED');
    return contentRepo.findModulesByCourse(courseId);
  }

  /** Module with its ordered lessons; students only see published lessons. */
  async getModule(id, user) {
    const mod = await this._getModuleOrThrow(id);
    const lessons = await contentRepo.findLessonsByModule(id, { publishedOnly: isStudent(user) });
    return { ...mod.toObject(), lessons };
  }

  async updateModule(id, data, user) {
    const mod = await this._getModuleOrThrow(id);
    this._assertModuleOwner(mod, user);
    return contentRepo.updateModule(id, pick(data, ['title', 'description', 'order']));
  }

  /** Soft delete: the module and its lessons disappear for everyone. */
  async deleteModule(id, user) {
    const mod = await this._getModuleOrThrow(id);
    this._assertModuleOwner(mod, user);
    await contentRepo.updateModule(id, { isActive: false });
  }

  // ── Lessons ───────────────────────────────────────────────────────────────
  async createLesson(data, user) {
    const mod = await this._getModuleOrThrow(data.moduleId);
    this._assertModuleOwner(mod, user);
    const lesson = await contentRepo.createLesson(
      pick(data, ['moduleId', 'title', 'content', 'contentType', 'fileUrl', 'durationMin', 'order', 'isPublished'])
    );
    if (lesson.isPublished) await this._publishLessonEvent(lesson, mod);
    return lesson;
  }

  async getLessonsForModule(moduleId, user) {
    await this._getModuleOrThrow(moduleId);
    return contentRepo.findLessonsByModule(moduleId, { publishedOnly: isStudent(user) });
  }

  /** Unpublished lessons do not exist as far as students are concerned. */
  async getLesson(id, user) {
    const lesson = await this._getLessonOrThrow(id);
    if (isStudent(user) && !lesson.isPublished) throw AppError.notFound('Lesson');
    return lesson;
  }

  async updateLesson(id, data, user) {
    const lesson = await this._getLessonOrThrow(id);
    this._assertModuleOwner(lesson.moduleId, user);
    return contentRepo.updateLesson(id, pick(data, ['title', 'content', 'contentType', 'fileUrl', 'durationMin', 'order']));
  }

  async deleteLesson(id, user) {
    const lesson = await this._getLessonOrThrow(id);
    this._assertModuleOwner(lesson.moduleId, user);
    await contentRepo.deleteLesson(id);
  }

  /** Toggles publication, or sets it explicitly when `isPublished` is given. */
  async setLessonPublished(id, user, isPublished) {
    const lesson = await this._getLessonOrThrow(id);
    this._assertModuleOwner(lesson.moduleId, user);
    const next = typeof isPublished === 'boolean' ? isPublished : !lesson.isPublished;
    const updated = await contentRepo.updateLesson(id, { isPublished: next });
    if (next && !lesson.isPublished) await this._publishLessonEvent(updated, lesson.moduleId);
    return updated;
  }

  async _publishLessonEvent(lesson, mod) {
    await publisher.publish('content.events', {
      eventType: 'content.lesson_published',
      payload: { lessonId: lesson._id.toString(), moduleId: mod._id.toString(), courseId: mod.courseId, title: lesson.title },
    });
  }

  // ── Progress ──────────────────────────────────────────────────────────────
  async completeLesson(id, user) {
    const lesson = await this._getLessonOrThrow(id);
    if (!lesson.isPublished) throw AppError.notFound('Lesson');
    return contentRepo.markComplete({
      studentId: user.id,
      lessonId: lesson._id,
      moduleId: lesson.moduleId._id,
      courseId: lesson.moduleId.courseId,
    });
  }

  /** Progress of one student in a course, counted against currently published lessons. */
  async getCourseProgress(courseId, studentId) {
    const lessonIds = await contentRepo.findPublishedLessonIdsForCourse(courseId);
    const done = await contentRepo.findProgress({ courseId, studentId });
    const published = new Set(lessonIds);
    const completedLessonIds = done.map((p) => p.lessonId.toString()).filter((id) => published.has(id));
    return {
      courseId,
      totalLessons: lessonIds.length,
      completedLessons: completedLessonIds.length,
      percent: lessonIds.length ? Math.round((completedLessonIds.length / lessonIds.length) * 100) : 0,
      completedLessonIds,
    };
  }

  /**
   * Completion per student for a course. With sectionId the section roster is
   * used (so students with no progress show 0%) and ownership is enforced;
   * without it, only students who have completed something are listed.
   */
  async getClassProgress(courseId, { sectionId } = {}, user) {
    let studentIds;
    if (sectionId) {
      await academic.assertCanManageSection(sectionId, user);
      studentIds = await academic.getRosterStudentIds(sectionId, user);
    }

    const lessonIds = await contentRepo.findPublishedLessonIdsForCourse(courseId);
    const published = new Set(lessonIds);
    const filter = { courseId };
    if (studentIds && studentIds.length) filter.studentId = { $in: studentIds };
    const rows = await contentRepo.findProgress(filter);

    const counts = {};
    for (const row of rows) {
      if (published.has(row.lessonId.toString())) counts[row.studentId] = (counts[row.studentId] || 0) + 1;
    }
    const ids = studentIds && studentIds.length ? studentIds : Object.keys(counts);
    const students = ids.map((studentId) => {
      const completedLessons = counts[studentId] || 0;
      return {
        studentId,
        completedLessons,
        percent: lessonIds.length ? Math.round((completedLessons / lessonIds.length) * 100) : 0,
      };
    });
    return { courseId, sectionId: sectionId || null, totalLessons: lessonIds.length, students };
  }

  // ── Announcements ─────────────────────────────────────────────────────────
  async createAnnouncement(data, user) {
    await academic.assertCanManageSection(data.sectionId, user);
    const announcement = await contentRepo.createAnnouncement({
      ...pick(data, ['sectionId', 'courseId', 'title', 'body', 'isPinned']),
      authorId: user.id,
    });
    await publisher.publish('content.events', {
      eventType: 'content.announcement_created',
      payload: { announcementId: announcement._id.toString(), sectionId: data.sectionId, title: announcement.title, authorId: user.id },
    });
    return announcement;
  }

  async getAnnouncements(sectionId, options) {
    return contentRepo.findAnnouncementsBySection(sectionId, options);
  }

  async deleteAnnouncement(id, user) {
    const a = await contentRepo.findAnnouncementById(id);
    if (!a) throw AppError.notFound('Announcement');
    if (a.authorId !== user.id && !isAdmin(user)) {
      throw AppError.forbidden('Only the author or an admin can delete this announcement', 'NOT_ALLOWED');
    }
    await contentRepo.deleteAnnouncement(id);
  }

  // ── Live sessions ─────────────────────────────────────────────────────────
  async scheduleLiveSession({ sectionId, title, description, startTime, endTime, meetingLink }, user) {
    await academic.assertCanManageSection(sectionId, user);
    const link = meetingLink || `https://meet.ulms.local/${Math.floor(100000000 + Math.random() * 900000000)}`;

    const session = await contentRepo.createLiveSession({
      sectionId, title, description, startTime, endTime, meetingLink: link, hostId: user.id, status: 'SCHEDULED',
    });

    await publisher.publish('content.events', {
      eventType: 'content.live_session_scheduled',
      payload: { sessionId: session._id.toString(), sectionId, title, startTime, meetingLink: link },
    });

    logger.info('[ContentService] Live session scheduled', { sectionId });
    return session;
  }

  async endLiveSession(id, user) {
    const session = await contentRepo.findLiveSessionById(id);
    if (!session) throw AppError.notFound('Live session');
    if (session.hostId !== user.id && !isAdmin(user)) {
      throw AppError.forbidden('Only the host can end this session', 'NOT_SESSION_HOST');
    }

    session.status = 'ENDED';
    await session.save();

    const durationMin = Math.max(0, Math.round((Date.now() - new Date(session.startTime).getTime()) / 60000));
    await publisher.publish('content.events', {
      eventType: 'content.live_session_ended',
      payload: { sessionId: id, sectionId: session.sectionId, durationMin },
    });

    return session;
  }
}

module.exports = new ContentPublishingService();
