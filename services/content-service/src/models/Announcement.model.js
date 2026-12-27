'use strict';

const mongoose = require('mongoose');

/** A message from faculty to everyone in one course section. */
const announcementSchema = new mongoose.Schema({
  sectionId: { type: String, required: true, index: true }, // academic-service CourseSection id
  courseId:  { type: String, default: null },
  title:     { type: String, required: true, trim: true },
  body:      { type: String, required: true },               // markdown
  authorId:  { type: String, required: true },
  isPinned:  { type: Boolean, default: false },
}, { timestamps: true });

announcementSchema.index({ sectionId: 1, isPinned: -1, createdAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);
