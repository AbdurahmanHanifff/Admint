import test from 'node:test';
import assert from 'node:assert/strict';
import { connectionConfig } from '../lib/db-config.mjs';

const url = (host, query = '') => `postgres://u:p@${host}:5432/admint${query}`;

test('remote databases get verified TLS by default while local development can remain plaintext', () => {
  assert.deepEqual(connectionConfig({ DATABASE_URL: url('db.example.com') }).ssl, {});
  assert.equal(connectionConfig({ DATABASE_URL: url('localhost') }).ssl, undefined);
  assert.equal(connectionConfig({ DATABASE_URL: url('127.0.0.1') }).ssl, undefined);
});

test('remote plaintext and opportunistic TLS downgrade modes are rejected', () => {
  for (const mode of ['disable', 'allow', 'prefer', 'no-verify']) {
    assert.throws(
      () => connectionConfig({ DATABASE_URL: url('db.internal', `?sslmode=${mode}`) }),
      /Remote PostgreSQL connections must use TLS/,
    );
  }
  assert.throws(
    () => connectionConfig({ DATABASE_URL: url('db.internal', '?ssl=0') }),
    /Remote PostgreSQL connections must use TLS/,
  );
  assert.throws(
    () => connectionConfig({ DATABASE_URL: url('db.internal'), PGSSLMODE: 'disable' }),
    /Remote PostgreSQL connections must use TLS/,
  );
});

test('an explicit secure TLS mode remains supported', () => {
  const config = connectionConfig({ DATABASE_URL: url('db.example.com', '?sslmode=verify-full') });
  assert.equal(config.ssl, undefined);
  assert.match(config.connectionString, /sslmode=verify-full/);
});

test('a supplied certificate authority stays authoritative over URL SSL flags', () => {
  const config = connectionConfig({ OWNER_URL: url('db.example.com', '?sslmode=disable&ssl=0'), DATABASE_CA: 'PEM' }, 'OWNER_URL');
  assert.deepEqual(config.ssl, { ca: 'PEM' });
  assert.doesNotMatch(config.connectionString, /sslmode|ssl=0/);
  assert.throws(() => connectionConfig({}), /DATABASE_URL is not set/);
});
