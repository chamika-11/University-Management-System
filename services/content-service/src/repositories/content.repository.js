'use strict';

const Module = require('../models/Module.model');
const Lesson = require('../models/Lesson.model');
const LiveSession = require('../models/LiveSession.model');
const LessonProgress = require('../models/LessonProgress.model');
const Announcement = require('../models/Announcement.model');
const paginate = require('../utils/paginate');

class ContentRepository {
  // Modules (soft-deleted modules have isActive=false and are hidden everywhere)
  async createModule(data) { return Module.create(data); }
  async findModulesByCourse(courseId) { return Module.find({ courseId, isActive: true }).sort({ order: 1, createdAt: 1 }); }
  async findModuleById(id) { return Module.findOne({ _id: id, isActive: true }); }
  async updateModule(id, data) { return Module.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }); }

  // Lessons
  async createLesson(data) { return Lesson.create(data); }
  async findLessonsByModule(moduleId, { publishedOnly = false } = {}) {
    const filter = { moduleId };
    if (publishedOnly) filter.isPublished = true;
    return Lesson.find(filter).sort({ order: 1, createdAt: 1 });
  }
  async findLessonById(id) { return Lesson.findById(id).populate('moduleId'); }
  async updateLesson(id, data) { return Lesson.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }); }
  async deleteLesson(id) {
    await LessonProgress.deleteMany({ lessonId: id });
    return Lesson.findByIdAndDelete(id);
  }
  /** Published lessons in the course's active modules: the denominator for progress. */
  async findPublishedLessonIdsForCourse(courseId) {
    const modules = await Module.find({ courseId, isActive: true }).select('_id');
    const lessons = await Lesson.find({ moduleId: { $in: modules.map((m) => m._id) }, isPublished: true }).select('_id');
    return lessons.map((l) => l._id.toString());
  }

  // Progress
  async markComplete({ studentId, lessonId, moduleId, courseId }) {
    return LessonProgress.findOneAndUpdate(
      { studentId, lessonId },
      { $setOnInsert: { studentId, lessonId, moduleId, courseId, completedAt: new Date() } },
      { upsert: true, new: true }
    );
  }
  async findProgress(filter) { return LessonProgress.find(filter); }

  // Announcements
  async createAnnouncement(data) { return Announcement.create(data); }
  async findAnnouncementsBySection(sectionId, options) {
    return paginate(Announcement, { sectionId }, { sort: { isPinned: -1, createdAt: -1 }, ...options });
  }
  async findAnnouncementById(id) { return Announcement.findById(id); }
  async deleteAnnouncement(id) { return Announcement.findByIdAndDelete(id); }

  // Live sessions
  async createLiveSession(data) { return LiveSession.create(data); }
  async findLiveSessionsBySection(sectionId) { return LiveSession.find({ sectionId }).sort({ startTime: 1 }); }
  async findLiveSessionById(id) { return LiveSession.findById(id); }
  async updateLiveSession(id, data) { return LiveSession.findByIdAndUpdate(id, { $set: data }, { new: true }); }
}

module.exports = new ContentRepository();
