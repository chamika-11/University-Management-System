#!/usr/bin/env node
'use strict';

/**
 * Builds the OpenAPI 3 spec for the whole platform, as seen through the API gateway.
 *
 *   npm run docs:openapi            writes api-gateway/src/docs/openapi.json
 *   npm run docs:openapi -- --check exits 1 when the committed file is out of date
 *
 * Nothing is documented by hand. The spec is derived from the code:
 *   - routes        : every `router.<method>(path, ...)` call in each service's routes
 *                     files, with the prefix each router is mounted at in app.js
 *   - auth          : `router.use(authenticate)` / `authenticate` / `optionalAuth` /
 *                     `authVerify`, in the order they appear in the file
 *   - roles         : `requireRole(...)` per route, and router-wide `router.use(requireRole(...))`
 *   - request shape : the zod schema passed to `validate(...)` (body, query, params)
 *   - gateway paths : api-gateway/src/config/routes.config.js (path + rewriteTo)
 *   - summaries     : the comment on or above the route, else the handler name
 *
 * To improve a description, put a comment above the route. Re-run after changing routes.
 */

const fs = require('fs');
const path = require('path');
const { zodToJsonSchema } = require('zod-to-json-schema');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'api-gateway', 'src', 'docs', 'openapi.json');
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

// ── Source scanning ──────────────────────────────────────────────────────────

/** Returns the text between the parentheses starting at src[open] === '(' (comments and strings aware). */
function readBalanced(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (ch === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (ch === "'" || ch === '"' || ch === '`') {
      for (i++; i < src.length && src[i] !== ch; i++) if (src[i] === '\\') i++;
      continue;
    }
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) { depth--; if (depth === 0) return { text: src.slice(open + 1, i), end: i }; }
  }
  throw new Error('Unbalanced parentheses');
}

