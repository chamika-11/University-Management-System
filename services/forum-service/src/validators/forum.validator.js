'use strict';

const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const CATEGORIES = ['ANNOUNCEMENT', 'GENERAL', 'ACADEMIC', 'HELP'];

exports.createPostSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(200).trim(),
    content: z.string().min(1).max(20000),
    category: z.enum(CATEGORIES).optional(),
    courseId: z.string().min(1).optional(), // academic-service Course id; omit for a campus-wide post
  }),
});

exports.updatePostSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    title: z.string().min(1).max(200).trim().optional(),
    content: z.string().min(1).max(20000).optional(),
    category: z.enum(CATEGORIES).optional(),
  }).refine((b) => Object.keys(b).length > 0, 'Nothing to update'),
});

exports.postIdSchema = z.object({ params: z.object({ id: objectId }) });

exports.createCommentSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ content: z.string().min(1).max(5000) }),
});
