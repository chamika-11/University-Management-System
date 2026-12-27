'use strict';

/**
 * Test helpers shared by this service's Jest suites.
 *
 * - Database: each test file gets its own throwaway database on the MongoDB at
 *   TEST_MONGODB_URI (default mongodb://localhost:27017, e.g. the docker-compose
 *   Mongo), dropped again when the file finishes.
 * - Auth: requests carry the gateway's identity headers plus the internal secret,
 *   exactly as the API gateway sends them.
 * - academic-service: calls made through utils/academicClient are answered by an
 *   in-memory stub (sections, enrollments, rosters) instead of the network.
 *
 * Require this file before the app so the environment is set first.
 */
const path = require('path');

const SERVICE = path.basename(path.resolve(__dirname, '..'));
const MONGO_BASE = (process.env.TEST_MONGODB_URI || 'mongodb://localhost:27017').replace(/\/+$/, '');
const DB_NAME = `${SERVICE.replace(/-/g, '_')}_jest_${process.pid}_${Date.now()}`;

process.env.NODE_ENV = 'test';
process.env.INTERNAL_SECRET = 'jest-internal-secret';
process.env.MONGODB_URI = `${MONGO_BASE}/${DB_NAME}`;
process.env.KAFKA_BROKERS = process.env.KAFKA_BROKERS || 'localhost:1';
process.env.ACADEMIC_SERVICE_URL = 'http://academic.test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'jest-jwt-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'jest-jwt-refresh-secret';

const mongoose = require('mongoose');

if (!process.env.TEST_VERBOSE) {
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
}

async function connect() {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
}

async function disconnect() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

/** Identity headers for a user, e.g. as({ id, role: 'FACULTY' }). */
const as = (user) => ({
  'x-internal-secret': process.env.INTERNAL_SECRET,
  'x-user-id': user.id,
  'x-user-role': user.role,
  'x-user-email': user.email || `${user.id}@test.local`,
});

const oid = () => new mongoose.Types.ObjectId().toString();

/**
 * Stubs academic-service. world = {
 *   sections: { [sectionId]: { facultyId, courseId?, semesterId? } },
 *   enrollments: { [studentId]: [sectionId, ...] },   // CONFIRMED enrollments
 * }
 * Rosters are derived from enrollments. Other URLs fall through to the real fetch.
 */
function stubAcademic(world) {
  const realFetch = global.fetch;
  const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
  global.fetch = jest.fn((url, opts) => {
    const u = new URL(String(url));
    if (u.origin !== 'http://academic.test') return realFetch(url, opts);
    const p = u.pathname;
    let m;
    if (p === '/api/v1/academics/sections/mine') {
      const me = opts?.headers?.['x-user-id'];
      const sections = Object.entries(world.sections || {}).filter(([, s]) => s.facultyId === me).map(([id, s]) => ({ _id: id, ...s }));
      return json(200, { success: true, data: { sections } });
    }
    if ((m = p.match(/^\/api\/v1\/academics\/sections\/([^/]+)\/enrollments$/))) {
      const roster = Object.entries(world.enrollments || {}).filter(([, secs]) => secs.includes(m[1])).map(([studentId]) => ({ studentId, status: 'CONFIRMED' }));
      return json(200, { success: true, data: roster, pagination: { total: roster.length } });
    }
    if ((m = p.match(/^\/api\/v1\/academics\/sections\/([^/]+)$/))) {
      const s = (world.sections || {})[m[1]];
      return s ? json(200, { success: true, data: { section: { _id: m[1], ...s } } }) : json(404, { success: false, code: 'NOT_FOUND', message: 'Section not found' });
    }
    if ((m = p.match(/^\/api\/v1\/enrollments\/student\/([^/]+)$/))) {
      const enrollments = ((world.enrollments || {})[m[1]] || []).map((sectionId) => ({ sectionId: { _id: sectionId }, status: 'CONFIRMED' }));
      return json(200, { success: true, data: { enrollments } });
    }
    return json(404, { success: false, code: 'NOT_FOUND', message: `stub: ${p}` });
  });
  return () => { global.fetch = realFetch; };
}

module.exports = { connect, disconnect, as, oid, stubAcademic, mongoose };
