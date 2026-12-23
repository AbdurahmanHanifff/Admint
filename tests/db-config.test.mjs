import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionConfig } from '../lib/db-config.mjs';

const url = (host, query = '') => `postgres://u:p@${host}:5432/admint${query}`;

test('remote databases get verified TLS; local ones and explicit choices are left alone', () => {
  assert.deepEqual(connectionConfig({ DATABASE_URL: url('db.example.com') }).ssl, {});
  assert.equal(connectionConfig({ DATABASE_URL: url('localhost') }).ssl, undefined);
  assert.equal(connectionConfig({ DATABASE_URL: url('db.internal', '?sslmode=disable') }).ssl, undefined);
});

test('a supplied certificate authority is not dropped by sslmode in the URL', () => {
  const config = connectionConfig({ OWNER_URL: url('db.example.com', '?sslmode=require'), DATABASE_CA: 'PEM' }, 'OWNER_URL');
  assert.deepEqual(config.ssl, { ca: 'PEM' });
  assert.doesNotMatch(config.connectionString, /sslmode/);
  assert.throws(() => connectionConfig({}), /DATABASE_URL is not set/);
});
