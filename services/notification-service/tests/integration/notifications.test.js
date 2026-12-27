'use strict';

const { connect, disconnect, as, oid } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');
const NotificationLog = require('../../src/models/NotificationLog.model');
const UserPreference = require('../../src/models/UserPreference.model');

const alice = { id: oid(), role: 'STUDENT' };
const bob = { id: oid(), role: 'FACULTY' };
let aliceIds;

const log = (recipientId, extra = {}) => ({ recipientId, channel: 'IN_APP', templateSlug: 'test', status: 'SENT', ...extra });

beforeAll(async () => {
  await connect();
  const docs = await NotificationLog.create([log(alice.id), log(alice.id), log(alice.id, { readAt: new Date() }), log(bob.id)]);
  aliceIds = docs.slice(0, 2).map((d) => String(d._id));
});

afterAll(disconnect);

const count = async (user) => (await request(app).get('/api/v1/notifications/unread-count').set(as(user))).body.data.count;

describe('notification read state', () => {
  it('rejects calls without the internal secret', async () => {
    const res = await request(app).get('/api/v1/notifications/unread-count').set({ 'x-user-id': alice.id, 'x-user-role': 'STUDENT' });
    expect(res.status).toBe(401);
  });

  it('GET /unread-count counts only my unread notifications', async () => {
    expect(await count(alice)).toBe(2);
    expect(await count(bob)).toBe(1);
  });

  it('GET /?unread=true lists only unread ones', async () => {
    const res = await request(app).get('/api/v1/notifications?unread=true').set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.data.map((n) => n._id).sort()).toEqual([...aliceIds].sort());
  });

  it('PATCH /:id/read marks one as read', async () => {
    const res = await request(app).patch(`/api/v1/notifications/${aliceIds[0]}/read`).set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.data.notification.readAt).toBeTruthy();
    expect(await count(alice)).toBe(1);
  });

  it("PATCH /:id/read reports another user's notification as not found", async () => {
    const res = await request(app).patch(`/api/v1/notifications/${aliceIds[1]}/read`).set(as(bob));
    expect(res.status).toBe(404);
    expect(await count(alice)).toBe(1);
  });

  it('PATCH /:id/read rejects a malformed id', async () => {
    expect((await request(app).patch('/api/v1/notifications/nope/read').set(as(alice))).status).toBe(400);
  });

  it('POST /read-all marks the rest read and leaves other users alone', async () => {
    const res = await request(app).post('/api/v1/notifications/read-all').set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.data.updated).toBe(1);
    expect(await count(alice)).toBe(0);
    expect(await count(bob)).toBe(1);
  });
});

describe('preferences', () => {
  it('GET returns defaults before anything is saved', async () => {
    const res = await request(app).get('/api/v1/notifications/preferences').set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.data.preferences.channels.email).toBe(true);
  });

  it('PUT saves only whitelisted fields', async () => {
    const res = await request(app).put('/api/v1/notifications/preferences').set(as(alice))
      .send({ channels: { email: false, sms: true }, mutedTopics: ['forum.comment_created'], userId: bob.id });
    expect(res.status).toBe(200);
    const pref = await UserPreference.findOne({ userId: alice.id });
    expect(pref.channels.email).toBe(false);
    expect(pref.mutedTopics).toEqual(['forum.comment_created']);
    expect(await UserPreference.countDocuments({ userId: bob.id })).toBe(0);
  });
});

describe('admin routes', () => {
  it('templates are admin only', async () => {
    expect((await request(app).get('/api/v1/notifications/templates').set(as(alice))).status).toBe(403);
    expect((await request(app).get('/api/v1/notifications/templates').set(as({ id: oid(), role: 'ADMIN' }))).status).toBe(200);
  });
});
