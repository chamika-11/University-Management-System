'use strict';

const { z } = require('zod');

exports.submitApplicationSchema = z.object({
  body: z.object({
    email: z.string().email().toLowerCase(),
    firstName: z.string().min(1).max(100).trim(),
    lastName: z.string().min(1).max(100).trim(),
    phone: z.string().optional(),
    programId: z.string().min(1),
    cycleCode: z.string().optional(),
  }),
});

// Anonymous applicants must send the application's email; logged-in ones need not.
exports.acceptOfferSchema = z.object({
  body: z.object({ email: z.string().email().toLowerCase().optional() }).optional().default({}),
});

exports.uploadDocsSchema = z.object({
  body: z.object({
    email: z.string().email().toLowerCase().optional(),
    documents: z.array(
      z.object({
        docType: z.string().min(1),
        fileUrl: z.string().url(),
      })
    ).min(1),
  }),
});

exports.evaluateSchema = z.object({
  body: z.object({
    meritScore: z.number().min(0).max(100),
  }),
});
