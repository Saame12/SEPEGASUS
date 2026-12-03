import {BridgeError} from '../domain/BridgeError.mjs';

async function readJSON(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw new BridgeError(413, 'Yêu cầu quá lớn.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    return value;
  } catch { throw new BridgeError(400, 'Dữ liệu không hợp lệ.'); }
}

export class BridgeController {
  constructor({sessions, workspace, sales}) {
    Object.assign(this, {sessions, workspace, sales});
    this.routes = new Map([
      ['POST /logout', async (req, token) => this.sessions.logout(token)],
      ['GET /workspace', async (req, token) => this.workspace.load(this.sessions.cookie(token))],
      ['POST /quote', async (req, token) => this.sales.quote(this.sessions.cookie(token), await readJSON(req))],
      ['POST /orders', async (req, token) => this.sales.create(this.sessions.cookie(token), await readJSON(req))]
    ]);
  }

  async dispatch(req) {
    const key = req.method + ' ' + req.url;
    if (key === 'GET /health') return {ok: true, service: 'sma-bridge'};
    if (key === 'POST /login') return this.sessions.login(await readJSON(req));
    const handler = this.routes.get(key);
    if (!handler) throw new BridgeError(404, 'Không tìm thấy chức năng.');
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')?.[1];
    this.sessions.cookie(token);
    return handler(req, token);
  }

  async handle(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try { res.end(JSON.stringify(await this.dispatch(req))); }
    catch (error) {
      res.statusCode = error.status || 500;
      res.end(JSON.stringify({error: error.status ? error.message : 'Không thể xử lý yêu cầu SMA.'}));
    }
  }
}
