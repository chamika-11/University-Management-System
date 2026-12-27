'use strict';

process.env.BCRYPT_SALT_ROUNDS = '4'; // fast hashing in tests

const { connect, disconnect, as, oid } = require('../helpers');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const rbacService = require('../../src/services/RBACService');
const User = require('../../src/models/User.model');
const StudentProfile = require('../../src/models/StudentProfile.model');

const admin = { id: oid(), role: 'ADMIN' };
const superAdmin = { id: oid(), role: 'SUPER_ADMIN' };
const PASSWORD = 'Student@12345';

let student; // { id, email }
let tokens;

beforeAll(async () => {
  await connect();
  await rbacService.seedDefaults();
});

afterAll(disconnect);

describe('public registration and login', () => {
  it('registers a student', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send({ email: 'jest.student@ulms.test', password: PASSWORD, firstName: 'Jest', lastName: 'Student' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('STUDENT');
    student = { id: String(res.body.data.user.id), email: 'jest.student@ulms.test' };
    expect(await StudentProfile.countDocuments({ userId: student.id })).toBe(1);
  });

  it('refuses self-registration as anything but STUDENT', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send({ email: 'sneaky@ulms.test', password: PASSWORD, firstName: 'A', lastName: 'B', profileType: 'ADMIN' });
    expect(res.status).toBe(422);
    expect(await User.countDocuments({ email: 'sneaky@ulms.test' })).toBe(0);
  });

  it('rejects a wrong password', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: student.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('logs in and issues an access token carrying the role', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: student.email, password: PASSWORD });
    expect(res.status).toBe(200);
    tokens = res.body.data;
    const claims = jwt.verify(tokens.accessToken, process.env.JWT_SECRET);
    expect(claims.role).toBe('STUDENT');
    expect(tokens.refreshToken).toBeTruthy();
  });

  it('rotates the refresh token, and reusing the old one is a 401 that revokes the family', async () => {
    const first = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(first.status).toBe(200);
    const rotated = first.body.data.refreshToken;
    expect(rotated).not.toBe(tokens.refreshToken);

    const reuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: tokens.refreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.code).toBe('REFRESH_TOKEN_INVALID');

    // Reuse is treated as theft: the newer token of the same family is revoked too.
    const after = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rotated });
    expect(after.status).toBe(401);
  });
});

describe('admin user management', () => {
  it('POST /users is admin only', async () => {
    const body = { email: 'jest.fac@ulms.test', password: 'Faculty@12345', profileType: 'FACULTY', firstName: 'Jest', lastName: 'Faculty' };
    expect((await request(app).post('/api/v1/users').set(as({ id: student.id, role: 'STUDENT' })).send(body)).status).toBe(403);
    const res = await request(app).post('/api/v1/users').set(as(admin)).send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('FACULTY');
  });

  it('only a SUPER_ADMIN may create admins', async () => {
    const body = { email: 'jest.admin@ulms.test', password: 'Admin@12345', profileType: 'ADMIN', firstName: 'Jest', lastName: 'Admin' };
    expect((await request(app).post('/api/v1/users').set(as(admin)).send(body)).status).toBe(403);
    expect((await request(app).post('/api/v1/users').set(as(superAdmin)).send(body)).status).toBe(201);
  });

  it('GET /users?search= matches email', async () => {
    const res = await request(app).get('/api/v1/users?search=jest.fac').set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.map((u) => u.email)).toEqual(['jest.fac@ulms.test']);
  });

  it('GET /users/:id/login-history is admin only and lists attempts', async () => {
    expect((await request(app).get(`/api/v1/users/${student.id}/login-history`).set(as({ id: student.id, role: 'STUDENT' }))).status).toBe(403);
    const res = await request(app).get(`/api/v1/users/${student.id}/login-history`).set(as(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2); // one failed, one successful login
    expect(res.body.data.map((a) => a.success).sort()).toEqual([false, true]);
  });
});

describe('profiles', () => {
  it('PATCH /users/profile/me updates whitelisted fields', async () => {
    const res = await request(app).patch('/api/v1/users/profile/me').set(as({ id: student.id, role: 'STUDENT' })).send({ phone: '+94 77 123 4567' });
    expect(res.status).toBe(200);
    expect((await StudentProfile.findOne({ userId: student.id })).phone).toBe('+94 77 123 4567');
  });

  it('PATCH /users/profile/me rejects other fields', async () => {
    const res = await request(app).patch('/api/v1/users/profile/me').set(as({ id: student.id, role: 'STUDENT' })).send({ firstName: 'Hacked' });
    expect(res.status).toBe(422);
  });

  it('GET /users/students?userIds= resolves only the listed students, for faculty', async () => {
    const res = await request(app).get(`/api/v1/users/students?userIds=${student.id},${oid()},not-an-id`).set(as({ id: oid(), role: 'FACULTY' }));
    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => String(p.userId?._id || p.userId))).toEqual([student.id]);
  });

  it('GET /users/students is not open to students', async () => {
    expect((await request(app).get('/api/v1/users/students').set(as({ id: student.id, role: 'STUDENT' }))).status).toBe(403);
  });
});

describe('roles', () => {
  it('/roles is admin only', async () => {
    expect((await request(app).get('/api/v1/roles').set(as({ id: oid(), role: 'FACULTY' }))).status).toBe(403);
    const res = await request(app).get('/api/v1/roles').set(as(admin));
    expect(res.status).toBe(200);
  });
});
