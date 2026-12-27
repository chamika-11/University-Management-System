const express = require('express');
const swaggerUi = require('swagger-ui-express');
const spec = require('../docs/openapi.json');

/**
 * API documentation.
 *   GET /api-docs        Swagger UI
 *   GET /api-docs.json   the raw OpenAPI 3 document (import into Postman, codegen, ...)
 *
 * The spec is generated from the route files: run `npm run docs:openapi` at the repo root
 * after changing routes, validators or role guards.
 */
const router = express.Router();

router.get('/api-docs.json', (req, res) => res.json(spec));

router.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(spec, {
    customSiteTitle: 'ULMS API',
    swaggerOptions: {
      persistAuthorization: true, // keep the pasted token across reloads
      displayRequestDuration: true,
      docExpansion: 'none',
      filter: true,
      tryItOutEnabled: true,
    },
  })
);

module.exports = router;
