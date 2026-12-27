'use strict';

const express = require('express');
const router = express.Router();
const controller = require('../controllers/SearchController');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');

router.use(authenticate);

// Search indexed content (books, courses, …)
router.get('/', controller.search);

// Add or update a document in the search index
router.post('/index', requireRole('ADMIN', 'SUPER_ADMIN'), controller.index);

module.exports = router;