/** Splits call arguments on top-level commas. */
function splitArgs(text) {
  const args = []; let depth = 0; let cur = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const start = i;
      for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === '\\') i++;
      cur += text.slice(start, i + 1); continue;
    }
    if (ch === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); if (i < 0) break; continue; }
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { args.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

const unquote = (s) => { const m = /^(['"`])(.*)\1$/s.exec(s.trim()); return m ? m[2] : null; };

/** `const NAME = ['A', 'B']` constants, used by `requireRole(...NAME)`. */
function readConstArrays(src) {
  const out = {};
  for (const m of src.matchAll(/const\s+(\w+)\s*=\s*\[([^\]]*)\]/g)) {
    out[m[1]] = [...m[2].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
  }
  return out;
}

function rolesIn(text, consts) {
  const roles = [];
  for (const m of text.matchAll(/requireRole\(([^)]*)\)/g)) {
    for (const part of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      if (part.startsWith('...')) roles.push(...(consts[part.slice(3)] || []));
      else { const q = unquote(part); if (q) roles.push(q); }
    }
  }
  return roles;
}

// Handlers whose names say too little on their own.
const HANDLER_LABELS = {
  me: 'Get the signed-in user',
  login: 'Log in',
  logout: 'Log out',
  refresh: 'Refresh the access token',
  register: 'Register a student account',
  setup: 'Start MFA setup',
  enable: 'Enable MFA',
  disable: 'Disable MFA',
  verify: 'Verify an MFA code',
  enroll: 'Enroll in a section',
  appeal: 'Appeal a grade',
  schedule: 'Schedule an exam',
  checkout: 'Check out a book',
  submitBulk: 'Save grades in bulk',
};
const ACRONYMS = new Set(['mfa', 'gpa', 'kpis', 'kpi', 'id', 'url', 'cgpa']);
const humanize = (name) => {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(' ').map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w)).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Comment above the route (or trailing on its last line), minus section dividers. */
function commentsFor(src, start, end) {
  const lineStart = src.lastIndexOf('\n', start - 1) + 1;
  const above = src.slice(0, lineStart).split('\n');
  above.pop();
  let summary = null;
  const prev = (above[above.length - 1] || '').trim();
  if (prev.startsWith('//') && !/[─=-]{3,}/.test(prev)) {
    summary = prev.replace(/^\/\/\s*/, '').replace(/^(GET|POST|PUT|PATCH|DELETE)\s+\S+\s*[—–-]\s*/i, '').trim();
  }
  const lineEnd = src.indexOf('\n', end); const tail = src.slice(end + 1, lineEnd < 0 ? undefined : lineEnd);
  const tm = /\/\/\s*(.+)$/.exec(tail);
  return { summary, note: tm ? tm[1].trim() : null };
}

function summaryHadMethodPrefix(src, start) {
  const lineStart = src.lastIndexOf('\n', start - 1) + 1;
  const prev = src.slice(0, lineStart).split('\n'); prev.pop();
  return /^\s*\/\/\s*(GET|POST|PUT|PATCH|DELETE)\s+\S+\s*[—–-]/i.test(prev[prev.length - 1] || '');
}

/** Walks a routes file and returns its routes in source order. */
function parseRoutesFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const consts = readConstArrays(src);
  const routes = []; const unknown = new Set();
  let secured = false; let routerRoles = [];

  const re = /\b(?:router|app)\.(get|post|put|patch|delete|use)\(/g;
  let m;
  while ((m = re.exec(src))) {
    const open = m.index + m[0].length - 1;
    const { text, end } = readBalanced(src, open);
    re.lastIndex = end;
    const args = splitArgs(text);
    if (m[1] === 'use') {
      if (args.length === 1 && /^authenticate$|^authVerify$/.test(args[0])) secured = true;
      if (args.length === 1 && args[0].startsWith('requireRole(')) routerRoles = routerRoles.concat(rolesIn(args[0], consts));
      continue;
    }
    const routePath = unquote(args[0] || '');
    if (routePath === null) continue; // dynamic path; none today
    const rest = args.slice(1);
    const mids = rest.slice(0, -1).join(' ');
    const handler = rest[rest.length - 1] || '';
    const validator = /validate\(\s*([\w.]+)\s*\)/.exec(mids);
    const authKind = /\boptionalAuth\b/.test(mids) ? 'optional' : (/\b(authenticate|authVerify)\b/.test(mids) || secured) ? 'required' : 'none';
    const hn = /([\w]+)\.(\w+)\s*$/.exec(handler.replace(/\s+/g, ' ').trim());
    let { summary, note } = commentsFor(src, m.index, end);
    // A comment above a run of adjacent routes is a section header, not this route's description,
    // unless it is written as "GET /path — text".
    const headerLike = /^[^\n]*\n[ \t]*router\.(get|post|put|patch|delete)\(/.test(src.slice(end + 1));
    if (summary && headerLike && !summaryHadMethodPrefix(src, m.index)) summary = null;
    routes.push({
      method: m[1],
      path: routePath,
      roles: [...new Set([...routerRoles, ...rolesIn(mids, consts)])],
      ownerOrRole: /requireOwnerOrRole/.test(mids),
      validator: validator ? validator[1] : null,
      auth: authKind,
      handlerName: hn && !/asyncHandler/.test(handler) ? hn[2] : null,
      summary, note,
    });
    for (const x of mids.matchAll(/\b(\w+)\(/g)) if (!['requireRole', 'validate', 'requireOwnerOrRole'].includes(x[1])) unknown.add(x[1]);
  }
  return { routes, unknown, src };
}

/** `app.use('/prefix', routerVar)` plus `const routerVar = require('./routes/file')`. */
function parseMounts(appFile) {
  const src = fs.readFileSync(appFile, 'utf8');
  const files = {};
  for (const m of src.matchAll(/const\s+(\w+)\s*=\s*require\(\s*['"]\.\/routes\/([\w.]+)['"]\s*\)/g)) files[m[1]] = m[2];
  const mounts = [];
  for (const m of src.matchAll(/app\.use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g)) {
    if (files[m[2]]) mounts.push({ prefix: m[1], file: path.join(path.dirname(appFile), 'routes', files[m[2]] + (files[m[2]].endsWith('.js') ? '' : '.js')) });
  }
  return mounts;
}

// ── Zod → OpenAPI ────────────────────────────────────────────────────────────

function loadValidators(serviceDir) {
  const dir = path.join(serviceDir, 'src', 'validators');
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const mod = require(path.join(dir, f));
    out.__all = Object.assign(out.__all || {}, mod);
  }
  return out.__all || {};
}

const unwrap = (schema) => { let s = schema; while (s && s._def && s._def.schema) s = s._def.schema; return s; };
const toSchema = (z) => {
  const js = zodToJsonSchema(z, { target: 'openApi3', $refStrategy: 'none' });
  delete js.$schema;
  return js;
};

function applyValidator(op, validators, ref, pathParams) {
  const root = unwrap(validators[ref.split('.').pop()]);
  if (!root || !root.shape) return false;
  const part = (k) => (root.shape[k] ? unwrap(root.shape[k]) : null);
  const params = [];

  const pp = part('params');
  const ppJson = pp ? toSchema(pp) : { properties: {} };
  for (const name of pathParams) {
    params.push({ name, in: 'path', required: true, schema: ppJson.properties?.[name] || { type: 'string' } });
  }
  const qq = part('query');
  if (qq) {
    const q = toSchema(qq);
    for (const [name, schema] of Object.entries(q.properties || {})) {
      params.push({ name, in: 'query', required: (q.required || []).includes(name), schema });
    }
  }
  const bb = part('body');
  if (bb) {
    op.requestBody = { required: true, content: { 'application/json': { schema: toSchema(bb) } } };
  }
  op.parameters = params;
  return true;
}

// ── Gateway mapping ──────────────────────────────────────────────────────────

function readGatewayRoutes() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'docs';
  return require(path.join(ROOT, 'api-gateway', 'src', 'config', 'routes.config.js'));
}

/** All gateway paths a service path is reachable at, best (longest, un-rewritten) first. */
function gatewayPaths(servicePath, table) {
  const hits = [];
  table.forEach((e, order) => {
    const target = e.rewriteTo || e.path;
    if (servicePath === target || servicePath.startsWith(target + '/')) {
      hits.push({ gw: e.path + servicePath.slice(target.length), len: target.length, rewritten: !!e.rewriteTo, order });
    }
  });
  hits.sort((a, b) => b.len - a.len || a.rewritten - b.rewritten || a.order - b.order);
  const best = hits.filter((h) => h.len === hits[0]?.len);
  return best.map((h) => h.gw);
}

// ── Build ────────────────────────────────────────────────────────────────────

const TAGS = {
  auth: 'Authentication, registration, password reset and MFA',
  users: 'User accounts, student/faculty profiles, addresses and emergency contacts',
  roles: 'Roles and permissions (RBAC)',
  academics: 'Colleges, departments, programs, courses, semesters, sections, registration windows',
  enrollments: 'Student enrollment, waitlists and drops',
  admissions: 'Admission cycles and applications',
  content: 'Course modules, lessons, progress, announcements and live sessions',
  assessments: 'Assignments, submissions and quizzes',
  grades: 'Gradebook, GPA, transcripts and grade appeals',
  attendance: 'Attendance sessions and records',
  timetable: 'Time slots, classrooms, schedules, holidays and cancellations',
  examinations: 'Exam schedules and hall tickets',
  finance: 'Invoices, payments and ledger',
  library: 'Books and loans',
  notifications: 'In-app notifications, preferences, templates and sending',
  forums: 'Discussion forum posts, comments and moderation',
  documents: 'File uploads, downloads and certificates',
  reports: 'Reports and KPIs',
  audit: 'Audit trail',
  search: 'Global search and indexing',
  bff: 'Dashboard aggregates that combine several services in one call',
  health: 'Gateway and service health',
};

const INFO_DESCRIPTION = `
REST API of the University Learning & Management System (ULMS). **Every call goes through the API gateway**; the individual services are not meant to be called directly.

## Authenticating
1. \`POST /api/v1/auth/login\` with an email and password. The response holds an \`accessToken\` (15 minutes) and a \`refreshToken\`.
2. Click **Authorize** and paste the access token. Swagger UI then sends it as \`Authorization: Bearer <token>\`.
3. When it expires, \`POST /api/v1/auth/refresh\` with the refresh token. **Refresh tokens rotate**: each one works once, and re-using an old one revokes the whole session.

Demo accounts (after \`npm run seed\`): \`admin@ulms.edu\`, \`faculty1@ulms.edu\`, \`student1@ulms.edu\`.

## Conventions
- **Envelope.** Success: \`{ "success": true, "data": …, "pagination"?: { page, limit, total, pages } }\`. Error: \`{ "success": false, "code": "SOME_CODE", "message": "…", "errors"?: [{ field, message }] }\`.
- **Status codes.** \`401\` missing/expired token, \`403\` wrong role or not your resource, \`404\` not found (also used to hide records from users who may not see them), \`409\` state conflict, \`422\` validation failure, \`429\` rate limited.
- **Roles.** \`STUDENT\`, \`FACULTY\`, \`STAFF\`, \`ADMIN\`, \`SUPER_ADMIN\`. Each operation lists the roles it allows. An operation without a role list is open to any signed-in user, and may still limit what you see to your own records.
- **Paging.** List endpoints that paginate accept \`page\` and \`limit\`.
- **Path aliases.** Some operations are reachable at more than one gateway path; the extra paths are listed in the description.
- **Request schemas** come from the service validators. Operations marked "no declared schema" accept a JSON body whose fields are checked in the controller.
`.trim();

function build() {
  const gatewayTable = readGatewayRoutes();
  const operations = []; // { gwPath, method, op }
  const warnings = [];

  const targets = [
    ...fs.readdirSync(path.join(ROOT, 'services'))
      .filter((d) => d.endsWith('-service') && fs.existsSync(path.join(ROOT, 'services', d, 'src', 'app.js')))
      .map((d) => ({ name: d, dir: path.join(ROOT, 'services', d), gateway: false })),
    { name: 'api-gateway', dir: path.join(ROOT, 'api-gateway'), gateway: true },
  ];

  for (const t of targets) {
    const validators = loadValidators(t.dir);
    for (const mount of parseMounts(path.join(t.dir, 'src', 'app.js'))) {
      if (!fs.existsSync(mount.file)) continue;
      const { routes, unknown } = parseRoutesFile(mount.file);
      for (const u of unknown) {
        if (!['authenticate', 'authVerify', 'optionalAuth', 'asyncHandler', 'withCircuitBreaker', 'single', 'array', 'fields'].includes(u)) warnings.push(`${t.name}: unrecognised middleware "${u}()"`);
      }
      for (const r of routes) {
        const servicePath = (mount.prefix + (r.path === '/' ? '' : r.path)).replace(/\/+$/, '') || '/';
        if (t.gateway) {
          const gwPaths = [servicePath];
          operations.push({ service: t.name, r, gwPaths, servicePath, validators });
        } else {
          const gwPaths = gatewayPaths(servicePath, gatewayTable);
          if (!gwPaths.length) { warnings.push(`${t.name}: ${r.method.toUpperCase()} ${servicePath} is not exposed by the gateway`); continue; }
          operations.push({ service: t.name, r, gwPaths, servicePath, validators });
        }
      }
    }
  }

  const paths = {}; const seenIds = new Set();
  for (const o of operations) {
    const { r } = o;
    const [primary, ...aliases] = o.gwPaths;
    const oaPath = primary.replace(/:(\w+)/g, '{$1}');
    const pathParams = [...primary.matchAll(/:(\w+)/g)].map((x) => x[1]);
    const segs = primary.replace(/^\/(api\/v1\/)?/, '').split('/');
    const tag = segs[0] === 'media' ? 'documents' : segs[0];

    const staticSegs = segs.filter((x) => !x.startsWith(':'));
    let summary = r.summary;
    if (!summary && r.handlerName) {
      summary = HANDLER_LABELS[r.handlerName] || humanize(r.handlerName);
      const words = summary.split(' ');
      const last = words[words.length - 1].toLowerCase();
      // Resource the route is about: the last static path segment that is not the action itself.
      const noun = [...staticSegs].reverse().find((x) => !['mine', 'all', r.handlerName.toLowerCase()].includes(x.toLowerCase()));
      const readable = noun ? humanize(noun.replace(/-/g, ' ')).toLowerCase() : '';
      const singular = readable.replace(/ies$/, 'y').replace(/s$/, '');
      if (!HANDLER_LABELS[r.handlerName] && readable) {
        if (words.length === 1) summary = ['search', 'list'].includes(last) ? `${words[0]} ${readable}` : `${words[0]} ${singular}`;
        else if (words.length === 2 && last === 'all') summary = `${words[0]} all ${readable}`;
        else if (words.length === 2 && last === 'one') summary = `${words[0]} ${singular}`;
        else if (words.length === 2 && last === 'mine') summary = `${words[0]} my ${readable}`;
      }
      summary = summary.charAt(0).toUpperCase() + summary.slice(1);
    }
    summary = summary || `${r.method.toUpperCase()} ${primary}`;
    const lines = [];
    if (r.roles.length) lines.push(`**Roles:** ${r.roles.join(', ')}`);
    else if (r.auth === 'required') lines.push('**Roles:** any signed-in user');
    if (r.auth === 'optional') lines.push('Works with or without a token. A signed-in user is recognised; anonymous callers are allowed.');
    if (r.ownerOrRole) lines.push('Allowed for the owner of the record or the listed roles.');
    if (r.note) lines.push(r.note.charAt(0).toUpperCase() + r.note.slice(1) + (/[.!?]$/.test(r.note) ? '' : '.'));
    if (aliases.length) lines.push(`Also reachable at: ${aliases.map((a) => `\`${a}\``).join(', ')}`);

    const op = { tags: [tag], summary, description: lines.join('\n\n') || undefined, operationId: null, parameters: [], responses: {} };
    let opId = r.method + primary.replace(/^\/(api\/v1\/)?/, '/').replace(/[^a-zA-Z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
    while (seenIds.has(opId)) opId += '_';
    seenIds.add(opId); op.operationId = opId;

    let hasSchema = false;
    if (r.validator && o.validators[r.validator.split('.').pop()]) {
      hasSchema = applyValidator(op, o.validators, r.validator, pathParams);
    }
    if (!hasSchema) {
      op.parameters = pathParams.map((name) => ({ name, in: 'path', required: true, schema: { type: 'string' } }));
      if (['post', 'put', 'patch'].includes(r.method)) {
        op.requestBody = {
          required: false,
          description: 'No declared schema; fields are read by the controller.',
          content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } },
        };
      }
    }
    if (!op.parameters.length) delete op.parameters;

    op.responses['2XX'] = { description: 'Success', content: { 'application/json': { schema: { $ref: '#/components/schemas/Envelope' } } } };
    if (hasSchema) op.responses['422'] = { $ref: '#/components/responses/ValidationError' };
    if (r.auth === 'required') { op.responses['401'] = { $ref: '#/components/responses/Unauthorized' }; op.security = [{ bearerAuth: [] }]; }
    if (r.auth === 'optional') op.security = [{}, { bearerAuth: [] }];
    if (r.auth === 'none') op.security = [];
    if (r.roles.length || r.ownerOrRole) op.responses['403'] = { $ref: '#/components/responses/Forbidden' };
    if (pathParams.length) op.responses['404'] = { $ref: '#/components/responses/NotFound' };

    (paths[oaPath] ||= {});
    if (paths[oaPath][r.method]) { warnings.push(`duplicate ${r.method.toUpperCase()} ${primary} (${o.service}); keeping the first`); continue; }
    paths[oaPath][r.method] = op;
  }

  const bySummary = {};
  for (const [p, methods] of Object.entries(paths)) for (const [method, op] of Object.entries(methods)) (bySummary[op.tags[0] + '|' + op.summary] ||= []).push({ p, method, op });
  for (const group of Object.values(bySummary)) {
    if (group.length < 2) continue;
    for (const { p, op } of group) {
      const parts = p.replace(/^\/(api\/v1\/)?/, '').split('/').slice(1);
      const params = parts.filter((x) => x.startsWith('{')).map((x) => x.slice(1, -1));
      const hint = (parts.filter((x) => !x.startsWith('{')).join('/') || p) + (params.length ? ` by ${params.join(', ')}` : '');
      op.summary += ` (${hint})`;
    }
  }

  const usedTags = new Set(Object.values(paths).flatMap((p) => Object.values(p).flatMap((o) => o.tags)));
  const tags = Object.keys(TAGS).filter((t) => usedTags.has(t)).map((name) => ({ name, description: TAGS[name] }));
  for (const t of usedTags) if (!TAGS[t]) { tags.push({ name: t }); warnings.push(`no description for tag "${t}"`); }

  const sorted = {};
  for (const k of Object.keys(paths).sort()) sorted[k] = paths[k];

  const spec = {
    openapi: '3.0.3',
    info: { title: 'ULMS API', version: '1.0.0', description: INFO_DESCRIPTION },
    servers: [{ url: 'http://localhost:8000', description: 'Local API gateway' }],
    tags,
    paths: sorted,
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Access token from POST /api/v1/auth/login' } },
      schemas: {
        Envelope: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { description: 'Payload; the shape depends on the operation' },
            pagination: { type: 'object', properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' }, pages: { type: 'integer' } } },
          },
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            code: { type: 'string', example: 'VALIDATION_ERROR' },
            message: { type: 'string' },
            errors: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' }, code: { type: 'string' } } } },
          },
        },
      },
      responses: {
        Unauthorized: { description: 'Missing, invalid or expired access token', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        Forbidden: { description: 'Your role may not do this, or the record is not yours', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        NotFound: { description: 'No such record (or hidden from you)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        ValidationError: { description: 'Input validation failed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
      },
    },
  };
  return { spec, warnings, count: operations.length };
}

function main() {
  const { spec, warnings, count } = build();
  const json = JSON.stringify(spec, null, 2) + '\n';
  const ops = Object.values(spec.paths).reduce((n, p) => n + Object.keys(p).length, 0);
  for (const w of warnings) console.warn(`warning: ${w}`);

  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (current.replace(/\r\n/g, '\n') !== json) {
      console.error('api-gateway/src/docs/openapi.json is out of date. Run: npm run docs:openapi');
      process.exit(1);
    }
    console.log(`openapi.json is up to date (${ops} operations).`);
    return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, json);
  console.log(`Wrote ${path.relative(ROOT, OUT)}: ${ops} operations from ${count} routes, ${Object.keys(spec.paths).length} paths.`);
}

main();
