'use strict';

const express = require('express');
const router = express.Router();
const controller = require('../controllers/GradeController');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const v = require('../validators/grading.validator');

// Gateway exposes this router as /api/v1/grades/* (service mount: /api/v1/grading).
router.use(authenticate);

router.get('/transcript', controller.getTranscript);
router.get('/transcript/:studentId', requireRole('ADMIN', 'FACULTY', 'SUPER_ADMIN'), controller.getTranscript);
router.get('/student/:studentId/gpa', validate(v.gpaSchema), controller.getGpa);

router.get('/grades', controller.getGrades);
router.post('/grades', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.submitGradeSchema), controller.submit);
router.post('/grades/publish', requireRole('ADMIN', 'SUPER_ADMIN'), validate(v.publishSchema), controller.publish);
router.patch('/grades/:id', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.updateGradeSchema), controller.updateGrade);

// Section gradebook
router.get('/sections/:sectionId', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.sectionSchema), controller.getSectionGrades);
router.post('/bulk', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.bulkSchema), controller.submitBulk);

// Appeals
router.post('/appeals', requireRole('STUDENT'), validate(v.appealSchema), controller.appeal);
router.get('/appeals', controller.getAppeals);
router.patch('/appeals/:id/resolve', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.resolveAppealSchema), controller.resolveAppeal);

module.exports = router;
