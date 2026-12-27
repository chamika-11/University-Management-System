'use strict';

const service = require('../services/ForumService');
const forumRepo = require('../repositories/forum.repository');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

// Services only know the caller's email (forwarded by the gateway), not their name.
const displayName = (user) => (user.email ? user.email.split('@')[0] : `user-${String(user.id).slice(-6)}`);

class ForumController {
  createPost = asyncHandler(async (req, res) => {
    const post = await service.createPost({ ...req.body, authorId: req.user.id, authorName: displayName(req.user) });
    res.status(201).json({ success: true, data: { post } });
  });

  getPosts = asyncHandler(async (req, res) => {
    const { page, limit, category, courseId } = req.query;
    const filter = {};
    if (category) filter.category = category;
    // courseId scopes the list to one course; "none" lists campus-wide posts only.
    if (courseId) filter.courseId = courseId === 'none' ? null : courseId;
    const result = await service.getPosts(filter, { page, limit });
    res.status(200).json({ success: true, data: result.data, pagination: result.pagination });
  });

  getPost = asyncHandler(async (req, res) => {
    const post = await forumRepo.findPostById(req.params.id);
    if (!post) throw AppError.notFound('Forum post');
    res.status(200).json({ success: true, data: { post } });
  });

  createComment = asyncHandler(async (req, res) => {
    const comment = await service.addComment({
      content: req.body.content,
      postId: req.params.id,
      authorId: req.user.id,
      authorName: displayName(req.user),
    });
    res.status(201).json({ success: true, data: { comment } });
  });

  getComments = asyncHandler(async (req, res) => {
    const comments = await service.getComments(req.params.id);
    res.status(200).json({ success: true, data: { comments } });
  });

  updatePost = asyncHandler(async (req, res) => {
    const post = await service.updatePost(req.params.id, req.user, req.body);
    res.status(200).json({ success: true, data: { post } });
  });

  deletePost = asyncHandler(async (req, res) => {
    await service.deletePost(req.params.id, req.user);
    res.status(200).json({ success: true, data: { message: 'Post deleted' } });
  });

  togglePin = asyncHandler(async (req, res) => {
    const post = await service.togglePin(req.params.id);
    res.status(200).json({ success: true, data: { post } });
  });

  upvote = asyncHandler(async (req, res) => {
    const post = await service.toggleUpvote(req.params.id, req.user.id);
    res.status(200).json({ success: true, data: { post } });
  });
}

module.exports = new ForumController();
