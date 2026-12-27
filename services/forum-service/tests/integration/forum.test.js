'use strict';

const { connect, disconnect, as, oid } = require('../helpers');
const request = require('supertest');
const app = require('../../src/app');
const ForumPost = require('../../src/models/ForumPost.model');
const Comment = require('../../src/models/Comment.model');

const author = { id: oid(), role: 'STUDENT', email: 'author@ulms.test' };
const other = { id: oid(), role: 'STUDENT', email: 'other@ulms.test' };
const faculty = { id: oid(), role: 'FACULTY', email: 'prof@ulms.test' };
const courseA = oid();
const courseB = oid();

const post = (user, body) => request(app).post('/api/v1/forum/posts').set(as(user)).send(body);
let campusPost, coursePost;

beforeAll(async () => {
  await connect();
  campusPost = (await post(author, { title: 'Campus wide', content: 'Hello all' })).body.data.post;
  coursePost = (await post(author, { title: 'Course A question', content: 'Help with week 1', category: 'HELP', courseId: courseA })).body.data.post;
  await post(other, { title: 'Course B note', content: 'Notes', courseId: courseB });
});

afterAll(disconnect);

describe('posts', () => {
  it('rejects calls without the internal secret', async () => {
    expect((await request(app).get('/api/v1/forum/posts').set({ 'x-user-id': author.id, 'x-user-role': 'STUDENT' })).status).toBe(401);
  });

  it('creates a post with the author name derived from the email', () => {
    expect(campusPost.authorName).toBe('author');
    expect(coursePost.courseId).toBe(courseA);
  });

  it('validates the body', async () => {
    expect((await post(author, { title: '', content: 'x' })).status).toBe(422);
    expect((await post(author, { title: 'x', content: 'y', category: 'NOPE' })).status).toBe(422);
  });

  it('GET /posts?courseId= scopes to one course, and courseId=none to campus-wide', async () => {
    let res = await request(app).get(`/api/v1/forum/posts?courseId=${courseA}`).set(as(other));
    expect(res.body.data.map((p) => p.title)).toEqual(['Course A question']);
    res = await request(app).get('/api/v1/forum/posts?courseId=none').set(as(other));
    expect(res.body.data.map((p) => p.title)).toEqual(['Campus wide']);
    res = await request(app).get('/api/v1/forum/posts').set(as(other));
    expect(res.body.pagination.total).toBe(3);
  });
});

describe('edit, pin and delete', () => {
  it('the author can edit their post', async () => {
    const res = await request(app).patch(`/api/v1/forum/posts/${campusPost._id}`).set(as(author)).send({ title: 'Campus wide (edited)' });
    expect(res.status).toBe(200);
    expect(res.body.data.post.title).toBe('Campus wide (edited)');
  });

  it('nobody else can edit it, not even faculty', async () => {
    expect((await request(app).patch(`/api/v1/forum/posts/${campusPost._id}`).set(as(other)).send({ title: 'x' })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/forum/posts/${campusPost._id}`).set(as(faculty)).send({ title: 'x' })).status).toBe(403);
  });

  it('an empty edit is rejected', async () => {
    expect((await request(app).patch(`/api/v1/forum/posts/${campusPost._id}`).set(as(author)).send({})).status).toBe(422);
  });

  it('pin is faculty only and toggles; pinned posts sort first', async () => {
    expect((await request(app).post(`/api/v1/forum/posts/${campusPost._id}/pin`).set(as(author))).status).toBe(403);
    const res = await request(app).post(`/api/v1/forum/posts/${campusPost._id}/pin`).set(as(faculty));
    expect(res.status).toBe(200);
    expect(res.body.data.post.isPinned).toBe(true);
    const list = await request(app).get('/api/v1/forum/posts').set(as(other));
    expect(list.body.data[0]._id).toBe(campusPost._id);
  });

  it('upvote toggles per user', async () => {
    let res = await request(app).post(`/api/v1/forum/posts/${coursePost._id}/upvote`).set(as(other));
    expect(res.body.data.post.upvotes).toEqual([other.id]);
    res = await request(app).post(`/api/v1/forum/posts/${coursePost._id}/upvote`).set(as(other));
    expect(res.body.data.post.upvotes).toEqual([]);
  });

  it('another student cannot delete the post', async () => {
    expect((await request(app).delete(`/api/v1/forum/posts/${coursePost._id}`).set(as(other))).status).toBe(403);
  });

  it('a moderator deletes the post and its comments', async () => {
    const c = await request(app).post(`/api/v1/forum/posts/${coursePost._id}/comments`).set(as(other)).send({ content: 'Same question' });
    expect(c.status).toBe(201);
    const res = await request(app).delete(`/api/v1/forum/posts/${coursePost._id}`).set(as(faculty));
    expect(res.status).toBe(200);
    expect(await ForumPost.findById(coursePost._id)).toBeNull();
    expect(await Comment.countDocuments({ postId: coursePost._id })).toBe(0);
  });

  it('the author can delete their own post', async () => {
    expect((await request(app).delete(`/api/v1/forum/posts/${campusPost._id}`).set(as(author))).status).toBe(200);
    expect((await request(app).get(`/api/v1/forum/posts/${campusPost._id}`).set(as(author))).status).toBe(404);
  });
});
