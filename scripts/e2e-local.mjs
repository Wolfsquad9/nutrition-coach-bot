import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const [command, ...args] = process.argv.slice(2);

function fail(message) {
  console.error(`[e2e-local] ${message}`);
  process.exit(1);
}

function runCaptured(program, programArgs, label) {
  const result = spawnSync(program, programArgs, {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    fail(`${label} failed${result.status === null ? '' : ` (exit ${result.status})`}.`);
  }
  return result.stdout;
}

function runVisible(program, programArgs, label, env = process.env) {
  const result = spawnSync(program, programArgs, { stdio: 'inherit', env });
  if (result.error || result.status !== 0) {
    fail(`${label} failed${result.status === null ? '' : ` (exit ${result.status})`}.`);
  }
}

function parseEnv(output) {
  const values = new Map();
  for (const line of output.split(/\r?\n/)) {
    const separator = line.indexOf('=');
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      value.length >= 2 &&
      value[0] === value.at(-1) &&
      (value[0] === '"' || value[0] === "'")
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

function requireLoopbackUrl(rawValue, label, protocols, allowCredentials = false) {
  let url;
  try {
    url = new URL(rawValue);
  } catch {
    fail(`${label} is missing or invalid; refusing non-local database access.`);
  }
  if (
    !protocols.includes(url.protocol) ||
    !LOOPBACK_HOSTS.has(url.hostname) ||
    (!allowCredentials && (url.username || url.password)) ||
    url.search ||
    url.hash
  ) {
    fail(`${label} must be a credential-free loopback URL; refusing to continue.`);
  }
  if (url.port && (Number(url.port) < 1 || Number(url.port) > 65535)) {
    fail(`${label} has an invalid port.`);
  }
  return url;
}

function localStack() {
  const status = parseEnv(runCaptured('supabase', ['status', '--output=env'], 'Supabase status'));
  const apiUrl = status.get('API_URL');
  const databaseUrl = status.get('DB_URL');
  const anonKey = status.get('ANON_KEY') ?? status.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = status.get('SERVICE_ROLE_KEY') ?? status.get('SUPABASE_SERVICE_ROLE_KEY');
  const api = requireLoopbackUrl(apiUrl, 'Local API_URL', ['http:', 'https:']);
  requireLoopbackUrl(databaseUrl, 'Local DB_URL', ['postgres:', 'postgresql:'], true);
  if (!anonKey || !serviceRoleKey) {
    fail('Supabase status did not provide the local anon and service-role keys.');
  }

  const configuredUrls = ['VITE_SUPABASE_URL', 'SUPABASE_URL'];
  for (const name of configuredUrls) {
    if (!process.env[name]) continue;
    const configured = requireLoopbackUrl(process.env[name], name, ['http:', 'https:']);
    if (configured.href.replace(/\/$/, '') !== api.href.replace(/\/$/, '')) {
      fail(`${name} does not match the running local Supabase API.`);
    }
  }
  const configuredKeys = [
    ['VITE_SUPABASE_ANON_KEY', anonKey],
    ['SUPABASE_SERVICE_ROLE_KEY', serviceRoleKey],
  ];
  for (const [name, localKey] of configuredKeys) {
    if (process.env[name] && process.env[name] !== localKey) {
      fail(`${name} does not match the running local Supabase stack.`);
    }
  }
  if (process.env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
    fail('A service-role key must never be supplied as a VITE_ variable.');
  }

  return { apiUrl: api.href.replace(/\/$/, ''), anonKey, serviceRoleKey };
}

function usage() {
  console.error(
    'Usage: node scripts/e2e-local.mjs setup [--reset] | smoke | full\n' +
      '  setup [--reset] starts local Supabase, applies migrations and local-only grants.\n' +
      '  --reset recreates the local database and removes its existing data.\n' +
      '  smoke/full run Playwright against the verified local stack.',
  );
  process.exit(2);
}

if (command === 'setup') {
  if (args.some((arg) => arg !== '--reset') || args.filter((arg) => arg === '--reset').length > 1) {
    usage();
  }
  runCaptured('supabase', ['start'], 'Starting local Supabase');
  const stack = localStack();
  if (args.includes('--reset')) {
    console.log('[e2e-local] resetting the verified loopback database');
    runVisible('supabase', ['db', 'reset', '--local', '--yes'], 'Local database reset');
  }
  localStack();
  runVisible('supabase', ['migration', 'up', '--local'], 'Applying local migrations');
  localStack();
  runVisible(
    'supabase',
    ['db', 'query', '--local', '--file', resolve('scripts/e2e-local-setup.sql')],
    'Applying local E2E permissions',
  );
  console.log(`[e2e-local] local setup complete at ${new URL(stack.apiUrl).origin}`);
} else if (command === 'smoke' || command === 'full') {
  const stack = localStack();
  const env = {
    ...process.env,
    VITE_SUPABASE_URL: stack.apiUrl,
    SUPABASE_URL: stack.apiUrl,
    VITE_SUPABASE_ANON_KEY: stack.anonKey,
    SUPABASE_SERVICE_ROLE_KEY: stack.serviceRoleKey,
    MEAL_VARIETY_E2E: '1',
  };
  const testFiles = command === 'smoke' ? ['e2e/smoke.spec.ts'] : ['e2e/'];
  runVisible(
    resolve('node_modules/.bin/playwright'),
    ['test', ...testFiles, ...args],
    `Playwright ${command} suite`,
    env,
  );
} else {
  usage();
}
