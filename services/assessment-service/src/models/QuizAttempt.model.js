'use strict';

const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId:    { type: mongoose.Schema.Types.ObjectId, required: true },
  selectedIndex: { type: Number, default: null },
  isCorrect:     { type: Boolean, default: false },
  marksAwarded:  { type: Number, default: 0 },
}, { _id: false });

const quizAttemptSchema = new mongoose.Schema({
  quizId:      { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
  studentId:   { type: String, required: true, index: true },
  attemptNo:   { type: Number, required: true, min: 1 },
  startedAt:   { type: Date, default: Date.now },
  deadline:    { type: Date, default: null },  // startedAt + time limit (capped by quiz.closesAt)
  submittedAt: { type: Date, default: null },
  answers:     { type: [answerSchema], default: [] },
  score:       { type: Number, default: 0 },
  totalMarks:  { type: Number, default: 0 },
  status:      { type: String, enum: ['IN_PROGRESS', 'SUBMITTED', 'EXPIRED'], default: 'IN_PROGRESS' },
}, { timestamps: true });

quizAttemptSchema.index({ quizId: 1, studentId: 1, attemptNo: 1 }, { unique: true });

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);
