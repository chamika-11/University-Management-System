'use strict';

/**
 * Internal auth middleware for services (not API gateway).
 * Reads x-user-* headers injected by the gateway after JWT verification.
 * Services never verify JWT themselves — they trust gateway headers.
 *
 * When INTERNAL_SECRET is set, requests must also carry a matching
 * x-internal-secret header, so callers that bypass the gateway (direct
 * host-port access) cannot spoof identity headers.
 */
const crypto = require('crypto');
const AppError = require('../utils/AppError');

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const authenticate = (req, res, next) => {
  const expectedSecret = process.env.INTERNAL_SECRET;
  if (expectedSecret && !safeEqual(req.headers['x-internal-secret'] || '', expectedSecret)) {
    return next(AppError.unauthorized('Request did not come through the API Gateway.', 'INVALID_INTERNAL_SECRET'));
  }

  const userId = req.headers['x-user-id'];
  const userRole = req.headers['x-user-role'];

  if (!userId || !userRole) {
    return next(AppError.unauthorized('Missing authentication context. Route must go through API Gateway.', 'MISSING_AUTH_CONTEXT'));
  }

  req.user = {
    id: userId,
    role: userRole,
    email: req.headers['x-user-email'] || '',
  };

  next();
};

module.exports = authenticate;
