'use strict';

const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const marks = z.number().min(0).max(100);

exports.submitGradeSchema = z.object({
  body: z.object({ studentId: z.string().min(1), sectionId: objectId, semesterId: z.string().min(1), courseId: z.string().min(1), marks }),
});
exports.bulkSchema = z.object({
  body: z.object({
    sectionId: objectId,
    semesterId: z.string().min(1),
    courseId: z.string().min(1),
    grades: z.array(z.object({ studentId: z.string().min(1), marks })).min(1).max(500),
  }),
});
exports.updateGradeSchema = z.object({ params: z.object({ id: objectId }), body: z.object({ marks }) });
exports.sectionSchema = z.object({ params: z.object({ sectionId: objectId }) });
exports.gpaSchema = z.object({ params: z.object({ studentId: z.string().min(1) }) });
exports.publishSchema = z.object({ body: z.object({ semesterId: z.string().min(1) }) });
exports.appealSchema = z.object({ body: z.object({ gradeId: objectId, reason: z.string().min(10).max(5000) }) });
exports.resolveAppealSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'REJECTED']),
    facultyNotes: z.string().max(5000).optional(),
    newMarks: marks.optional(),
  }),
});
