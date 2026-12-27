const { createProxyMiddleware, fixRequestBody } = require('http-proxy-middleware');
const env = require('../config/env');
const CircuitBreakerService = require('../services/CircuitBreakerService');
const logger = require('../services/LoggerService');
const PathMappingService = require('../services/PathMappingService');

class ProxyController {
  static createProxy(route) {
    const { serviceName, target, path: routePath } = route;

    return createProxyMiddleware({
      target,
      changeOrigin: true,
      // Express strips the mount path from req.url when proxies are mounted with
      // router.use(path, ...). Services mount their routers under the full
      // /api/v1/... prefix, so rebuild it from the original URL (applying rewriteTo).
      pathRewrite: (path, req) => PathMappingService.toServicePath(route, req.originalUrl),
      on: {
        proxyReq: (proxyReq, req, res) => {
          // Inject correlation/request IDs
          proxyReq.setHeader('x-request-id', req.id || '');

          // Never trust identity headers sent by the client; only the gateway sets them.
          ['x-user-id', 'x-user-role', 'x-user-email', 'x-internal-secret'].forEach((h) => proxyReq.removeHeader(h));
          if (env.INTERNAL_SECRET) proxyReq.setHeader('x-internal-secret', env.INTERNAL_SECRET);

          if (req.user) {
            proxyReq.setHeader('x-user-id', req.user.id);
            proxyReq.setHeader('x-user-role', req.user.role);
            if (req.user.email) proxyReq.setHeader('x-user-email', req.user.email);
          }

          // express.json() consumed the body stream; re-send it to the service.
          fixRequestBody(proxyReq, req);
          logger.debug(`Proxying request: ${req.method} ${req.originalUrl} -> ${target}`);
        },
        proxyRes: (proxyRes, req, res) => {
          // Feed the outcome into the circuit breaker: only gateway-level upstream
          // failures (502/503/504) count; 4xx and other 5xx are application errors.
          if ([502, 503, 504].includes(proxyRes.statusCode)) {
            CircuitBreakerService.recordFailure(serviceName);
          } else {
            CircuitBreakerService.recordSuccess(serviceName);
          }
        },
        error: (err, req, res) => {
          logger.error(`Proxy error connecting to service "${serviceName}": ${err.message}`);
          
          CircuitBreakerService.recordFailure(serviceName, err);

          if (res.headersSent) return;
          res.status(502).json({
            success: false,
            code: 'BAD_GATEWAY',
            message: `Could not connect to service "${serviceName}". Please check if the service is running.`,
          });
        }
      }
    });
  }
}

module.exports = ProxyController;
