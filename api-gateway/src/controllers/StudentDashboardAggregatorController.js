const RequestAggregationService = require('../services/RequestAggregationService');
const ResponseCachingService = require('../services/ResponseCachingService');
const logger = require('../services/LoggerService');

class StudentDashboardAggregatorController {
  /** GET /api/v1/bff/student/dashboard */
  static async getDashboard(req, res, next) {
    const userId = req.user.id;
    try {
      const result = await ResponseCachingService.cache(`student:dashboard:${userId}`, 30, () =>
        RequestAggregationService.aggregate([
          { key: 'profile',       path: '/api/v1/users/profile/me' },
          { key: 'enrollments',   path: `/api/v1/enrollments/student/${userId}` },
          { key: 'gpa',           path: `/api/v1/grades/student/${userId}/gpa` },
          { key: 'attendance',    path: `/api/v1/attendance/student/${userId}/summary` },
          { key: 'finances',      path: `/api/v1/finance/invoices/student/${userId}` },
          { key: 'notifications', path: '/api/v1/notifications/unread-count' },
        ], req.user)
      );
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/bff/student/timetable
   * Composes the weekly timetable: my confirmed enrollments -> each section's schedules.
   */
  static async getTimetable(req, res, next) {
    const userId = req.user.id;
    try {
      const result = await ResponseCachingService.cache(`student:timetable:${userId}`, 60, async () => {
        const first = await RequestAggregationService.aggregate(
          [{ key: 'enrollments', path: `/api/v1/enrollments/student/${userId}`, params: { status: 'CONFIRMED' } }],
          req.user
        );
        if (first.status !== 'ok') return { status: 'degraded', data: { schedules: [] }, errors: first.errors };

        const enrollments = first.data.enrollments?.data?.enrollments || [];
        const sections = enrollments
          .map((e) => (e.sectionId && typeof e.sectionId === 'object' ? e.sectionId : { _id: e.sectionId }))
          .filter((s) => s && s._id);

        const second = await RequestAggregationService.aggregate(
          sections.map((s) => ({ key: String(s._id), path: `/api/v1/timetable/schedules/section/${s._id}` })),
          req.user
        );

        const schedules = sections.flatMap((section) => {
          const body = second.data[String(section._id)];
          const list = body?.data?.schedules || [];
          return list.map((schedule) => ({ ...schedule, section }));
        });

        return { status: second.status, data: { schedules }, errors: second.errors };
      });
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      logger.error(`[BFF] student timetable failed: ${err.message}`);
      next(err);
    }
  }
}

module.exports = StudentDashboardAggregatorController;
