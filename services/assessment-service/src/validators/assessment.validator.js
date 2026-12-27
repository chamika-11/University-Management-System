'use strict';

const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const idParam = z.object({ id: objectId });
const pageQuery = {
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
};
const nonEmpty = (schema) => schema.refine((b) => Object.keys(b).length > 0, 'Nothing to update');

exports.createAssignmentSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200).trim(),
    description: z.string().min(1).max(20000),
    sectionId: objectId,
    dueDate: z.coerce.date(),
    maxMarks: z.number().positive(),
  }),
});
exports.listSchema = z.object({ query: z.object({ sectionId: objectId.optional(), ...pageQuery }) });
exports.idSchema = z.object({ params: idParam });
exports.updateAssignmentSchema = z.object({
  params: idParam,
  body: nonEmpty(z.object({
    title: z.string().min(1).max(200).trim().optional(),
    description: z.string().min(1).max(20000).optional(),
    dueDate: z.coerce.date().optional(),
    maxMarks: z.number().positive().optional(),
  })),
});
exports.submitSchema = z.object({ params: idParam, body: z.object({ fileUrl: z.string().min(1).max(2000) }) });
exports.pageSchema = z.object({ query: z.object(pageQuery) });
exports.submissionsSchema = z.object({ params: idParam, query: z.object(pageQuery) });
exports.gradeSchema = z.object({
  params: z.object({ submissionId: objectId }),
  body: z.object({ marksObtained: z.number().min(0), feedback: z.string().max(10000).optional() }),
});

const question = z.object({
  text: z.string().min(1).max(5000),
  type: z.enum(['MCQ', 'TRUE_FALSE']).default('MCQ'),
  options: z.array(z.string().min(1).max(1000)).min(2).max(10),
  correctIndex: z.number().int().min(0),
  marks: z.number().min(0).default(1),
});
const quizFields = {
  title: z.string().min(1).max(200).trim(),
  description: z.string().max(5000).optional(),
  timeLimitMin: z.number().int().min(0).max(600).optional(),
  maxAttempts: z.number().int().min(1).max(20).optional(),
  opensAt: z.coerce.date().nullable().optional(),
  closesAt: z.coerce.date().nullable().optional(),
  questions: z.array(question).min(1).max(200),
  isPublished: z.boolean().optional(),
};
const windowOk = (b) => !(b.opensAt && b.closesAt) || b.closesAt > b.opensAt;

exports.createQuizSchema = z.object({
  body: z.object({ sectionId: objectId, ...quizFields }).refine(windowOk, { message: 'closesAt must be after opensAt', path: ['closesAt'] }),
});
exports.updateQuizSchema = z.object({
  params: idParam,
  body: nonEmpty(z.object(Object.fromEntries(Object.entries(quizFields).map(([k, s]) => [k, s.optional()]))))
    .refine(windowOk, { message: 'closesAt must be after opensAt', path: ['closesAt'] }),
});
exports.submitAttemptSchema = z.object({
  params: z.object({ attemptId: objectId }),
  body: z.object({
    answers: z.array(z.object({ questionId: objectId, selectedIndex: z.number().int().min(0).nullable() })).max(200),
  }),
});
exports.attemptsSchema = z.object({ params: idParam, query: z.object({ studentId: z.string().optional(), ...pageQuery }) });
