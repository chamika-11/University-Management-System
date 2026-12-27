# ULMS: University Learning & Management System

ULMS is a learning management system for a mid-sized university. Its components:

- **Node.js/Express microservices**: 15 services behind an API gateway with a BFF layer.
- **Infrastructure**: MongoDB, Kafka and Redis. Kafka and Redis are optional for local work; the services degrade gracefully without them.
- **Portals**: three React portals built on a shared UI package.

| Part | Path | Dev port |
|---|---|---|
| API gateway + BFF | `api-gateway/` | 8000 |
| Microservices | `services/*-service/` | 5001–5021 (host ports in Docker) |
| Admin portal | `frontend/admin-portal/` | 3000 |
| Faculty portal | `frontend/faculty-portal/` | 3001 |
| Student portal (mobile-first) | `frontend/student-portal/` | 3002 |
| Shared UI, auth and API clients | `frontend/shared-ui/` (`@ulms/shared-ui`) | n/a |

The AI assistant (`services/ai-rag-service`) is still a stub. Each portal shows a "Coming soon" page for it.

## Quick start

Requirements: Node 18+ (the tests use the built-in `fetch`), npm 9+, and Docker Desktop.

```bash
npm install                                                     # all workspaces

# 1. Backend: infrastructure, gateway and all services
docker compose -f infra/docker/docker-compose.yml up --build -d
curl http://localhost:8000/health                               # every service should be UP

# 2. Demo data (idempotent: safe to re-run)
npm run seed

# 3. Portals (one terminal each)
npm run dev -w @ulms/admin-portal      # http://localhost:3000
npm run dev -w @ulms/faculty-portal    # http://localhost:3001
npm run dev -w @ulms/student-portal    # http://localhost:3002
```

The portals call the gateway at `VITE_API_GATEWAY_URL`, which defaults to `http://localhost:8000`.

### Accounts

| Role | Email | Password | Source |
|---|---|---|---|
| Super admin | `admin@ulms.edu` | `Admin@12345` | Created by user-service on first start, from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` |
| Faculty | `faculty1@ulms.edu`, `faculty2@ulms.edu` | `Faculty@12345` | `npm run seed` |
| Students | `student1@ulms.edu` … `student5@ulms.edu` | `Student@12345` | `npm run seed` |

Change the bootstrap credentials and `INTERNAL_SECRET` before deploying anywhere shared.

The seed creates the following data:

- **Catalog**: a college, a department, a program and the courses CS101, CS201 and MA101.
- **Term**: an active "Seed Semester", with sections assigned to the two faculty members.
- **Enrollments** for the seeded students.
- **Course material**: modules and lessons, an assignment and a quiz.

To seed a different gateway or admin account, set `GATEWAY_URL`, `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

## How requests flow

```
portal ──Bearer JWT──▶ api-gateway :8000 ──x-user-id / x-user-role / x-internal-secret──▶ service
                         └─ /api/v1/bff/{admin,faculty,student}/…  (aggregates several services)
```

- **JWT verification.** The gateway verifies the JWT. Services trust the identity headers, but only when the request carries the shared `x-internal-secret`. A direct call to a service port without it gets `401`.
- **Tokens.** Access tokens are short-lived. Refresh tokens rotate on every use. The portals keep the refresh token in `sessionStorage` and refresh single-flight (`frontend/shared-ui/src/api/createApiClient.js`).
- **Response envelope.** Every response uses `{ success, data, pagination? }`. Errors are `{ success: false, code, message }`; validation failures return `422`.

## API reference

- **Swagger UI**: <http://localhost:8000/api-docs> documents all ~230 operations, grouped by area. Log in with `POST /api/v1/auth/login`, click **Authorize**, paste the access token, then use **Try it out**. The raw OpenAPI 3 file is at <http://localhost:8000/api-docs.json> (import it into Postman or a code generator).
- **Keeping it current**: the spec is generated from the code (routes, `requireRole` guards, zod validators and the gateway path table), never written by hand. After you add or change a route, run `npm run docs:openapi` and commit `api-gateway/src/docs/openapi.json`; `npm run docs:openapi -- --check` fails when it is stale. A comment above a route becomes its summary.
- **New LMS endpoints**: [`docs/api-contracts/new-endpoints.md`](docs/api-contracts/new-endpoints.md) lists all 50 added endpoints and the extras the portals needed, with roles and examples.
- **Per-portal architecture**: each portal has a `frontend/<portal>/FRONTEND_ARCHITECTURE.md` describing its routes, query keys and auth.

## Tests

```bash
npm test                                   # every workspace that has tests
npm test -w @ulms/grading-service          # a single service
```

- **Backend suites.** Eight services have Jest + supertest suites in `tests/integration`: academic, assessment, content, forum, grading, notification, timetable and user.
  - They run against a **real MongoDB**. Each test file creates a throwaway database and drops it afterwards.
  - The default is `mongodb://localhost:27017`, which is the docker-compose Mongo. Point elsewhere with `TEST_MONGODB_URI=mongodb://host:port`.
  - Kafka and Redis are not needed. Calls to academic-service are stubbed in `tests/helpers.js`.
  - Set `TEST_VERBOSE=1` to see service logs.
- **Frontend.** `frontend/shared-ui` uses Vitest and React Testing Library. It covers the refresh interceptor, the route guards and the MFA login step.
- **Builds.** `npm run build -w @ulms/<portal>` should succeed for all three portals.

## Repository layout

```
api-gateway/            gateway, proxy routes, BFF aggregators
services/<name>-service/ each: src/{routes,controllers,services,repositories,models,validators,events}, tests/
frontend/shared-ui/     auth, API clients, layouts, UI kit, forum and learning components
frontend/<portal>/      src/{pages,features,hooks,api,routes}
scripts/seed.js         demo data through the gateway
infra/docker/           docker-compose for local development
docs/                   API contracts and ADRs
```
