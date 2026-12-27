'use strict';

const mongoose = require('mongoose');

/** One row per (student, lesson) the student has marked complete. */
const lessonProgressSchema = new mongoose.Schema({
  studentId:   { type: String, required: true, index: true },
  lessonId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson', required: true },
  moduleId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Module', required: true },
  courseId:    { type: String, required: true, index: true },
  completedAt: { type: Date, default: Date.now },
}, { timestamps: true });

lessonProgressSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
lessonProgressSchema.index({ courseId: 1, studentId: 1 });

module.exports = mongoose.model('LessonProgress', lessonProgressSchema);
