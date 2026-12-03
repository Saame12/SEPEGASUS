export class BrowserApiClient {
  constructor({fetchImpl = fetch, scope = () => 'customer'} = {}) { this.fetch = fetchImpl; this.scope = scope; }
  async request(url, method = 'GET', body) {
    const response = await this.fetch('/api' + url, {method, headers: {'Content-Type': 'application/json', 'X-Session-Scope': this.scope()},
      credentials: 'same-origin', cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body)});
    const data = await response.json();
    if (!response.ok) throw Object.assign(Error(data.error || 'Không thể kết nối máy chủ'), {status: response.status});
    return data;
  }
}
