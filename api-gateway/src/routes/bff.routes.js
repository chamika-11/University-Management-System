const express = require('express');
const authVerify = require('../middlewares/authVerify.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const StudentDashboardAggregatorController = require('../controllers/StudentDashboardAggregatorController');
const FacultyDashboardAggregatorController = require('../controllers/FacultyDashboardAggregatorController');
const AdminDashboardAggregatorController = require('../controllers/AdminDashboardAggregatorController');

const router = express.Router();

// Role names match the JWT `role` claim issued by user-service (uppercase).
router.get('/student/dashboard', authVerify, requireRole('STUDENT'), StudentDashboardAggregatorController.getDashboard);
router.get('/student/timetable', authVerify, requireRole('STUDENT'), StudentDashboardAggregatorController.getTimetable);
router.get('/faculty/dashboard', authVerify, requireRole('FACULTY'), FacultyDashboardAggregatorController.getDashboard);
router.get('/admin/dashboard',   authVerify, requireRole('ADMIN', 'SUPER_ADMIN', 'STAFF'), AdminDashboardAggregatorController.getDashboard);

module.exports = router;
