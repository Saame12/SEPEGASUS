/** Browser adapter shared by store views; callers supply fetch for testing. */
export class StoreApiClient {
  constructor({base, fetchImpl = fetch}) { this.base = base; this.fetch = fetchImpl; }
  async request(path, payload) {
    const response = await this.fetch(this.base + path, payload === undefined ? {} :
      {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
    const data = await response.json();
    if (!response.ok) throw Object.assign(Error(data.error), {status: response.status});
    return data;
  }
  async manager(path, method, body) {
    const response = await this.fetch('/api/manager/' + path, {method,
      headers: {'Content-Type': 'application/json', 'X-Session-Scope': 'manager'}, body: JSON.stringify(body)});
    const value = await response.json();
    if (!response.ok) throw Object.assign(Error(value.error || 'Không thể xử lý yêu cầu'), {status: response.status});
    return value;
  }
  download(path) { return this.fetch(this.base + path); }
}
