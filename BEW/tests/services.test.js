import test from 'node:test';
import assert from 'node:assert/strict';
import {MySqlDatabase} from '../backend/infrastructure/MySqlDatabase.js';
import {AuthService} from '../backend/services/AuthService.js';
import {SessionService} from '../backend/services/SessionService.js';
import {OrderPricingService} from '../backend/services/OrderPricingService.js';
import {OnlineCheckoutService} from '../backend/services/OnlineCheckoutService.js';

function databaseFixture() {
  const events = [];
  const connection = {query: async sql => events.push(sql), beginTransaction: async () => events.push('begin'),
    commit: async () => events.push('commit'), rollback: async () => events.push('rollback'), release: () => events.push('release')};
  return {events, connection, database: new MySqlDatabase({getConnection: async () => connection})};
}

test('unit of work commits the same connection and releases it after success', async () => {
  const {events, connection, database} = databaseFixture();
  assert.equal(await database.transaction(async db => { assert.equal(db, connection); return 42; }), 42);
  assert.deepEqual(events, ["SET time_zone='+07:00'", 'begin', 'commit', 'release']);
});

test('unit of work rolls back and releases its connection when business logic fails', async () => {
  const {events, database} = databaseFixture(), failure = new Error('Insufficient stock');
  await assert.rejects(database.transaction(async () => { throw failure; }), error => error === failure);
  assert.deepEqual(events, ["SET time_zone='+07:00'", 'begin', 'rollback', 'release']);
});

test('auth service accepts a repository substitute and never exposes or mutates its password hash', async () => {
  const record = {id: 1, email: 'employee@test', role: 'employee', password_hash: 'stored'};
  const service = new AuthService({users: {findByEmail: async () => record, isActiveSalesperson: async () => true},
    passwords: {verify: (password, stored) => password === 'valid' && stored === 'stored'}});
  await assert.rejects(service.login({email: record.email, password: 'wrong'}, 'employee'), error => error.status === 401);
  await assert.rejects(service.login({email: record.email, password: 'valid'}, 'manager'), error => error.status === 403);
  assert.equal((await service.login({email: record.email, password: 'valid'}, 'employee')).password_hash, undefined);
  assert.equal(record.password_hash, 'stored');
});

test('session service rejects role mismatch and a deactivated salesperson with no HTTP dependency', async () => {
  const user = {id: 1, role: 'employee'};
  let active = true;
  const service = new SessionService({sessions: {findUser: async () => user}, users: {isActiveSalesperson: async () => active}});
  assert.equal(await service.resolve('session', 'manager'), null);
  assert.equal(await service.resolve('session', 'employee'), user);
  active = false;
  assert.equal(await service.resolve('session', 'employee'), null);
});

function pricingFixture(stock = 10) {
  const calls = [];
  const policy = {cartError: 'Bad cart', prepare: async () => ({store: 9, channel: 'partner'}),
    promotionContext: async (db, context) => context, line: (product, quantity) => ({...product, qty: quantity}), unavailable: () => 'Out of stock'};
  const pricing = new OrderPricingService({policies: {partner: policy},
    inventory: {findForPricing: async (db, store, id, lock) => { calls.push({db, store, id, lock}); return {id, price: 100, quantity: stock}; }},
    promotions: {calculate: async () => { calls.push('promotion'); return {discount: 10, snapshot: {applied: []}}; }}});
  return {pricing, calls};
}

test('pricing accepts a new channel policy and merges SKU quantities in a stable lock order', async () => {
  const {pricing, calls} = pricingFixture(), db = {};
  const result = await pricing.quote('partner', db, {input: {items: [{product_id: 3, quantity: 1}, {product_id: 1, quantity: 2}, {product_id: 3, quantity: 2}]}, lock: true});
  assert.deepEqual(result.lines.map(p => [p.id, p.qty]), [[1, 2], [3, 3]]);
  assert.equal(result.total, 490);
  assert.deepEqual(calls.slice(0, 2), [{db, store: 9, id: 1, lock: true}, {db, store: 9, id: 3, lock: true}]);
});

test('pricing rejects unavailable stock before promotions or persistence run', async () => {
  const {pricing, calls} = pricingFixture(0);
  await assert.rejects(pricing.quote('partner', {}, {input: {items: [{product_id: 1, quantity: 1}]}}), error => error.status === 409);
  assert.equal(calls.includes('promotion'), false);
});

test('checkout with a stale quoted total aborts its unit of work without creating orders or reserving stock', async () => {
  const {events, database} = databaseFixture();
  let writes = 0;
  const service = new OnlineCheckoutService({unitOfWork: database, pricing: {quote: async () => ({total: 100})},
    orders: {storeExists: async () => true, createOnline: async () => { writes++; }}, inventory: {reserve: async () => { writes++; }}});
  await assert.rejects(service.create({id: 1, role: 'customer'}, {store_id: 1, fulfillment: 'pickup', payment_method: 'cash',
    customer_name: 'Khách', phone: '0900000000', expected_total: 1}), error => error.status === 409);
  assert.equal(writes, 0);
  assert.deepEqual(events.slice(-2), ['rollback', 'release']);
});
