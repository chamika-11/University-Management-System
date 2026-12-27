'use strict';

const userRepo = require('../repositories/user.repository');
const auditRepo = require('../repositories/audit.repository');
const authService = require('../services/AuthService');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');

class UserController {
  getAll = asyncHandler(async (req, res) => {
    const { page, limit, profileType, status, search } = req.query;
    const filter = {};
    if (profileType) filter.profileType = profileType;
    if (status) filter.status = status;
    if (search) filter.email = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const result = await userRepo.findAll(filter, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  /** POST /users — admin-created account (any profile type) with its profile. */
  create = asyncHandler(async (req, res) => {
    if (req.body.profileType === 'ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      throw AppError.forbidden('Only a SUPER_ADMIN can create admin accounts', 'SUPER_ADMIN_REQUIRED');
    }
    const result = await authService.register({ ...req.body, createdBy: req.user.id });
    res.status(201).json({ success: true, data: result });
  });

  /** GET /users/:id/login-history — recent login attempts for one user. */
  loginHistory = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const result = await auditRepo.findByUser(req.params.id, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  getOne = asyncHandler(async (req, res) => {
    const user = await userRepo.findById(req.params.id);
    if (!user) throw AppError.notFound('User');
    res.status(200).json({ success: true, data: { user } });
  });

  update = asyncHandler(async (req, res) => {
    const data = pick(req.body, ['status', 'isEmailVerified']);
    const user = await userRepo.updateById(req.params.id, data);
    if (!user) throw AppError.notFound('User');
    res.status(200).json({ success: true, data: { user } });
  });

  delete = asyncHandler(async (req, res) => {
    const user = await userRepo.deleteById(req.params.id);
    if (!user) throw AppError.notFound('User');
    res.status(200).json({ success: true, data: { message: 'User deleted successfully' } });
  });

  lock = asyncHandler(async (req, res) => {
    const { durationMinutes = 60 } = req.body;
    const until = new Date(Date.now() + durationMinutes * 60 * 1000);
    const user = await userRepo.lockAccount(req.params.id, until);
    if (!user) throw AppError.notFound('User');
    res.status(200).json({ success: true, data: { message: `Account locked until ${until.toISOString()}` } });
  });

  unlock = asyncHandler(async (req, res) => {
    const user = await userRepo.unlockAccount(req.params.id);
    if (!user) throw AppError.notFound('User');
    res.status(200).json({ success: true, data: { message: 'Account unlocked successfully' } });
  });
}

module.exports = new UserController();
