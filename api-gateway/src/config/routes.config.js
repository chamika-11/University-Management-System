const env = require('./env');

/**
 * Gateway route table.
 * - path:      public prefix exposed to the portals
 * - rewriteTo: prefix the service actually mounts its router at, when it differs
 *              (e.g. gateway /api/v1/grades -> grading-service /api/v1/grading)
 * Order matters: more specific prefixes must come before shorter ones.
 */

module.exports = [
  {
    path: '/api/v1/auth',
    target: env.services.user,
    serviceName: 'user',
    public: true,
    stripPrefix: false,
  },
  {
    path: '/api/v1/media/public',
    rewriteTo: '/api/v1/documents',
    target: env.services.document,
    serviceName: 'document',
    public: true,
    stripPrefix: false,
  },
  {
    path: '/api/v1/users',
    target: env.services.user,
    serviceName: 'user',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/roles',
    target: env.services.user,
    serviceName: 'user',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/academics',
    target: env.services.academic,
    serviceName: 'academic',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/admissions',
    target: env.services.admission,
    serviceName: 'admission',
    // Applicants can apply before they have an account. The gateway attaches an
    // identity when a valid token is sent; admission-service guards staff routes.
    public: true,
    stripPrefix: false,
  },
  {
    path: '/api/v1/enrollments',
    target: env.services.academic,
    serviceName: 'academic',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/content',
    target: env.services.content,
    serviceName: 'content',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/assessments',
    target: env.services.assessment,
    serviceName: 'assessment',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/examinations',
    rewriteTo: '/api/v1/exams',
    target: env.services.examination,
    serviceName: 'examination',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/grades',
    rewriteTo: '/api/v1/grading',
    target: env.services.grading,
    serviceName: 'grading',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/attendance',
    rewriteTo: '/api/v1/timetable/attendance',
    target: env.services.timetable,
    serviceName: 'timetable',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/timetable',
    target: env.services.timetable,
    serviceName: 'timetable',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/finance',
    target: env.services.finance,
    serviceName: 'finance',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/library',
    target: env.services.library,
    serviceName: 'library',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/notifications',
    target: env.services.notification,
    serviceName: 'notification',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/forums',
    rewriteTo: '/api/v1/forum',
    target: env.services.forum,
    serviceName: 'forum',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/live-classes',
    rewriteTo: '/api/v1/content',
    target: env.services.content,
    serviceName: 'content',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/documents',
    target: env.services.document,
    serviceName: 'document',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/reports',
    rewriteTo: '/api/v1/reporting',
    target: env.services.reporting,
    serviceName: 'reporting',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/media',
    rewriteTo: '/api/v1/documents',
    target: env.services.document,
    serviceName: 'document',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/search',
    target: env.services.search,
    serviceName: 'search',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/audit',
    rewriteTo: '/api/v1/reporting/audit',
    target: env.services.reporting,
    serviceName: 'reporting',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/calendar',
    rewriteTo: '/api/v1/timetable',
    target: env.services.timetable,
    serviceName: 'timetable',
    public: false,
    stripPrefix: false,
  },
  {
    path: '/api/v1/ai',
    target: env.services.aiRag,
    serviceName: 'aiRag',
    public: false,
    stripPrefix: false,
  }
];
