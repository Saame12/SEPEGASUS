/** Stateless routing/security policy, independent of Node's request transport. */
export class ProxyRoutePolicy {
  constructor(base) {
    this.upstream = new URL(base);
    if (!['http:', 'https:'].includes(this.upstream.protocol) || this.upstream.username || this.upstream.password) {
      throw Error('SMW_BEW_URL không hợp lệ.');
    }
  }

  accepts(req) {
    if (req.method === 'GET' || !req.headers.origin) return true;
    try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
  }

  resolve(req) {
    let path = req.url;
    if (path.startsWith('/api/') && !path.startsWith('/api/manager/')) path = '/api/smw/' + path.slice(5);
    else if (path === '/' || path === '/index.html') path = '/smw/';
    else if (['/app.js', '/style.css', '/StoreApiClient.mjs'].includes(path)) path = '/smw' + path;
    return {url: new URL(path, this.upstream), headers: {...req.headers, host: this.upstream.host,
      origin: this.upstream.origin, 'x-session-scope': 'manager'}};
  }
}
