import test from 'node:test';
import assert from 'node:assert/strict';
import {MemorySessionStore} from '../server/infrastructure/MemorySessionStore.mjs';

test('bridge sessions enforce capacity and expiry with an injected clock', () => {
  let now = 100, sequence = 0;
  const sessions = new MemorySessionStore({clock: () => now, ttlMs: 50, capacity: 1, tokenFactory: () => String(++sequence)});
  const token = sessions.create('employee-cookie');
  assert.equal(sessions.get(token).cookie, 'employee-cookie');
  assert.throws(() => sessions.create('other'), error => error.status === 503);
  now = 150;
  assert.throws(() => sessions.get(token), error => error.status === 401);
  const next = sessions.create('new-cookie');
  assert.equal(sessions.get(next).cookie, 'new-cookie');
  sessions.delete(next);
  assert.throws(() => sessions.get(next), error => error.status === 401);
});
