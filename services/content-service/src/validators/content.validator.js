'use strict';

const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const idParam = z.object({ id: objectId });
const CONTENT_TYPES = ['TEXT', 'VIDEO', 'DOCUMENT', 'QUIZ'];
const nonEmpty = (schema) => schema.refine((b) => Object.keys(b).length > 0, 'Nothing to update');

exports.createModuleSchema = z.object({
  body: z.object({
    courseId: z.string().min(1),
    title: z.string().min(1).max(200).trim(),
    description: z.string().max(5000).optional(),
    order: z.number().int().min(0).optional(),
  }),
});
exports.listModulesSchema = z.object({ query: z.object({ courseId: z.string().min(1, 'courseId is required') }) });
exports.moduleIdSchema = z.object({ params: idParam });
exports.updateModuleSchema = z.object({
  params: idParam,
  body: nonEmpty(z.object({
    title: z.string().min(1).max(200).trim().optional(),
    description: z.string().max(5000).optional(),
    order: z.number().int().min(0).optional(),
  })),
});

exports.createLessonSchema = z.object({
  body: z.object({
    moduleId: objectId,
    title: z.string().min(1).max(200).trim(),
    content: z.string().max(100000).optional(),
    contentType: z.enum(CONTENT_TYPES).optional(),
    fileUrl: z.string().url().nullable().optional(),
    durationMin: z.number().int().min(0).optional(),
    order: z.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  }),
});
exports.moduleLessonsSchema = z.object({ params: z.object({ moduleId: objectId }) });
exports.lessonIdSchema = z.object({ params: idParam });
exports.updateLessonSchema = z.object({
  params: idParam,
  body: nonEmpty(z.object({
    title: z.string().min(1).max(200).trim().optional(),
    content: z.string().max(100000).optional(),
    contentType: z.enum(CONTENT_TYPES).optional(),
    fileUrl: z.string().url().nullable().optional(),
    durationMin: z.number().int().min(0).optional(),
    order: z.number().int().min(0).optional(),
  })),
});
exports.publishLessonSchema = z.object({
  params: idParam,
  body: z.object({ isPublished: z.boolean().optional() }).optional().default({}),
});

exports.courseProgressSchema = z.object({ params: z.object({ courseId: z.string().min(1) }) });
exports.classProgressSchema = z.object({
  params: z.object({ courseId: z.string().min(1) }),
  query: z.object({ sectionId: objectId.optional() }),
});

exports.createAnnouncementSchema = z.object({
  body: z.object({
    sectionId: objectId,
    courseId: z.string().optional(),
    title: z.string().min(1).max(200).trim(),
    body: z.string().min(1).max(20000),
    isPinned: z.boolean().optional(),
  }),
});
exports.sectionAnnouncementsSchema = z.object({
  params: z.object({ sectionId: objectId }),
  query: z.object({ page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().max(100).optional() }),
});
exports.announcementIdSchema = z.object({ params: idParam });

exports.scheduleSessionSchema = z.object({
  body: z.object({
    sectionId: objectId,
    title: z.string().min(1).max(200).trim(),
    description: z.string().max(5000).optional(),
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
    meetingLink: z.string().url().optional(),
  }).refine((b) => b.endTime > b.startTime, { message: 'endTime must be after startTime', path: ['endTime'] }),
});
exports.sessionIdSchema = z.object({ params: z.object({ sessionId: objectId }) });
