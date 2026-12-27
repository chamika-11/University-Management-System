'use strict';

const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  text:         { type: String, required: true },
  type:         { type: String, enum: ['MCQ', 'TRUE_FALSE'], default: 'MCQ' },
  options:      { type: [String], required: true, validate: [(v) => v.length >= 2, 'A question needs at least 2 options'] },
  correctIndex: { type: Number, required: true, min: 0 }, // never sent to students
  marks:        { type: Number, default: 1, min: 0 },
});

const quizSchema = new mongoose.Schema({
  sectionId:    { type: String, required: true, index: true }, // academic-service CourseSection id
  title:        { type: String, required: true, trim: true },
  description:  { type: String, default: '' },
  timeLimitMin: { type: Number, default: 0, min: 0 },   // 0 = no time limit
  maxAttempts:  { type: Number, default: 1, min: 1 },
  opensAt:      { type: Date, default: null },          // null = open immediately
  closesAt:     { type: Date, default: null },          // null = never closes
  questions:    { type: [questionSchema], validate: [(v) => v.length >= 1, 'A quiz needs at least one question'] },
  isPublished:  { type: Boolean, default: false },
  createdBy:    { type: String, required: true },       // facultyId
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

quizSchema.virtual('totalMarks').get(function () {
  return (this.questions || []).reduce((sum, q) => sum + (q.marks || 0), 0);
});

module.exports = mongoose.model('Quiz', quizSchema);
