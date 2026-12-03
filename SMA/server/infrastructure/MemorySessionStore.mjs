import {randomBytes} from 'node:crypto';
import {BridgeError} from '../domain/BridgeError.mjs';

export class MemorySessionStore {
  constructor({clock = Date.now, tokenFactory = () => randomBytes(32).toString('hex'), capacity = 1000, ttlMs = 8 * 60 * 60 * 1000} = {}) {
    this.clock = clock; this.tokenFactory = tokenFactory; this.capacity = capacity; this.ttlMs = ttlMs;
    this.records = new Map();
  }
  prune() { for (const [token, record] of this.records) if (record.expires <= this.clock()) this.records.delete(token); }
  assertCapacity() {
    this.prune();
    if (this.records.size >= this.capacity) throw new BridgeError(503, 'Máy chủ đang bận.');
  }
  create(cookie) {
    this.assertCapacity();
    const token = this.tokenFactory();
    this.records.set(token, {cookie, expires: this.clock() + this.ttlMs});
    return token;
  }
  get(token) {
    this.prune();
    const record = this.records.get(token);
    if (!record) throw new BridgeError(401, 'Phiên đăng nhập hết hạn.');
    return record;
  }
  delete(token) { this.records.delete(token); }
}
