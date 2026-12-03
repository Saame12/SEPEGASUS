import test from 'node:test';
import assert from 'node:assert/strict';
import {ProxyRoutePolicy} from '../server/ProxyRoutePolicy.mjs';
import {SmwProxyApplication} from '../server/SmwProxyApplication.mjs';
import {StoreApiClient} from '../StoreApiClient.mjs';

test('store proxy scopes requests to manager and rejects cross-origin writes', () => {
  const policy = new ProxyRoutePolicy('http://127.0.0.1:4318');
  const req = {method: 'POST', url: '/api/orders/X/action', headers: {host: '127.0.0.1:4317', origin: 'http://127.0.0.1:4317'}};
  assert.equal(policy.accepts(req), true);
  const target = policy.resolve(req);
  assert.equal(target.url.pathname, '/api/smw/orders/X/action');
  assert.equal(target.headers['x-session-scope'], 'manager');
  assert.equal(policy.accepts({...req, headers: {...req.headers, origin: 'http://other.test'}}), false);
  assert.equal(policy.resolve({...req, url: '/api/manager/returns/1'}).url.pathname, '/api/manager/returns/1');
  assert.equal(policy.resolve({...req, url: '/StoreApiClient.mjs'}).url.pathname, '/smw/StoreApiClient.mjs');
});

test('store application can substitute transport and never forwards a rejected request', () => {
  let calls = 0, status;
  const app = new SmwProxyApplication({policy: {accepts: req => req.allowed, resolve: () => ({url: 'test'})},
    transport: {forward: () => calls++}});
  const res = {writeHead: value => status = value, end() {}};
  app.handle({allowed: false}, res);
  assert.equal(status, 403); assert.equal(calls, 0);
  app.handle({allowed: true}, res);
  assert.equal(calls, 1);
});

test('store browser adapter retains manager scope, payload and HTTP error status', async () => {
  const calls = [];
  const client = new StoreApiClient({base: '/api/', fetchImpl: async (url, options) => {
    calls.push({url, options}); return {ok: false, status: 409, json: async () => ({error: 'State changed'})};
  }});
  await assert.rejects(client.manager('returns/1', 'PATCH', {status: 'approved'}), error => error.status === 409);
  assert.equal(calls[0].options.headers['X-Session-Scope'], 'manager');
  assert.equal(calls[0].options.body, '{"status":"approved"}');
});
