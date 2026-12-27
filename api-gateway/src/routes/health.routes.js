const express = require('express');
const HealthCheckController = require('../controllers/HealthCheckController');

const router = express.Router();

// Gateway liveness: status of the gateway itself
router.get('/', HealthCheckController.getHealth);
// Health of every downstream service, with circuit-breaker state
router.get('/services', HealthCheckController.getServicesHealth);

module.exports = router;
