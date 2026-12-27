const AuthVerificationService = require('../services/AuthVerificationService');

/**
 * For public routes (e.g. /api/v1/auth): if a valid Bearer token is present,
 * attach req.user so protected sub-routes such as /auth/me and /auth/mfa/*
 * receive an identity. Missing or invalid tokens are ignored, never rejected —
 * the downstream service decides whether the route needs authentication.
 * (Ignoring invalid tokens matters for /auth/refresh, which clients call with
 * an already-expired access token still attached.)
 */
module.exports = function optionalAuth(req, res, next) {
  try {
    if (req.headers.authorization) {
      const token = AuthVerificationService.extractToken(req.headers.authorization);
      const decoded = AuthVerificationService.verify(token);
      req.user = {
        id: decoded.sub || decoded.id,
        role: decoded.role,
        permissions: decoded.permissions || [],
        email: decoded.email,
      };
    }
  } catch (_) {
    req.user = undefined;
  }
  next();
};
