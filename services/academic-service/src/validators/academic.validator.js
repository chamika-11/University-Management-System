'use strict';

const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const date = z.coerce.date();

exports.studentEnrollmentsSchema = z.object({
  params: z.object({ studentId: z.string().min(1) }),
  query: z.object({
    semesterId: objectId.optional(),
    status: z.enum(['PENDING', 'CONFIRMED', 'WAITLISTED', 'DROPPED', 'COMPLETED', 'FAILED']).optional(),
  }),
});

exports.mySectionsSchema = z.object({
  query: z.object({ semesterId: objectId.optional(), all: z.enum(['true', 'false']).optional() }),
});

exports.sectionIdSchema = z.object({ params: z.object({ sectionId: objectId }) });

exports.updateSemesterSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    name: z.string().min(1).max(100).trim().optional(),
    startDate: date.optional(),
    endDate: date.optional(),
    status: z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED', 'ARCHIVED']).optional(),
    enrollmentOpenDate: date.optional(),
    enrollmentCloseDate: date.optional(),
  }).refine((b) => Object.keys(b).length > 0, 'Nothing to update'),
});

exports.updateProgramSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    name: z.string().min(1).max(200).trim().optional(),
    degreeType: z.enum(['BACHELOR', 'MASTER', 'DOCTORATE', 'DIPLOMA', 'CERTIFICATE']).optional(),
    durationYears: z.number().int().min(1).max(10).optional(),
    totalCredits: z.number().int().min(1).optional(),
    description: z.string().max(5000).optional(),
    isActive: z.boolean().optional(),
  }).refine((b) => Object.keys(b).length > 0, 'Nothing to update'),
});

exports.listWindowsSchema = z.object({
  query: z.object({ semesterId: objectId.optional(), activeOnly: z.enum(['true', 'false']).optional() }),
});

exports.createWindowSchema = z.object({
  body: z.object({
    semesterId: objectId,
    openDate: date,
    closeDate: date,
    type: z.enum(['REGULAR', 'LATE', 'ADD_DROP']).optional(),
    eligibleGroups: z.array(z.string()).optional(),
  }).refine((b) => b.closeDate > b.openDate, { message: 'closeDate must be after openDate', path: ['closeDate'] }),
});

exports.windowIdSchema = z.object({ params: z.object({ id: objectId }) });
