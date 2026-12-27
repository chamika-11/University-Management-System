'use strict';

/**
 * Minimal internal client for academic-service, used to enforce section
 * ownership ("a faculty member may only manage sections assigned to them")
 * and to read rosters. Calls go service-to-service with the caller's identity
 * headers plus the shared INTERNAL_SECRET, exactly as the gateway would send.
 *
 * If ACADEMIC_SERVICE_URL is not configured the checks are skipped (and logged),
 * so the service still runs standalone in development.
 */
const AppError = require('./AppError');
const logger = require('./logger');

const BASE = process.env.ACADEMIC_SERVICE_URL || '';
const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];

const headersFor = (user) => {
  const h = { 'x-user-id': user.id, 'x-user-role': user.role };
  if (user.email) h['x-user-email'] = user.email;
  if (process.env.INTERNAL_SECRET) h['x-internal-secret'] = process.env.INTERNAL_SECRET;
  return h;
};

async function get(path, user) {
  const res = await fetch(`${BASE}${path}`, { headers: headersFor(user), signal: AbortSignal.timeout(4000) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 404) throw AppError.notFound('Course section');
  if (res.status === 403) throw AppError.forbidden(body.message || 'Forbidden', body.code || 'FORBIDDEN');
  if (!res.ok) throw new AppError(`academic-service error: ${body.message || res.status}`, 502, 'UPSTREAM_ERROR');
  return body.data;
}

/** Returns the section (or null when the check is disabled). */
async function getSection(sectionId, user) {
  if (!BASE) {
    logger.warn('[academicClient] ACADEMIC_SERVICE_URL not set — skipping section lookup');
    return null;
  }
  return (await get(`/api/v1/academics/sections/${encodeURIComponent(sectionId)}`, user)).section;
}

/** Throws 403 unless the user is an admin or the faculty member assigned to the section. */
async function assertCanManageSection(sectionId, user) {
  if (ADMIN_ROLES.includes(user.role)) return;
  const section = await getSection(sectionId, user);
  if (section && section.facultyId !== user.id) {
    throw AppError.forbidden('This section is not assigned to you', 'NOT_SECTION_FACULTY');
  }
}

/** True when a student has a CONFIRMED enrollment in the section (true when checks are disabled). */
async function isEnrolled(sectionId, user) {
  if (!BASE) return true;
  const data = await get(`/api/v1/enrollments/student/${encodeURIComponent(user.id)}?status=CONFIRMED`, user);
  return (data.enrollments || []).some((e) => String(e.sectionId?._id || e.sectionId) === String(sectionId));
}

/** Student ids with a confirmed/pending enrollment in the section (empty when checks are disabled). */
async function getRosterStudentIds(sectionId, user) {
  if (!BASE) return [];
  const res = await fetch(`${BASE}/api/v1/academics/sections/${encodeURIComponent(sectionId)}/enrollments?limit=100`, {
    headers: headersFor(user),
    signal: AbortSignal.timeout(4000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new AppError(body.message || 'Could not load section roster', res.status === 403 ? 403 : 502, body.code || 'UPSTREAM_ERROR');
  return (body.data || []).map((e) => e.studentId);
}

/** Ids of the calling faculty member's sections in the active semester (empty when checks are disabled). */
async function getMySectionIds(user) {
  if (!BASE || user.role !== 'FACULTY') return [];
  const data = await get('/api/v1/academics/sections/mine', user);
  return (data.sections || []).map((s) => String(s._id));
}

module.exports = { getSection, assertCanManageSection, isEnrolled, getRosterStudentIds, getMySectionIds, ADMIN_ROLES };
