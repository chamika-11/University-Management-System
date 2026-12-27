'use strict';

const Grade = require('../models/Grade.model');
const Transcript = require('../models/Transcript.model');
const publisher = require('../events/publisher');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

// Industry-grade GPA letter grade points scale mapping
const GRADE_SCALE = {
  'A+': 10, 'A': 9, 'B+': 8, 'B': 7, 'C+': 6, 'C': 5, 'D': 4, 'F': 0
};

class GradeCalculationService {
  _calculateLetterGrade(marks) {
    if (marks >= 90) return 'A+';
    if (marks >= 80) return 'A';
    if (marks >= 70) return 'B+';
    if (marks >= 60) return 'B';
    if (marks >= 50) return 'C+';
    if (marks >= 40) return 'C';
    if (marks >= 35) return 'D';
    return 'F';
  }

  /**
   * Submits/records a grade for a student in a course section.
   * A grade that is already published cannot be overwritten here: changes to
   * published grades go through the appeal process.
   */
  async submitGrade({ studentId, sectionId, semesterId, courseId, marks, gradedBy }) {
    const letterGrade = this._calculateLetterGrade(marks);
    const gradePoints = GRADE_SCALE[letterGrade];

    const existing = await Grade.findOne({ studentId, courseId });
    if (existing && existing.isPublished) {
      throw AppError.conflict('This grade is already published; use a grade appeal to change it', 'GRADE_PUBLISHED');
    }

    const grade = await Grade.findOneAndUpdate(
      { studentId, courseId },
      { $set: { sectionId, semesterId, marks, letterGrade, gradePoints, gradedBy, isPublished: false } },
      { upsert: true, new: true }
    );

    logger.info('[GradingService] Grade recorded (unpublished)', { studentId, courseId, letterGrade });
    return grade;
  }

  /**
   * Records many grades for one section. Each row succeeds or fails on its own
   * (e.g. a published grade is reported, not overwritten).
   */
  async submitBulk({ sectionId, semesterId, courseId, grades, gradedBy }) {
    const saved = [];
    const errors = [];
    for (const row of grades) {
      try {
        saved.push(await this.submitGrade({ studentId: row.studentId, sectionId, semesterId, courseId, marks: row.marks, gradedBy }));
      } catch (err) {
        errors.push({ studentId: row.studentId, code: err.code || 'ERROR', message: err.message });
      }
    }
    return { saved, errors };
  }

  /** Edits the marks of an unpublished grade (letter grade and points are recomputed). */
  async updateGrade(id, marks, gradedBy) {
    const grade = await Grade.findById(id);
    if (!grade) throw AppError.notFound('Grade');
    if (grade.isPublished) throw AppError.conflict('Published grades cannot be edited; use a grade appeal', 'GRADE_PUBLISHED');
    grade.marks = marks;
    grade.letterGrade = this._calculateLetterGrade(marks);
    grade.gradePoints = GRADE_SCALE[grade.letterGrade];
    grade.gradedBy = gradedBy;
    await grade.save();
    return grade;
  }

  /** Changes a published grade as the outcome of an accepted appeal, then recalculates GPA. */
  async regradePublished(gradeId, marks, gradedBy) {
    const grade = await Grade.findById(gradeId);
    if (!grade) throw AppError.notFound('Grade');
    grade.marks = marks;
    grade.letterGrade = this._calculateLetterGrade(marks);
    grade.gradePoints = GRADE_SCALE[grade.letterGrade];
    grade.gradedBy = gradedBy;
    await grade.save();
    if (grade.isPublished) await this.recalculateStudentTranscript(grade.studentId);
    return grade;
  }

  /** CGPA and per-semester GPA; zeros when nothing is published yet. */
  async getGpaSummary(studentId) {
    const transcript = await Transcript.findOne({ studentId });
    if (!transcript) return { studentId, cgpa: 0, totalCredits: 0, semesters: [], scale: 10 };
    return {
      studentId,
      cgpa: transcript.cgpa,
      totalCredits: transcript.totalCredits,
      semesters: transcript.gpaRecords.map((r) => ({ semesterId: r.semesterId, sgpa: r.sgpa, creditsEarned: r.creditsEarned })),
      scale: 10,
    };
  }

  /**
   * Publishes grades and computes new semester SGPA and cumulative CGPA.
   */
  async publishGrades(semesterId) {
    const unpublished = await Grade.find({ semesterId, isPublished: false });
    if (!unpublished.length) return { message: 'No unpublished grades found for this semester' };

    // Mark as published
    await Grade.updateMany({ semesterId, isPublished: false }, { $set: { isPublished: true, publishedAt: new Date() } });

    // Extract unique students
    const studentIds = [...new Set(unpublished.map(g => g.studentId))];

    for (const studentId of studentIds) {
      await this.recalculateStudentTranscript(studentId);
    }

    logger.info('[GradingService] Grades published and GPA/CGPA recalculation triggered', { semesterId, studentCount: studentIds.length });
    return { message: `Published grades for ${studentIds.length} students` };
  }

  /**
   * Recalculates SGPA for all semesters and cumulative CGPA.
   */
  async recalculateStudentTranscript(studentId) {
    const grades = await Grade.find({ studentId, isPublished: true });
    if (!grades.length) return;

    // Group grades by semester
    const semGroup = {};
    grades.forEach(g => {
      if (!semGroup[g.semesterId]) semGroup[g.semesterId] = [];
      semGroup[g.semesterId].push(g);
    });

    const gpaRecords = [];
    let cumulativePoints = 0;
    let cumulativeCredits = 0;

    // Calculate SGPA for each semester (assumes standard 3 credits per course for this demo)
    const COURSE_CREDIT = 3; 

    for (const [semesterId, list] of Object.entries(semGroup)) {
      let totalPoints = 0;
      let totalCredits = 0;

      list.forEach(g => {
        totalPoints += g.gradePoints * COURSE_CREDIT;
        totalCredits += COURSE_CREDIT;
      });

      const sgpa = parseFloat((totalPoints / totalCredits).toFixed(2));
      gpaRecords.push({ semesterId, sgpa, creditsEarned: totalCredits });

      cumulativePoints += totalPoints;
      cumulativeCredits += totalCredits;
    }

    const cgpa = parseFloat((cumulativePoints / cumulativeCredits).toFixed(2));

    const transcript = await Transcript.findOneAndUpdate(
      { studentId },
      { $set: { gpaRecords, cgpa, totalCredits: cumulativeCredits, isVerified: true } },
      { upsert: true, new: true }
    );

    // Notify user-service about CGPA update
    await publisher.publish('grading.events', {
      eventType: 'grading.grade_published',
      payload: { studentId, cgpa, totalCredits: cumulativeCredits },
    });

    // Check if degree completion detected (e.g. total credits >= 120)
    if (cumulativeCredits >= 120 && cgpa >= 2.0) {
      await publisher.publish('academic.events', {
        eventType: 'academic.degree_completion_detected',
        payload: { studentId, cgpa, totalCredits: cumulativeCredits },
      });
    }

    logger.debug('[GradingService] Recalculated transcript details', { studentId, cgpa, totalCredits: cumulativeCredits });
    return transcript;
  }
}

module.exports = new GradeCalculationService();
