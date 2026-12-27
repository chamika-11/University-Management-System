const routesConfig = require('../config/routes.config');

/**
 * Translates gateway URLs (/api/v1/grades/...) into the URL a service
 * actually serves (/api/v1/grading/...), using the rewriteTo entries in
 * routes.config.js. Shared by the proxy and the BFF aggregator so both
 * address services the same way.
 */
class PathMappingService {
  static toServicePath(route, originalUrl) {
    if (route.stripPrefix) return originalUrl.slice(route.path.length) || '/';
    if (!route.rewriteTo) return originalUrl;
    return route.rewriteTo + originalUrl.slice(route.path.length);
  }

  /** Finds the route whose prefix matches a gateway URL (first match wins, like Express). */
  static resolve(gatewayUrl) {
    const route = routesConfig.find(
      (r) => gatewayUrl === r.path || gatewayUrl.startsWith(`${r.path}/`) || gatewayUrl.startsWith(`${r.path}?`)
    );
    if (!route) throw new Error(`[PathMapping] No gateway route matches "${gatewayUrl}"`);
    return { route, servicePath: this.toServicePath(route, gatewayUrl) };
  }
}

module.exports = PathMappingService;
