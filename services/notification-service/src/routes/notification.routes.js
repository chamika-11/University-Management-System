'use strict';

const express = require('express');
const router = express.Router();
const NotificationLog = require('../models/NotificationLog.model');
const NotificationTemplate = require('../models/NotificationTemplate.model');
const UserPreference = require('../models/UserPreference.model');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const asyncHandler = require('../utils/asyncHandler');
const dispatcher = require('../services/NotificationDispatchService');
const paginate = require('../utils/paginate');
const AppError = require('../utils/AppError');

router.use(authenticate);

// My notifications
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, unread } = req.query;
  const filter = { recipientId: req.user.id };
  if (unread === 'true') filter.readAt = null;
  const result = await paginate(NotificationLog, filter, { page, limit, sort: { createdAt: -1 } });
  res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
}));

// Unread badge count (bell icon)
router.get('/unread-count', asyncHandler(async (req, res) => {
  const count = await NotificationLog.countDocuments({ recipientId: req.user.id, readAt: null });
  res.status(200).json({ success: true, data: { count } });
}));

// Mark everything as read
router.post('/read-all', asyncHandler(async (req, res) => {
  const result = await NotificationLog.updateMany({ recipientId: req.user.id, readAt: null }, { $set: { readAt: new Date() } });
  res.status(200).json({ success: true, data: { updated: result.modifiedCount } });
}));

// Mark one as read (owner only; another user's id is reported as not found)
router.patch('/:id/read', asyncHandler(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw AppError.badRequest('Invalid notification id', 'INVALID_ID');
  const notification = await NotificationLog.findOneAndUpdate(
    { _id: req.params.id, recipientId: req.user.id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) throw AppError.notFound('Notification');
  res.status(200).json({ success: true, data: { notification } });
}));

// Get my notification preferences (defaults apply until saved)
router.get('/preferences', asyncHandler(async (req, res) => {
  const pref = await UserPreference.findOne({ userId: req.user.id }) || { channels: { email: true, sms: false, push: true }, mutedTopics: [] };
  res.status(200).json({ success: true, data: { preferences: pref } });
}));

// Update my notification preferences: channels, muted topics, quiet hours
router.put('/preferences', asyncHandler(async (req, res) => {
  // Only preference fields may be set; never userId or other document fields.
  const update = {};
  for (const key of ['channels', 'mutedTopics', 'quietHours']) {
    if (req.body?.[key] !== undefined) update[key] = req.body[key];
  }
  const pref = await UserPreference.findOneAndUpdate(
    { userId: req.user.id },
    { $set: update },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(200).json({ success: true, data: { preferences: pref } });
}));

// List notification templates
router.get('/templates', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const templates = await NotificationTemplate.find().sort({ slug: 1 });
  res.status(200).json({ success: true, data: { templates } });
}));

// Create a notification template
router.post('/templates', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const template = await NotificationTemplate.create(req.body);
  res.status(201).json({ success: true, data: { template } });
}));

// Edit a notification template
router.patch('/templates/:id', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const template = await NotificationTemplate.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
  res.status(200).json({ success: true, data: { template } });
}));

// Send a notification manually from a template
router.post('/send', requireRole('ADMIN', 'SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const { templateSlug, recipientId, recipientEmail, variables } = req.body;
  await dispatcher.dispatch({ templateSlug, recipientId, recipientEmail, variables });
  res.status(200).json({ success: true, data: { message: 'Notification dispatched' } });
}));

module.exports = router;
