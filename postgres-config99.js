'use strict';

// Require server-certificate verification, including in integration tests.
function postgresOptions(env = process.env) {
  const base = { connectionTimeoutMillis: 5000, statement_timeout: 5000, max: 4, enableChannelBinding: true };
  if (!env.DATABASE_URL) throw Error('DATABASE_URL required');
  const url = new URL(env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username || url.pathname.length<2) throw Error('Invalid DATABASE_URL');
  // Pass fields individually so query parameters cannot override our TLS settings.
  return { ...base, host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)), user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password), ssl: { rejectUnauthorized: true } };
}
function openPool(env) {
  const { Pool } = require('pg');
  const pool = new Pool(postgresOptions(env));
  pool.on('error', () => console.error('Idle PostgreSQL connection lost'));
  return pool;
}
module.exports = { postgresOptions, openPool };
