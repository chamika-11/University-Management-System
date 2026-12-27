'use strict';

const forumRepo = require('../repositories/forum.repository');
const publisher = require('../events/publisher');
const AppError = require('../utils/AppError');

const MODERATOR_ROLES = ['FACULTY', 'ADMIN', 'SUPER_ADMIN'];

class ForumService {
  async createPost({ title, content, authorId, authorName, category, courseId = null }) {
    const post = await forumRepo.createPost({ title, content, authorId, authorName, category, courseId });
    await publisher.publish('forum.events', {
      eventType: 'forum.post_created',
      payload: { postId: post._id.toString(), title, authorId, category, courseId },
    });
    return post;
  }

  /** Only the author may edit a post. */
  async updatePost(postId, user, data) {
    const post = await forumRepo.findPostById(postId);
    if (!post) throw AppError.notFound('Forum post');
    if (post.authorId !== user.id) throw AppError.forbidden('Only the author can edit this post', 'NOT_POST_AUTHOR');
    return forumRepo.updatePost(postId, data);
  }

  /** The author, or a moderator (faculty/admin), may delete a post and its comments. */
  async deletePost(postId, user) {
    const post = await forumRepo.findPostById(postId);
    if (!post) throw AppError.notFound('Forum post');
    if (post.authorId !== user.id && !MODERATOR_ROLES.includes(user.role)) {
      throw AppError.forbidden('Only the author or a moderator can delete this post', 'NOT_ALLOWED');
    }
    await forumRepo.deletePostWithComments(postId);
    await publisher.publish('forum.events', {
      eventType: 'forum.post_deleted',
      payload: { postId, deletedBy: user.id },
    });
  }

  async togglePin(postId) {
    const post = await forumRepo.findPostById(postId);
    if (!post) throw AppError.notFound('Forum post');
    return forumRepo.updatePost(postId, { isPinned: !post.isPinned });
  }

  async getPosts(filter = {}, options = {}) {
    return forumRepo.findPosts(filter, options);
  }

  async addComment({ postId, content, authorId, authorName }) {
    const post = await forumRepo.findPostById(postId);
    if (!post) throw AppError.notFound('Forum post');
    return forumRepo.createComment({ postId, content, authorId, authorName });
  }

  async getComments(postId) {
    return forumRepo.findCommentsByPost(postId);
  }

  async toggleUpvote(postId, userId) {
    const post = await forumRepo.findPostById(postId);
    if (!post) throw AppError.notFound('Forum post');

    if (post.upvotes.includes(userId)) {
      return forumRepo.removeUpvote(postId, userId);
    } else {
      return forumRepo.addUpvote(postId, userId);
    }
  }
}

module.exports = new ForumService();
