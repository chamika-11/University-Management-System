'use strict';

const service = require('../services/ReportGenerationService');
const repo = require('../repositories/reporting.repository');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const AcademicReport = require('../models/AcademicReport.model');
const FinancialReport = require('../models/FinancialReport.model');
const AuditLog = require('../models/AuditLog.model');

class ReportController {
  generateAcademic = asyncHandler(async (req, res) => {
    const { semesterId } = req.body;
    const report = await service.generateAcademicReport({ semesterId, generatedBy: req.user.id });
    res.status(201).json({ success: true, data: { report } });
  });

  generateFinancial = asyncHandler(async (req, res) => {
    const { reportName } = req.body;
    const report = await service.generateFinancialReport({ reportName, generatedBy: req.user.id });
    res.status(201).json({ success: true, data: { report } });
  });

  getAcademicList = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const result = await repo.getAcademicReports({ page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  getFinancialList = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const result = await repo.getFinancialReports({ page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  /** GET /kpis/summary — headline numbers from the latest academic and financial reports. */
  getKpiSummary = asyncHandler(async (req, res) => {
    const [academic, financial, auditLast24h] = await Promise.all([
      AcademicReport.findOne().sort({ createdAt: -1 }),
      FinancialReport.findOne().sort({ createdAt: -1 }),
      AuditLog.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
    ]);
    const collectionRate = financial && financial.totalBilled > 0
      ? Math.round((financial.totalPaid / financial.totalBilled) * 100)
      : null;
    res.status(200).json({
      success: true,
      data: {
        academic: academic && {
          reportId: academic._id, semesterId: academic.semesterId, generatedAt: academic.createdAt,
          totalStudents: academic.totalStudents, averageCgpa: academic.averageCgpa, passPercentage: academic.passPercentage,
        },
        financial: financial && {
          reportId: financial._id, generatedAt: financial.createdAt, currency: financial.currency,
          totalBilled: financial.totalBilled, totalPaid: financial.totalPaid, totalUnpaid: financial.totalUnpaid, collectionRate,
        },
        auditEventsLast24h: auditLast24h,
      },
    });
  });

  getAuditTrail = asyncHandler(async (req, res) => {
    const { page, limit, userId } = req.query;
    const filter = userId ? { userId } : {};
    const result = await repo.getAuditLogs(filter, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });
}

module.exports = new ReportController();
