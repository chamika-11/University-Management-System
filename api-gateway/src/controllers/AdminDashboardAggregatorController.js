const RequestAggregationService = require('../services/RequestAggregationService');
const ResponseCachingService = require('../services/ResponseCachingService');

class AdminDashboardAggregatorController {
  /** GET /api/v1/bff/admin/dashboard */
  static async getDashboard(req, res, next) {
    const userId = req.user.id;
    try {
      // Admins get a shorter cache for near-real-time stats
      const result = await ResponseCachingService.cache(`admin:dashboard:${userId}`, 15, () =>
        RequestAggregationService.aggregate([
          { key: 'profile',         path: '/api/v1/auth/me' },
          { key: 'admissionsStats', path: '/api/v1/admissions/stats/summary' },
          { key: 'kpis',            path: '/api/v1/reports/kpis/summary' },
          { key: 'recentAudit',     path: '/api/v1/audit', params: { limit: 10 } },
          { key: 'notifications',   path: '/api/v1/notifications/unread-count' },
        ], req.user)
      );
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = AdminDashboardAggregatorController;
