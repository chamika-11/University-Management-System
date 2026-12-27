const RequestAggregationService = require('../services/RequestAggregationService');
const ResponseCachingService = require('../services/ResponseCachingService');

class FacultyDashboardAggregatorController {
  /** GET /api/v1/bff/faculty/dashboard */
  static async getDashboard(req, res, next) {
    const userId = req.user.id;
    try {
      const result = await ResponseCachingService.cache(`faculty:dashboard:${userId}`, 30, () =>
        RequestAggregationService.aggregate([
          { key: 'profile',        path: '/api/v1/users/profile/me' },
          { key: 'sections',       path: '/api/v1/academics/sections/mine' },
          { key: 'schedule',       path: `/api/v1/timetable/faculty/${userId}` },
          { key: 'pendingGrading', path: '/api/v1/assessments/pending-grading', params: { limit: 10 } },
          { key: 'notifications',  path: '/api/v1/notifications/unread-count' },
        ], req.user)
      );
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = FacultyDashboardAggregatorController;
