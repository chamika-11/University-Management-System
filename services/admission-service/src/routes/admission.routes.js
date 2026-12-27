'use strict';

const express = require('express');
const router = express.Router();
const controller = require('../controllers/ApplicationController');
const authenticate = require('../middlewares/auth.middleware');
const optionalAuth = require('../middlewares/optionalAuth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const { submitApplicationSchema, uploadDocsSchema, evaluateSchema, acceptOfferSchema } = require('../validators/admission.validator');

// Applicant routes: work with or without an account. Applicants who are not
// logged in prove ownership with the email on the application (see controller).
router.post('/applications',               optionalAuth, validate(submitApplicationSchema), controller.submit);
router.post('/applications/:id/documents', optionalAuth, validate(uploadDocsSchema),        controller.uploadDocs);
router.post('/applications/:id/accept',    optionalAuth, validate(acceptOfferSchema),       controller.acceptOffer);

// Protected staff/admin routes
router.use(authenticate);

router.get('/stats/summary',            requireRole('ADMIN', 'STAFF', 'SUPER_ADMIN'), controller.getStatsSummary);
router.get('/applications/mine',        controller.getMine); // before /applications/:id
router.get('/applications',             requireRole('ADMIN', 'STAFF', 'SUPER_ADMIN'), controller.getAll);
router.get('/applications/:id',                                                        controller.getOne);
router.post('/applications/:id/evaluate', requireRole('ADMIN', 'STAFF', 'SUPER_ADMIN'), validate(evaluateSchema), controller.evaluate);
router.post('/applications/:id/offer',    requireRole('ADMIN', 'STAFF', 'SUPER_ADMIN'), controller.generateOffer);
router.post('/applications/:id/confirm',  requireRole('ADMIN', 'STAFF', 'SUPER_ADMIN'), controller.confirm);

router.post('/cycles',                  requireRole('ADMIN', 'SUPER_ADMIN'), controller.createCycle);
router.get('/cycles',                                                                controller.getCycles);

module.exports = router;
