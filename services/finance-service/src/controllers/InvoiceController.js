'use strict';

const Invoice = require('../models/Invoice.model');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const paginate = require('../utils/paginate');

const STAFF_ROLES = ['ADMIN', 'STAFF', 'SUPER_ADMIN'];
const isStaff = (user) => STAFF_ROLES.includes(user.role);

class InvoiceController {
  getOne = asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id);
    // Another user's invoice is reported as not found, so ids cannot be probed.
    if (!invoice || (invoice.userId !== req.user.id && !isStaff(req.user))) throw AppError.notFound('Invoice');
    res.status(200).json({ success: true, data: { invoice } });
  });

  getMyInvoices = asyncHandler(async (req, res) => {
    const { page, limit, status } = req.query;
    const filter = { userId: req.user.id };
    if (status) filter.status = status;
    const result = await paginate(Invoice, filter, { page, limit, sort: { createdAt: -1 } });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  /** GET /invoices/student/:studentId — outstanding invoices and total due (self or staff). */
  getStudentOutstanding = asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    if (studentId !== req.user.id && !isStaff(req.user)) throw AppError.forbidden('You can only view your own invoices', 'FORBIDDEN');
    const invoices = await Invoice.find({ userId: studentId, status: { $in: ['UNPAID', 'OVERDUE'] } }).sort({ dueDate: 1 });
    const totalDue = invoices.reduce((sum, i) => sum + i.amount, 0);
    const overdueCount = invoices.filter((i) => i.status === 'OVERDUE' || i.dueDate < new Date()).length;
    res.status(200).json({
      success: true,
      data: { studentId, invoices, totalDue, currency: invoices[0]?.currency || 'USD', overdueCount },
    });
  });

  getAll = asyncHandler(async (req, res) => {
    const { page, limit, userId, status } = req.query;
    const filter = {};
    if (userId) filter.userId = userId;
    if (status) filter.status = status;
    const result = await paginate(Invoice, filter, { page, limit, sort: { createdAt: -1 } });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });
}

module.exports = new InvoiceController();
