'use strict';

const express = require('express');
const router = express.Router();
const controller = require('../controllers/ForumController');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const validate = require('../middlewares/validate.middleware');
const v = require('../validators/forum.validator');

router.use(authenticate);

router.post('/posts',       validate(v.createPostSchema), controller.createPost);
router.get('/posts',        controller.getPosts);
router.get('/posts/:id',    validate(v.postIdSchema), controller.getPost);
router.patch('/posts/:id',  validate(v.updatePostSchema), controller.updatePost);   // author only (checked in service)
router.delete('/posts/:id', validate(v.postIdSchema), controller.deletePost);       // author or moderator
router.post('/posts/:id/pin', requireRole('FACULTY', 'ADMIN', 'SUPER_ADMIN'), validate(v.postIdSchema), controller.togglePin);

router.post('/posts/:id/comments', validate(v.createCommentSchema), controller.createComment);
router.get('/posts/:id/comments',  validate(v.postIdSchema), controller.getComments);
router.post('/posts/:id/upvote',   validate(v.postIdSchema), controller.upvote);

module.exports = router;
