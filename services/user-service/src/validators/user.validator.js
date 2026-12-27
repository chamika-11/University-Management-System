'use strict';

const { z } = require('zod');

exports.updateUserSchema = z.object({
  body: z.object({
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
    isEmailVerified: z.boolean().optional(),
  }),
  params: z.object({ id: z.string().min(1) }),
});

exports.createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address').toLowerCase(),
    password: z.string().min(8).max(128),
    profileType: z.enum(['STUDENT', 'FACULTY', 'ADMIN', 'STAFF']),
    firstName: z.string().min(1).max(100).trim(),
    lastName: z.string().min(1).max(100).trim(),
  }),
});

exports.loginHistorySchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  query: z.object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
  }),
});

exports.listUsersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
    profileType: z.enum(['STUDENT', 'FACULTY', 'ADMIN', 'STAFF']).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION']).optional(),
    search: z.string().trim().min(1).max(100).optional(),   // case-insensitive match on email
  }),
});
