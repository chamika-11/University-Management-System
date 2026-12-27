'use strict';

const User = require('../models/User.model');
const roleRepo = require('../repositories/role.repository');
const authService = require('./AuthService');
const env = require('../config/env');
const logger = require('../utils/logger');

/**
 * Creates the first SUPER_ADMIN on a fresh database so someone can log in to the
 * admin portal (public sign-up only creates students). Runs at startup; it does
 * nothing once any SUPER_ADMIN exists or when the bootstrap env vars are unset.
 */
async function ensureSuperAdmin() {
  const email = env.BOOTSTRAP_ADMIN_EMAIL;
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password) {
    logger.info('[Bootstrap] BOOTSTRAP_ADMIN_EMAIL/PASSWORD not set — skipping super admin bootstrap');
    return;
  }

  const superRole = await roleRepo.findByName('SUPER_ADMIN');
  if (!superRole) return;
  if (await User.exists({ roleId: superRole._id })) return;

  await authService.register({
    email,
    password,
    profileType: 'ADMIN',
    roleName: 'SUPER_ADMIN',
    firstName: 'System',
    lastName: 'Administrator',
  });
  logger.info(`[Bootstrap] Created initial SUPER_ADMIN account ${email}`);
}

module.exports = { ensureSuperAdmin };
