'use strict';

/**
 * For applicant routes that also work without an account: attaches req.user
 * when the gateway forwarded an identity, otherwise continues anonymously.
 * The internal-secret check still applies so identities cannot be spoofed.
 */
const authenticate = require('./auth.middleware');

module.exports = (req, res, next) => {
  if (!req.headers['x-user-id']) return next();
  return authenticate(req, res, next);
};
