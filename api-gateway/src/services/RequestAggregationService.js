const axios = require('axios');
const env = require('../config/env');
const ServiceDiscoveryService = require('./ServiceDiscoveryService');
const PathMappingService = require('./PathMappingService');
const logger = require('./LoggerService');

class RequestAggregationService {
  /**
   * Headers services need to authenticate a BFF fan-out call. Services trust
   * x-user-* headers (they never see the JWT), so the BFF must send them itself.
   */
  static identityHeaders(user) {
    const headers = {
      'x-user-id': user.id,
      'x-user-role': user.role,
    };
    if (user.email) headers['x-user-email'] = user.email;
    if (env.INTERNAL_SECRET) headers['x-internal-secret'] = env.INTERNAL_SECRET;
    return headers;
  }

  /**
   * Calls several services in parallel and merges the results.
   *
   * Each request gives a *gateway* path (e.g. /api/v1/grades/student/:id/gpa);
   * the target service and its internal path are resolved from routes.config.js.
   * A failing call never fails the whole response: it is reported under
   * `errors[key]` and the overall status becomes "degraded".
   *
   * @param {Array<{key:string, path:string, method?:string, params?:object}>} requests
   * @param {{id:string, role:string, email?:string}} user  authenticated caller
   */
  static async aggregate(requests, user) {
    const headers = this.identityHeaders(user);

    const calls = requests.map(async ({ key, path, method = 'GET', params = {} }) => {
      try {
        const { route, servicePath } = PathMappingService.resolve(path);
        const baseUrl = ServiceDiscoveryService.getUrl(route.serviceName);
        const res = await axios({ method, url: `${baseUrl}${servicePath}`, params, headers, timeout: 4000 });
        return { key, ok: true, data: res.data };
      } catch (err) {
        return { key, ok: false, reason: err.response?.data?.message || err.message || 'Service unavailable' };
      }
    });

    const results = await Promise.all(calls);
    const data = {};
    const errors = {};

    for (const item of results) {
      if (item.ok) {
        data[item.key] = item.data;
      } else {
        errors[item.key] = item.reason;
        logger.warn(`[Aggregator] "${item.key}" failed: ${item.reason}`);
      }
    }

    const status = Object.keys(errors).length === 0 ? 'ok' : 'degraded';
    return { status, data, errors };
  }
}

module.exports = RequestAggregationService;
