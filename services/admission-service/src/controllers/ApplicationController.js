'use strict';

const appService = require('../services/ApplicationProcessingService');
const appRepo = require('../repositories/application.repository');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const mongoose = require('mongoose');
const Application = require('../models/Application.model');

const STAFF_ROLES = ['ADMIN', 'STAFF', 'SUPER_ADMIN'];

/**
 * Applicant actions are allowed for staff, for the logged-in applicant (same
 * user id or email), or anonymously when the request carries the application's
 * email address. Anything else gets a 404 so application ids cannot be probed.
 */
function assertApplicant(app, req) {
  const user = req.user;
  if (user && STAFF_ROLES.includes(user.role)) return;
  if (user && (app.applicantId === user.id || (user.email && app.email === user.email.toLowerCase()))) return;
  if (!user && req.body?.email && req.body.email === app.email) return;
  throw AppError.notFound('Application');
}

class ApplicationController {
  submit = asyncHandler(async (req, res) => {
    const applicantId = req.user?.id || 'APPLICANT-TEMP';
    const app = await appService.submitApplication({ ...req.body, applicantId });
    res.status(201).json({ success: true, data: { application: app } });
  });

  uploadDocs = asyncHandler(async (req, res) => {
    const existing = await appRepo.findApplicationById(req.params.id);
    if (!existing) throw AppError.notFound('Application');
    assertApplicant(existing, req);
    const app = await appService.uploadDocuments(req.params.id, req.body.documents);
    res.status(200).json({ success: true, data: { application: app } });
  });

  evaluate = asyncHandler(async (req, res) => {
    const app = await appService.evaluateEligibility(req.params.id, req.body.meritScore);
    res.status(200).json({ success: true, data: { application: app } });
  });

  generateOffer = asyncHandler(async (req, res) => {
    const app = await appService.generateOfferLetter(req.params.id);
    res.status(200).json({ success: true, data: { application: app } });
  });

  acceptOffer = asyncHandler(async (req, res) => {
    const existing = await appRepo.findApplicationById(req.params.id);
    if (!existing) throw AppError.notFound('Application');
    assertApplicant(existing, req);
    const app = await appService.acceptOffer(req.params.id);
    res.status(200).json({ success: true, data: { application: app } });
  });

  confirm = asyncHandler(async (req, res) => {
    const app = await appService.confirmAdmission(req.params.id);
    res.status(200).json({ success: true, data: { application: app } });
  });

  getOne = asyncHandler(async (req, res) => {
    const app = await appRepo.findApplicationById(req.params.id);
    if (!app) throw AppError.notFound('Application');
    assertApplicant(app, req);
    res.status(200).json({ success: true, data: { application: app } });
  });

  /** GET /applications/mine — applications filed under my user id or email. */
  getMine = asyncHandler(async (req, res) => {
    const or = [{ applicantId: req.user.id }];
    if (req.user.email) or.push({ email: req.user.email.toLowerCase() });
    const applications = await Application.find({ $or: or }).populate('cycleId').sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: { applications } });
  });

  /** GET /stats/summary — application counts by status for one cycle (default: the active one). */
  getStatsSummary = asyncHandler(async (req, res) => {
    let cycle;
    if (req.query.cycleId) {
      if (!mongoose.isValidObjectId(req.query.cycleId)) throw AppError.badRequest('Invalid cycleId', 'INVALID_ID');
      // aggregate() does not cast types, so the id must be an ObjectId here
      cycle = { _id: new mongoose.Types.ObjectId(req.query.cycleId) };
    } else {
      cycle = await appRepo.findActiveCycle();
    }
    const match = cycle ? { cycleId: cycle._id } : {};
    const rows = await Application.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
    const byStatus = Object.fromEntries(rows.map((r) => [r._id, r.count]));
    const total = rows.reduce((n, r) => n + r.count, 0);
    res.status(200).json({
      success: true,
      data: { cycleId: cycle?._id || null, cycleName: cycle?.name || null, total, byStatus },
    });
  });

  getAll = asyncHandler(async (req, res) => {
    const { page, limit, status } = req.query;
    const filter = status ? { status } : {};
    const result = await appRepo.findApplications(filter, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  createCycle = asyncHandler(async (req, res) => {
    const cycle = await appRepo.createCycle(req.body);
    res.status(201).json({ success: true, data: { cycle } });
  });

  getCycles = asyncHandler(async (req, res) => {
    const cycles = await appRepo.findAllCycles();
    res.status(200).json({ success: true, data: { cycles } });
  });
}

module.exports = new ApplicationController();
