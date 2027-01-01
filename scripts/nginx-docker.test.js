#!/usr/bin/env node

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const NGINX_CONF = path.join(ROOT, 'deploy/nginx/docker.conf');
const DOCKERFILE_WEB = path.join(ROOT, 'Dockerfile.web');

test('web Dockerfile pins nginx:1.27-alpine runtime', () => {
  const dockerfile = fs.readFileSync(DOCKERFILE_WEB, 'utf8');
  assert.match(dockerfile, /FROM nginx:1\.27-alpine AS runtime/);
  assert.match(dockerfile, /COPY deploy\/nginx\/docker\.conf \/etc\/nginx\/conf\.d\/default\.conf/);
});

test('nginx docker.conf re-resolves api via Docker DNS + variable upstream', () => {
  const conf = fs.readFileSync(NGINX_CONF, 'utf8');
  // Strip comments so historical examples in notes do not false-positive.
  const directives = conf
    .split('\n')
    .map((line) => line.replace(/#.*$/, ''))
    .join('\n');

  assert.match(
    directives,
    /resolver\s+127\.0\.0\.11\s+valid=10s\s+ipv6=off\s*;/,
    'expected Docker embedded DNS resolver with short TTL'
  );

  assert.match(
    directives,
    /set\s+\$api_upstream\s+http:\/\/api:3001\s*;/,
    'expected variable upstream so nginx re-resolves api at request time'
  );

  assert.match(
    directives,
    /proxy_pass\s+\$api_upstream\s*;/,
    'expected proxy_pass to use the variable upstream'
  );

  // Host-only upstream (no path) + variable proxy_pass forwards original
  // $request_uri (keeps /api/... and query string). A path on the upstream
  // would change semantics vs the previous literal host-only proxy_pass.
  assert.doesNotMatch(
    directives,
    /set\s+\$api_upstream\s+http:\/\/api:3001\//,
    'api upstream must be host-only so /api path is preserved'
  );

  assert.doesNotMatch(
    directives,
    /proxy_pass\s+http:\/\/api:3001\s*;/,
    'literal proxy_pass http://api:3001 caches DNS at startup and causes 502 after recreate'
  );
});
