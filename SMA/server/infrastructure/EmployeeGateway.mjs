import {BridgeError} from '../domain/BridgeError.mjs';

/** BEW HTTP adapter. All employee session cookies remain on the bridge. */
export class EmployeeGateway {
  constructor(base, {fetchImpl = fetch, timeoutMs = 10000} = {}) {
    this.base = new URL(base); this.fetch = fetchImpl; this.timeoutMs = timeoutMs;
    if (!['http:', 'https:'].includes(this.base.protocol) || this.base.username || this.base.password) throw Error('SMA_BEW_URL không hợp lệ.');
  }

  async call(path, {method = 'GET', body, cookie} = {}) {
    let response;
    try {
      response = await this.fetch(new URL('/api' + path, this.base), {method, redirect: 'error', signal: AbortSignal.timeout(this.timeoutMs),
        headers: {'X-Session-Scope': 'employee', ...(cookie ? {Cookie: cookie} : {}), ...(body ? {'Content-Type': 'application/json'} : {})},
        body: body ? JSON.stringify(body) : undefined});
    } catch { throw new BridgeError(502, 'Không nhận được phản hồi từ BEW. Nếu vừa xác nhận đơn, kiểm tra danh sách đơn trước khi gửi lại.'); }
    const value = await response.json().catch(() => ({}));
    if (!response.ok) throw new BridgeError(response.status, value.error || 'BEW không xử lý được yêu cầu.');
    return {value, cookie: response.headers.getSetCookie().map(row => row.split(';')[0]).find(row => /^v0sid_employee=[0-9a-f]{64}$/i.test(row))};
  }

  login(email, password) { return this.call('/auth/login', {method: 'POST', body: {email, password}}); }
  logout(cookie) { return this.call('/auth/logout', {method: 'POST', cookie}); }
  async employee(cookie) { return (await this.call('/employee/data', {cookie})).value; }
  async catalog(cookie, store) { return (await this.call('/catalog?store=' + store, {cookie})).value; }
  async quote(cookie, body) { return (await this.call('/employee/orders/quote', {method: 'POST', cookie, body})).value; }
  async createOrder(cookie, body) { return (await this.call('/employee/orders', {method: 'POST', cookie, body})).value; }
}
